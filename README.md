# 🎵 REANIMAMP

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

A browser-based Winamp-classic-style music player and AI-powered visualizer, brought back from the dead for **Kiroween 2026 Hackathon** (Resurrection category).

**Drop in a track, summon a skin and preset with AI, and watch your music come alive.**

---

## ✨ Features

- **Classic Winamp UI**: Fixed-size main window, 10-band EQ, playlist – pure 2000s nostalgia
- **WebGL2 Visualizer**: Full-screen shader-based visuals with 6+ built-in presets (Waves, Tunnel, Plasma, Particles, Matrix, Spiral)
- **AI Summoner**: Text prompt → instant skin + GLSL preset (with deterministic offline fallback, no API key required)
- **Beatmatched Auto-Switch**: Presets change automatically on detected bass drops
- **Export/Import**: Save and share your favorite skin+preset combos as JSON
- **Property-Based Testing**: Validated with fast-check for robust schema handling
- **No Account, No Tracking**: Everything runs client-side; audio never leaves your browser

---

## 🚀 Quick Start

```bash
npm install
npm run dev
```

Open http://localhost:3000 and:
1. Click **Test Tone** or drag in an audio file
2. Hit **Space** to play/pause
3. Press **P** to cycle presets, or **A** to toggle auto-switch
4. Type a prompt (e.g., "red fire waves") and click **Summon** for a new look

---

## 🎮 Controls

| Key | Action |
|-----|--------|
| **Space** | Play / Pause |
| **P** | Next Preset |
| **A** | Toggle Auto-Switch (beat-synced preset changes) |

### UI Buttons
- **Load File** / drag-and-drop: Add audio files to playlist
- **Microphone**: Use live mic input (requires permission)
- **Test Tone**: Play a built-in rhythmic synth (no copyrighted audio in repo)
- **EQ** / **PL**: Toggle equalizer and playlist windows
- **Summon**: Generate new skin + preset from text prompt
- **Export Current**: Save current skin+preset as JSON
- **Import JSON**: Load a saved skin+preset

---

## 🛠️ Architecture

```
src/
├── audio/         Web Audio API: playback, EQ, FFT analysis, beat detection
├── player/        Classic UI windows, skinning system (CSS custom properties)
├── viz/           WebGL2 shader runtime, preset management, 6 built-in presets
├── summoner/      AI prompt interface + deterministic offline fallback
└── main.ts        Application entry point

api/
└── summon.ts      Vercel-style serverless function (offline fallback when no API key)

tests/
├── BeatDetector.test.ts    Unit tests for beat detection
├── offline.test.ts         Offline summoner keyword/color extraction
├── schemas.test.ts         Schema validation unit tests
└── property.test.ts        Property-based tests (fast-check) for param ranges & schemas
```

### Tech Stack
- **Vite + TypeScript** (vanilla, no framework)
- **Web Audio API**: AnalyserNode for FFT, BiquadFilters for EQ
- **WebGL2**: Fragment shaders with MilkDrop-like feedback buffers
- **Vitest + fast-check**: Unit & property-based testing

---

## 🎨 Skinning & Presets

### Skin Format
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

### Preset Format
```json
{
  "name": "Waves",
  "glsl": "vec4 fragment(vec2 uv) { return vec4(uv.x, uv.y, uBass, 1.0); }",
  "params": {
    "speed": [0, 10, 5]
  }
}
```

GLSL presets receive these uniforms:
- `uTime`: seconds since start
- `uRes`: viewport resolution
- `uFFT`: 512×1 texture with FFT magnitudes
- `uBass`, `uMid`, `uTreb`: frequency band energies (0–1)
- `uBeat`: 1.0 on beat frame, else 0.0
- `uPrev`: previous frame (for trails)

### Offline Summoner
When no API key is present, the summoner:
1. Extracts color keywords from prompt ("red", "blue", etc.)
2. Detects theme keywords ("matrix", "fire", "ocean", "space", "rainbow")
3. Generates a palette and parameterized preset deterministically

