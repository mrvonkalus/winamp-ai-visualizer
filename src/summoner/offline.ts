import type { SummonResult } from './schemas';
import type { Skin } from '../player/types';
import type { Preset } from '../viz/types';

const colorKeywords: Record<string, string> = {
  red: '#ff0000',
  green: '#00ff00',
  blue: '#0000ff',
  cyan: '#00ffff',
  magenta: '#ff00ff',
  yellow: '#ffff00',
  orange: '#ff8800',
  purple: '#8800ff',
  pink: '#ff0088',
  white: '#ffffff',
  black: '#000000',
  gray: '#808080',
  grey: '#808080'
};

const structureGLSL: Record<string, string> = {
  rings: `
vec4 fragment(vec2 uv) {
  vec2 p = uv * 2.0 - 1.0;
  p.x *= uRes.x / uRes.y;
  float r = length(p);
  float a = atan(p.y, p.x);
  float rings = mod(r * 10.0 - uTime * 2.0 + uBass * 3.0, 1.0);
  float fftVal = texture(uFFT, vec2(r * 0.5, 0.5)).r;
  float glow = pow(0.5 + 0.5 * cos(rings * 6.28), 4.0) * (1.0 + fftVal * 2.0);
  vec3 color = mix(COLOR1, COLOR2, glow) * glow;
  color += COLOR3 * fftVal * 0.3;
  // Decaying trail: max() never accumulates past the current frame's brightness
  // (additive feedback saturated every channel to white).
  color = max(color, texture(uPrev, uv).rgb * 0.82);
  color += vec3(0.05) * (1.0 - r * 0.5);
  return vec4(color, 1.0);
}`,
  rays: `
vec4 fragment(vec2 uv) {
  vec2 p = uv * 2.0 - 1.0;
  p.x *= uRes.x / uRes.y;
  float r = length(p);
  float a = (atan(p.y, p.x) + 3.14159) / 6.28318;
  float rays = pow(0.5 + 0.5 * cos(a * 16.0 + uTime * 2.0), 3.0);
  float fftVal = texture(uFFT, vec2(a, 0.5)).r;
  vec3 color = COLOR1 * rays * (0.8 + uBass * 1.5);
  color += COLOR2 * fftVal * rays * 2.0;
  color += COLOR3 * (1.0 - r) * 0.2;
  color += vec3(0.03);
  return vec4(color, 1.0);
}`,
  grid: `
vec4 fragment(vec2 uv) {
  vec2 grid = fract(uv * 20.0 + vec2(uTime * 0.5, -uTime * 0.3));
  float lines = step(0.95, grid.x) + step(0.95, grid.y);
  float fftVal = texture(uFFT, vec2(uv.x, 0.5)).r;
  vec3 color = COLOR1 * lines * (1.0 + fftVal * 2.0 + uBass * 1.0);
  color += COLOR2 * fftVal * 0.5;
  color += vec3(0.02);
  return vec4(color, 1.0);
}`,
  ribbons: `
vec4 fragment(vec2 uv) {
  vec3 color = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float wave = sin(uv.x * 10.0 + fi * 1.0 + uTime * (1.0 + fi * 0.2)) * 0.15;
    float y = 0.2 + fi * 0.15;
    float dist = abs(uv.y - (y + wave + uBass * 0.1));
    float fftVal = texture(uFFT, vec2(pow(fi / 5.0, 1.2), 0.5)).r;
    float intensity = (0.01 / (dist + 0.005)) * (0.8 + fftVal * 1.5);
    color += mix(COLOR1, COLOR2, fi / 5.0) * intensity;
  }
  color += COLOR3 * uTreb * 0.2;
  color += vec3(0.05);
  return vec4(color, 1.0);
}`,
  rain: `
vec4 fragment(vec2 uv) {
  float cols = 40.0;
  float col = floor(uv.x * cols);
  float speed = 0.4 + fract(col * 123.456) * 0.4;
  float y = fract(uv.y - uTime * speed * (1.0 + uBass * 0.5));
  float drop = step(0.9, fract(sin(col * 123.0 + floor(y * 20.0)) * 43758.5));
  float fftVal = texture(uFFT, vec2(col / cols, 0.5)).r;
  float brightness = (1.0 - y) * (0.7 + fftVal * 1.5);
  vec3 color = mix(COLOR1, COLOR2, 1.0 - y) * drop * brightness;
  color += COLOR1 * 0.05;
  return vec4(color, 1.0);
}`,
  vortex: `
vec4 fragment(vec2 uv) {
  vec2 p = uv * 2.0 - 1.0;
  p.x *= uRes.x / uRes.y;
  float r = length(p);
  float a = atan(p.y, p.x);
  float spiral = mod(log(r + 0.1) * 3.0 - a * 3.0 + uTime * 1.5, 1.0);
  float fftVal = texture(uFFT, vec2(r * 0.5, 0.5)).r;
  float glow = pow(0.5 + 0.5 * cos(spiral * 6.28), 4.0);
  vec3 color = COLOR1 * glow * (1.0 + uBass * 1.5);
  color += COLOR2 * fftVal * 2.0;
  color += COLOR3 * (1.0 - r * 0.3) * 0.2;
  // Decaying trail: max() never accumulates past the current frame's brightness
  // (additive feedback saturated every channel to white).
  color = max(color, texture(uPrev, uv).rgb * 0.82);
  color += vec3(0.04);
  return vec4(color, 1.0);
}`
};

