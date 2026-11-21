# Design Document

## Architecture Overview

REANIMAMP is a single-page application with these major subsystems:
- **Audio Engine** (`src/audio/`): Web Audio graph, analysis, playback control
- **Player UI** (`src/player/`): Classic Winamp-style interface, skinning system
- **Visualizer** (`src/viz/`): WebGL2 shader runtime, preset management
- **Summoner** (`src/summoner/`): AI prompt interface and offline fallback
- **API** (`api/summon.ts`): Serverless endpoint for LLM-based generation

```
┌─────────────────────────────────────────────────────┐
│                   Browser Window                    │
│  ┌───────────────────────────────────────────────┐  │
│  │         WebGL Canvas (fullscreen)             │  │
│  │              Visualizer                       │  │
│  └───────────────────────────────────────────────┘  │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │  Main    │  │    EQ    │  │    Playlist      │  │
│  │  Window  │  │  Window  │  │     Window       │  │
│  └──────────┘  └──────────┘  └──────────────────┘  │
│  ┌───────────────────────────────────────────────┐  │
│  │          Summoner Prompt UI                   │  │
│  └───────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

## Module Interfaces

### Audio Module (`src/audio/`)

#### `AudioEngine` class
```typescript
interface AudioEngine {
  // Lifecycle
  init(): Promise<void>;
  destroy(): void;
  
  // Sources
  loadFile(file: File): Promise<void>;
  loadMicrophone(): Promise<void>;
  loadTestTone(): void;
  
  // Playback
  play(): void;
  pause(): void;
  stop(): void;
  seek(position: number): void;  // 0.0 to 1.0
  setVolume(volume: number): void;  // 0.0 to 1.0
  
  // State
  readonly isPlaying: boolean;
  readonly currentTime: number;
  readonly duration: number;
  
  // Analysis
  getFFT(): Float32Array;  // 512 bins
  getWaveform(): Float32Array;  // 512 samples
  getBands(): { bass: number; mid: number; treble: number };
  getBeat(): boolean;
  
  // EQ
  setEQBand(index: number, gain: number): void;  // gain in dB, -12 to +12
  getEQBand(index: number): number;
  
  // Playlist
  readonly playlist: Track[];
  addTrack(track: Track): void;
  removeTrack(index: number): void;
  playTrack(index: number): void;
  
  // Events
  on(event: 'play' | 'pause' | 'stop' | 'timeupdate' | 'ended', handler: () => void): void;
  off(event: string, handler: () => void): void;
}

interface Track {
  id: string;
  name: string;
  duration: number;
  file?: File;
  source: 'file' | 'mic' | 'tone';
}
```

#### Beat Detection
- Threshold-based: track bass energy moving average, trigger on peaks >1.5x average
- Cooldown period: 300ms minimum between beats
- Adaptive threshold adjusts to track dynamics

### Player Module (`src/player/`)

#### `PlayerUI` class
```typescript
interface PlayerUI {
  init(container: HTMLElement, engine: AudioEngine): void;
  applySkin(skin: Skin): void;
  show(): void;
  hide(): void;
}
```

#### Skin Schema
```typescript
interface Skin {
  name: string;
  palette: {
    primary: string;      // CSS color
    secondary: string;
    background: string;
    text: string;
    textAlt: string;
    highlight: string;
    spectrum: string[];   // gradient colors for spectrum bars
  };
  fontFamily: string;
  sprites?: {
    mainBg?: string;      // data URL
    buttons?: string;
  };
}
```

Default "Edge" skin:
```json
{
  "name": "Edge",
  "palette": {
    "primary": "#00ff00",
    "secondary": "#00cc00",
    "background": "#0a0a0a",
    "text": "#00ff00",
    "textAlt": "#00aa00",
    "highlight": "#00ffff",
    "spectrum": ["#003300", "#00ff00", "#00ffff"]
  },
  "fontFamily": "monospace"
}
```

### Visualizer Module (`src/viz/`)

#### `Visualizer` class
```typescript
interface Visualizer {
  init(canvas: HTMLCanvasElement, engine: AudioEngine): void;
  loadPreset(preset: Preset): boolean;  // returns false if compile fails
  nextPreset(): void;
  setAutoSwitch(enabled: boolean): void;
  render(): void;  // called every frame
  destroy(): void;
}
```

#### Preset Schema
```typescript
interface Preset {
  name: string;
  glsl: string;  // fragment shader body (vec4 fragment(vec2 uv) { ... })
  params?: Record<string, [number, number, number]>;  // [min, max, default]
}
```

#### GLSL Runtime Header
```glsl
#version 300 es
precision highp float;