Try prompts like:
- "green code rain matrix style"
- "red and orange flames"
- "blue ocean waves"
- "purple space stars"

---

## 🧪 Testing

```bash
npm test          # Run all tests
npm run test:watch  # Watch mode
```

**Test Coverage:**
- ✅ Beat detection algorithm (threshold, cooldown, adaptive averaging)
- ✅ Offline summoner (keyword extraction, color mapping, theme detection)
- ✅ Schema validation (skin, preset, summon result)
- ✅ **Property-based tests** (fast-check):
  - Preset param ranges [min, max, default] always valid
  - Skin palette colors are valid CSS
  - Offline summoner produces valid output for any string

---

## 🤖 Kiro workflow

This project was built with [Kiro](https://kiro.dev) (CLI 3.5, model Claude Sonnet 4.5) for Kiroween 2026. The `/.kiro` folder stays at the repo root and is committed (never gitignored).

### Specs and steering
Kiro started from steering docs in `.kiro/steering/` (product, structure, tech) and the visualizer spec in `.kiro/specs/visualizer/`: EARS requirements, a design doc, and a checkbox task list. Specs were refined in Kiro (acceptance criteria, schema rules, M2 tasks) before and during implementation.

### Hooks
Agent hooks live in `.kiro/hooks/` as documented v1 JSON (`version: "v1"`, PascalCase triggers such as `PostFileSave` and `PostTaskExec`):

- `typecheck-and-test-on-save.json` — run `tsc --noEmit` and Vitest when `src/`, `tests/`, or `api/` TypeScript is saved
- `schema-docs-sync.json` — prompt to keep design.md, README, and property tests in sync when `schemas.ts` changes
- `shader-safety-review.json` — review presets for reserved GLSL words and black/saturated output
- `spec-task-verify.json` — run `npm run build` after a spec task completes

Early drafts used an unofficial `.kiro.hook` format; those files were replaced by the documented schema.

### Property-test story
fast-check property tests are a judged Kiroween feature, and they earned their keep here.

The first Kiro pass shipped unit + property tests that went green on that run. A later independent rerun failed: whitespace-only names, tiny floats, and short GLSL slipped through. A follow-up Kiro pass tightened the validator and *also* relaxed some generators, which left several tests tautological — they returned a boolean and never called `expect` / `fc.assert`, so they could not fail. Mutation testing confirmed it: a validator that allowed `min == max`, or GLSL shorter than 10 characters, still passed the suite.

Those tests were rewritten to call the real validators, including negative properties (invalid ranges, NaN/Infinity, dangerous keys, blank names, short GLSL). A meta-test in `tests/meta.test.ts` now fails the suite if any `it()` body contains neither `expect(` nor `fc.assert(`. After the rewrite, the previously surviving mutants are killed, and the denormal policy in `design.md` matches `Number.isFinite`. The offline summoner also has a JSON round-trip and determinism property, plus mapping tests for `formatTime` and the log-scale FFT helper.

That loop — property tests catch a real bug, a sloppy fix weakens the tests, review and mutation testing restore them — is the story for the Kiro write-up.

---

## 📜 License

MIT License - see [LICENSE](LICENSE)

**Note:** All assets are original or generated. No trademarked Winamp assets or copyrighted audio files are included.

---

## 🎯 Kiroween 2026 Submission

**Category:** Resurrection  
**Team:** Ars Goetia Productions LLC  
**Hackathon:** Kiroween 2026  
**Submission Deadline:** Friday, December 4, 2:00 PM PT

### Required Deliverables
- ✅ Working public URL (pending deployment)
- ✅ Public MIT-licensed repo with `.kiro/` committed
- ⏳ YouTube demo video (<3 min, using Ars Goetia's own music)
- ⏳ Write-up of Kiro usage (this README)

---

## 🙏 Credits

Built with [Kiro](https://kiro.dev) for Kiroween 2026.  
Inspired by Winamp and MilkDrop, reimagined with AI.

**Summon something beautiful.** 🔮✨