/**
 * Sanitize input prompt to prevent injection and ensure valid output.
 * - Trim whitespace
 * - Replace dangerous characters
 * - Normalize to ASCII-safe subset
 * - Limit length
 */
function sanitizePrompt(prompt: string): string {
  // Trim and normalize whitespace
  let sanitized = prompt.trim().replace(/\s+/g, ' ');
  
  // If empty after trim, use default
  if (sanitized.length === 0) {
    sanitized = 'default visualization';
  }
  
  // Remove or replace problematic characters
  sanitized = sanitized
    .replace(/[<>{}[\]\\]/g, '') // Remove brackets and backslashes
    .replace(/[^\x20-\x7E]/g, ''); // Keep only printable ASCII
  
  // Ensure not dangerous property name
  const dangerous = ['__proto__', 'constructor', 'prototype', 'eval', 'function'];
  const lower = sanitized.toLowerCase();
  if (dangerous.some(d => lower === d || lower.startsWith(d + ' '))) {
    sanitized = 'safe_' + sanitized;
  }
  
  // Limit length
  if (sanitized.length > 100) {
    sanitized = sanitized.substring(0, 100);
  }
  
  // Final check: if somehow empty, use default
  if (sanitized.trim().length === 0) {
    sanitized = 'default visualization';
  }
  
  return sanitized;
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) || 1; // Ensure non-zero
}

interface MoodPalette {
  primary: string;
  secondary: string;
  highlight: string;
  background: string;
  text: string;
  textAlt: string;
}

const moodPalettes: Array<{ keys: string[]; palette: MoodPalette }> = [
  {
    keys: ['hades', 'blood', 'vault', 'infernal', 'demon', 'hell', 'crimson', 'inferno'],
    palette: {
      primary: '#ff1a1a',
      secondary: '#8b0000',
      highlight: '#ff6b4a',
      background: '#120000',
      text: '#ff6666',
      textAlt: '#8b0000'
    }
  },
  {
    keys: ['ice', 'frost', 'frozen', 'snow', 'arctic', 'glacier', 'cathedral', 'winter'],
    palette: {
      primary: '#7ffcff',
      secondary: '#2f7dff',
      highlight: '#c0f8ff',
      background: '#020814',
      text: '#e8ffff',
      textAlt: '#7ffcff'
    }
  },
  {
    keys: ['sunset', 'dusk', 'synthwave', 'vaporwave', 'neon'],
    palette: {
      primary: '#ff2bd6',
      secondary: '#ff7a18',
      highlight: '#ffe566',
      background: '#140018',
      text: '#ff9ad8',
      textAlt: '#ff7a18'
    }
  },
  {
    keys: ['matrix', 'code rain'],
    palette: {
      primary: '#00ff41',
      secondary: '#003b00',
      highlight: '#9aff9a',
      background: '#000000',
      text: '#00ff41',
      textAlt: '#00aa00'
    }
  },
  {
    keys: ['fire', 'flame', 'ember', 'flames'],
    palette: {
      primary: '#ff4400',
      secondary: '#ffaa00',
      highlight: '#ffee66',
      background: '#140800',
      text: '#ffcc88',
      textAlt: '#ff8800'
    }
  },
  {
    keys: ['gold', 'golden', 'temple', 'amber'],
    palette: {
      primary: '#ffd24a',
      secondary: '#c4851a',
      highlight: '#fff1a8',
      background: '#140e00',
      text: '#ffe9a0',
      textAlt: '#c4851a'
    }
  },
  {
    keys: ['toxic', 'swamp', 'acid', 'slime'],
    palette: {
      primary: '#b6ff00',
      secondary: '#3d5c00',
      highlight: '#eaff6b',
      background: '#050a00',
      text: '#d4ff66',
      textAlt: '#6a8f00'
    }
  }
];

function shiftHex(hex: string, amount: number): string {
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const ch = (i: number) => {
    const v = Math.max(0, Math.min(255, parseInt(h.slice(i, i + 2), 16) + amount));
    return v.toString(16).padStart(2, '0');
  };
  return `#${ch(0)}${ch(2)}${ch(4)}`;
}

function matchMood(prompt: string): MoodPalette | null {
  const lower = prompt.toLowerCase();
  for (const mood of moodPalettes) {
    if (mood.keys.some((k) => lower.includes(k))) return mood.palette;
  }
  return null;
}