uniform float uTime;        // seconds since start
uniform vec2 uRes;          // viewport resolution
uniform sampler2D uFFT;     // 512x1 texture, FFT magnitudes
uniform float uBass;        // 0.0 to 1.0
uniform float uMid;         // 0.0 to 1.0
uniform float uTreb;        // 0.0 to 1.0
uniform float uBeat;        // 1.0 on beat frame, else 0.0
uniform sampler2D uPrev;    // previous frame for feedback

// User preset params as uniforms (e.g., uniform float uSpeed;)

out vec4 fragColor;

// === USER PRESET GLSL INSERTED HERE ===

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  fragColor = fragment(uv);  // user must define vec4 fragment(vec2 uv)
}
```

#### Built-in Presets (minimum 6)
1. **Waves**: Sine waves modulated by bass, colored by spectrum
2. **Tunnel**: Raymarched tunnel with FFT-driven radius
3. **Plasma**: Multi-frequency plasma with beat flashes
4. **Particles**: Particle system responding to mid/treble
5. **Matrix**: Falling code rain effect, intensity from bass
6. **Spiral**: Logarithmic spiral with FFT texture mapping

### Summoner Module (`src/summoner/`)

#### `SummonerUI` class
```typescript
interface SummonerUI {
  init(container: HTMLElement): void;
  onSummon(handler: (prompt: string) => Promise<SummonResult>): void;
}

interface SummonResult {
  skin: Skin;
  preset: Preset;
}
```

#### Offline Fallback
Deterministic generation from prompt text:
1. **Color extraction**: Hash prompt words to HSL colors
2. **Keyword matching**: Detect color names ("red", "blue"), themes ("matrix", "fire")
3. **Preset selection**: Map keywords to preset templates with param variations
4. **Palette generation**: Build spectrum gradient from extracted colors

```typescript
function offlineSummon(prompt: string): SummonResult {
  const keywords = extractKeywords(prompt.toLowerCase());
  const colors = extractColors(keywords);
  const theme = detectTheme(keywords);
  
  return {
    skin: generateSkin(colors, theme),
    preset: generatePreset(theme, colors)
  };
}
```

### API Module (`api/summon.ts`)

Vercel-style serverless function:
```typescript
export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  
  const { prompt } = await req.json();
  
  // If API key present, call LLM
  if (process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY) {
    const result = await generateWithLLM(prompt);
    if (validateSummonResult(result)) {
      return Response.json(result);
    }
  }
  
  // Fallback to offline generation
  const result = offlineSummon(prompt);
  return Response.json(result);
}
```

## Data Schemas

### Schema Validation Rules

All validators enforce these invariants:

**Skin Schema:**
- `name`: non-empty string after trimming, max 100 chars
- `palette.primary/secondary/background/text/textAlt/highlight`: non-empty strings (CSS colors)
- `palette.spectrum`: array of 1-10 non-empty strings
- `fontFamily`: non-empty string after trimming
- Reject dangerous property names: `__proto__`, `constructor`, `prototype`

**Preset Schema:**
- `name`: non-empty string after trimming, max 100 chars
- `glsl`: non-empty string after trimming, min 10 chars (must be valid shader fragment)
- `params` (optional): object where:
  - Keys: non-empty strings after trimming, max 50 chars, no dangerous names
  - Values: `[min, max, default]` where:
    - All are finite numbers (no NaN, Infinity; denormals ARE allowed as they are finite)
    - `min < max` (strict inequality)
    - `min <= default <= max`

**Offline Summoner Contract:**
- MUST produce schema-valid output for ANY string input, including:
  - Empty strings (after trim)
  - Whitespace-only strings
  - Unicode characters
  - Dangerous property names (`__proto__`, etc.)
  - Very long strings
- Sanitizes prompt before use: trim, normalize whitespace, replace dangerous chars
- Always returns valid colors, valid GLSL, safe property names

### Validation Implementation

```typescript
function isNonEmptyTrimmed(s: string, maxLen = Infinity): boolean {
  const trimmed = s.trim();
  return trimmed.length > 0 && trimmed.length <= maxLen;
}

function isDangerousKey(key: string): boolean {
  const dangerous = ['__proto__', 'constructor', 'prototype'];
  return dangerous.includes(key.trim().toLowerCase());
}

function isFiniteNumber(n: number): boolean {
  // Number.isFinite checks for finite numbers (not NaN, not Infinity)
  // Denormals (subnormal numbers) are ALLOWED as they are still finite
  return Number.isFinite(n);
}

function validateSkin(obj: unknown): obj is Skin {
  if (typeof obj !== 'object' || obj === null) return false;
  const s = obj as any;
  
  return (
    typeof s.name === 'string' &&
    isNonEmptyTrimmed(s.name, 100) &&
    typeof s.palette === 'object' &&
    s.palette !== null &&
    typeof s.palette.primary === 'string' &&
    isNonEmptyTrimmed(s.palette.primary) &&
    typeof s.palette.secondary === 'string' &&
    isNonEmptyTrimmed(s.palette.secondary) &&
    typeof s.palette.background === 'string' &&
    isNonEmptyTrimmed(s.palette.background) &&
    typeof s.palette.text === 'string' &&
    isNonEmptyTrimmed(s.palette.text) &&
    typeof s.palette.textAlt === 'string' &&
    isNonEmptyTrimmed(s.palette.textAlt) &&
    typeof s.palette.highlight === 'string' &&
    isNonEmptyTrimmed(s.palette.highlight) &&
    Array.isArray(s.palette.spectrum) &&
    s.palette.spectrum.length >= 1 &&
    s.palette.spectrum.length <= 10 &&
    s.palette.spectrum.every((c: any) => typeof c === 'string' && isNonEmptyTrimmed(c)) &&
    typeof s.fontFamily === 'string' &&
    isNonEmptyTrimmed(s.fontFamily)
  );
}

function validatePreset(obj: unknown): obj is Preset {
  if (typeof obj !== 'object' || obj === null) return false;
  const p = obj as any;
  
  if (typeof p.name !== 'string' || !isNonEmptyTrimmed(p.name, 100)) {
    return false;
  }
  
  if (typeof p.glsl !== 'string' || !isNonEmptyTrimmed(p.glsl, 50000) || p.glsl.trim().length < 10) {
    return false;
  }
  
  if (p.params !== undefined) {
    if (typeof p.params !== 'object' || p.params === null) return false;
    
    for (const [key, value] of Object.entries(p.params)) {
      if (typeof key !== 'string' || !isNonEmptyTrimmed(key, 50) || isDangerousKey(key)) {
        return false;
      }
      
      if (!Array.isArray(value) || value.length !== 3) return false;
      if (!value.every(v => typeof v === 'number')) return false;
      
      const [min, max, def] = value;
      if (!isFiniteNumber(min) || !isFiniteNumber(max) || !isFiniteNumber(def)) {
        return false;
      }
      if (min >= max || def < min || def > max) {
        return false;
      }
    }
  }
  
  return true;
}
```

## Error Handling

### Shader Compilation Failure
1. Attempt compilation in offscreen WebGL2 context
2. Check `gl.getShaderInfoLog()` for errors
3. On failure:
   - Preserve previous preset
   - Show "👻 The spirits refused" toast (3s)
   - Log error to console
   - Revert to last known-good preset

### Audio Loading Failure
- Show error toast with filename
- Remove failed track from playlist
- Continue playback of other tracks

### Network Failure (Summon API)
- Timeout after 30s
- Fall back to offline generation
- Show "Summoning offline..." message

### Invalid Import
- Validate JSON structure
- Test-compile preset GLSL
- Show specific error: "Invalid skin format" or "Shader compilation failed"

## Testing Strategy

### Unit Tests (Vitest)
- **Audio**: Beat detection algorithm, EQ frequency ranges, playlist operations
- **Player**: Skin application (CSS variables), UI state management
- **Visualizer**: Shader compilation wrapper, preset cycling logic
- **Summoner**: Offline generation (keyword extraction, color mapping)
- **Validation**: Schema validators with valid/invalid fixtures

### Property-Based Tests (fast-check)
```typescript
import fc from 'fast-check';