function extractColors(prompt: string): string[] {
  const words = prompt.toLowerCase().split(/\s+/);
  const colors: string[] = [];

  for (const word of words) {
    if (colorKeywords[word]) {
      colors.push(colorKeywords[word]);
    }
  }

  // If no colors found, generate from hash
  if (colors.length === 0) {
    const hash = hashString(prompt);
    const hue = (hash % 360);
    colors.push(`hsl(${hue}, 100%, 50%)`);
    colors.push(`hsl(${(hue + 120) % 360}, 100%, 50%)`);
    colors.push(`hsl(${(hue + 240) % 360}, 100%, 50%)`);
  }

  return colors;
}

function paletteFromPrompt(prompt: string): MoodPalette {
  const mood = matchMood(prompt);
  if (mood) return mood;

  const colors = extractColors(prompt);
  const primary = colors[0] || '#00ff00';
  const secondary = colors[1] || (primary.startsWith('#') && primary.length === 7 ? shiftHex(primary, -80) : '#00cc00');
  const highlight = colors[2] || (primary.startsWith('#') && primary.length === 7 ? shiftHex(primary, 40) : '#00ffff');
  return {
    primary,
    secondary,
    highlight,
    background: '#0a0a0a',
    text: primary,
    textAlt: secondary
  };
}

function detectTheme(prompt: string): string {
  const lower = prompt.toLowerCase();
  const hash = hashString(prompt);
  
  // Map keywords to structures
  if (lower.includes('ring') || lower.includes('circle') || lower.includes('ripple')) {
    return 'rings';
  }
  if (lower.includes('ray') || lower.includes('beam') || lower.includes('radial') || lower.includes('sun')) {
    return 'rays';
  }
  if (lower.includes('grid') || lower.includes('matrix') || lower.includes('net') || lower.includes('cyber')) {
    return 'grid';
  }
  if (lower.includes('ribbon') || lower.includes('wave') || lower.includes('flow') || lower.includes('stream')) {
    return 'ribbons';
  }
  if (lower.includes('rain') || lower.includes('fall') || lower.includes('drip') || lower.includes('cascade')) {
    return 'rain';
  }
  if (lower.includes('vortex') || lower.includes('spiral') || lower.includes('twist') || lower.includes('swirl')) {
    return 'vortex';
  }
  
  // Use hash to pick structure family for variety
  const structures = ['rings', 'rays', 'grid', 'ribbons', 'rain', 'vortex'];
  return structures[hash % structures.length];
}

function hexToVec3(hex: string): string {
  // Parse hex color to vec3
  let clean = hex.replace('#', '');
  if (clean.startsWith('hsl')) {
    // For generated HSL, convert to approximate RGB
    const match = clean.match(/hsl\((\d+),\s*(\d+)%,\s*(\d+)%\)/);
    if (match) {
      const h = parseInt(match[1]) / 360;
      const s = parseInt(match[2]) / 100;
      const l = parseInt(match[3]) / 100;
      // Simple HSL to RGB
      const r = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const absR = Math.abs(r);
      const hueToRgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1/6) return p + (q - p) * 6 * t;
        if (t < 1/2) return q;
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
        return p;
      };
      const rVal = hueToRgb(2 * l - absR, absR, h + 1/3);
      const gVal = hueToRgb(2 * l - absR, absR, h);
      const bVal = hueToRgb(2 * l - absR, absR, h - 1/3);
      return `vec3(${rVal.toFixed(3)}, ${gVal.toFixed(3)}, ${bVal.toFixed(3)})`;
    }
  }
  
  if (clean.length === 3) {
    clean = clean.split('').map(c => c + c).join('');
  }
  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;
  return `vec3(${r.toFixed(3)}, ${g.toFixed(3)}, ${b.toFixed(3)})`;
}

/**
 * Offline summoner: MUST produce valid output for ANY string input.
 * Handles edge cases: empty, whitespace-only, unicode, dangerous names, etc.
 * Bakes palette colors into GLSL for visible theming.
 */
export function offlineSummon(prompt: string): SummonResult {
  // Sanitize input
  const sanitized = sanitizePrompt(prompt);
  
  const theme = detectTheme(sanitized);
  const pal = paletteFromPrompt(sanitized);
  const { primary, secondary, highlight } = pal;

  // Create safe, truncated name
  const safeName = sanitized.substring(0, 20) || 'Generated';
  
  const skin: Skin = {
    name: `${safeName}`,
    palette: {
      primary,
      secondary,
      background: pal.background,
      text: pal.text,
      textAlt: pal.textAlt,
      highlight,
      spectrum: [secondary, primary, highlight]
    },
    fontFamily: 'monospace'
  };
  
  // Bake colors into GLSL
  let glsl = structureGLSL[theme] || structureGLSL.rings;
  
  // Replace COLOR placeholders with actual vec3 values
  glsl = glsl.replace(/COLOR1/g, hexToVec3(primary));
  glsl = glsl.replace(/COLOR2/g, hexToVec3(secondary));
  glsl = glsl.replace(/COLOR3/g, hexToVec3(highlight));
  
  const preset: Preset = {
    name: `${safeName} (${theme})`,
    glsl
  };
  
  return { skin, preset };
}