// Preset param ranges
fc.assert(
  fc.property(
    fc.record({
      name: fc.string(),
      glsl: fc.string(),
      params: fc.dictionary(
        fc.string(),
        fc.tuple(fc.float(), fc.float(), fc.float())
      )
    }),
    (preset) => {
      for (const [key, [min, max, def]] of Object.entries(preset.params || {})) {
        return min <= def && def <= max && min < max;
      }
      return true;
    }
  )
);

// Skin palette colors are valid CSS
fc.assert(
  fc.property(
    fc.record({
      name: fc.string(),
      palette: fc.record({
        primary: fc.hexaString({ minLength: 7, maxLength: 7 }),
        secondary: fc.hexaString({ minLength: 7, maxLength: 7 }),
        background: fc.hexaString({ minLength: 7, maxLength: 7 }),
        text: fc.hexaString({ minLength: 7, maxLength: 7 }),
      }),
      fontFamily: fc.string()
    }),
    (skin) => validateSkin(skin)
  )
);
```

### Integration Tests
- Load audio file → play → EQ adjustment → verify audio context state
- Apply skin → verify CSS custom properties updated
- Load preset → verify shader compiled → verify rendering loop active
- Submit prompt → verify offline fallback generates valid result

### Performance Tests
- Measure FPS during visualizer render (target: >=50fps)
- Measure summon offline generation time (target: <1s)
- Measure preset switch latency (target: <100ms)

## Build & Development

### Vite Configuration
```typescript
// vite.config.ts
import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  build: {
    outDir: 'dist',
    target: 'es2020',
    sourcemap: true
  },
  server: {
    port: 3000
  },
  test: {
    globals: true,
    environment: 'jsdom'
  }
});
```

### TypeScript Configuration
- Target: ES2020
- Strict mode enabled
- Module: ESNext
- No implicit any

### NPM Scripts
- `dev`: vite dev server
- `build`: tsc type check + vite build
- `test`: vitest run
- `test:watch`: vitest watch mode

## Deployment (Future)
- Static site: dist/ folder
- Serverless function: api/summon.ts
- Platform: Vercel (or Netlify, Cloudflare Pages)
- Environment variables: OPENAI_API_KEY (optional)

## Kiro Integration

### Agent Hooks
1. **On file save** (`src/**/*.ts`, `tests/**/*.ts`, `api/**/*.ts`): Run type check and tests
2. **On schema change** (`src/summoner/schemas.ts`): Update design.md schema rules and README docs, adjust property tests
3. **On preset change** (`src/viz/presets.ts`): Review all presets for GLSL safety (reserved words, unbounded loops, black/saturated output)
4. **On task execution**: Run build to verify implementation compiles

Hooks use the Kiro v1 JSON format documented at https://kiro.dev/docs/hooks/. Each hook is a separate `.json` file in `.kiro/hooks/` with schema:
```json
{
  "version": "v1",
  "hooks": [{
    "name": "Hook name",
    "description": "What it does",
    "trigger": "PostFileSave|PostFileCreate|PostTaskExec|...",
    "matcher": "regex pattern for file paths",
    "action": {
      "type": "command|agent",
      "command": "shell command" || "prompt": "agent instruction"
    },
    "timeout": 120,
    "enabled": true
  }]
}
```

**M2 Note:** Hooks are valid JSON and conform to the v1 schema, but runtime loading by `kiro-cli` was not verified in the non-interactive session. If hooks don't fire, verify trigger spelling (PascalCase), matcher regex, and action type.

### Steering Documents
- `product.md`: Product vision, audience, hackathon requirements
- `tech.md`: Technology choices and constraints
- `structure.md`: Folder structure and responsibilities

### MCP Servers (Optional)
- Image generation server for sprite creation (if implemented)
- GLSL validation server (if implemented)
