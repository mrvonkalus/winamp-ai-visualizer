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

const themePresets: Record<string, string> = {
  matrix: `
vec4 fragment(vec2 uv) {
  float cols = 50.0;
  float col = floor(uv.x * cols);
  float speed = fract(col * 234.567) * 0.6 + 0.4;
  float y = fract(uv.y - uTime * speed * (0.2 + uBass * 0.4));
  float char = step(0.92, fract(sin(col * 234.0 + floor(y * 25.0)) * 43758.5453));
  vec3 color = vec3(0.0, char * (1.0 - uv.y * 0.7), 0.0);
  color *= texture(uFFT, vec2(col / cols, 0.5)).r * 3.0;
  return vec4(color, 1.0);
}
`,
  fire: `
vec4 fragment(vec2 uv) {
  vec2 p = uv;
  p.y -= uTime * 0.3;
  float n = fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  n += texture(uFFT, vec2(uv.x, 0.5)).r * uBass;
  float fire = smoothstep(0.3, 0.8, n) * (1.0 - uv.y);
  vec3 color = mix(vec3(1.0, 0.0, 0.0), vec3(1.0, 1.0, 0.0), fire);
  return vec4(color * fire, 1.0);
}
`,
  ocean: `
vec4 fragment(vec2 uv) {
  vec2 p = uv * 2.0 - 1.0;
  float wave = sin(p.x * 5.0 + uTime * 2.0) * 0.1;
  wave += sin(p.x * 8.0 - uTime * 1.5) * 0.05;
  wave += uBass * 0.2;
  float dist = abs(p.y - wave);
  vec3 color = mix(vec3(0.0, 0.3, 0.8), vec3(0.0, 0.8, 1.0), 1.0 - dist * 10.0);
  color *= texture(uFFT, vec2(uv.x, 0.5)).r * 2.0;
  return vec4(color, 1.0);
}
`,
  space: `
vec4 fragment(vec2 uv) {
  vec2 p = uv * 2.0 - 1.0;
  p.x *= uRes.x / uRes.y;
  vec3 color = vec3(0.0);
  for (int i = 0; i < 30; i++) {
    float fi = float(i);
    float angle = fi * 0.628 + uTime * 0.3;
    float radius = fract(uTime * 0.1 + fi * 0.033) * 2.0;
    vec2 pos = vec2(cos(angle), sin(angle)) * radius;
    float dist = length(p - pos);
    float star = (1.0 - smoothstep(0.0, 0.02, dist)) * texture(uFFT, vec2(fi * 0.033, 0.5)).r;
    color += vec3(star);
  }
  return vec4(color, 1.0);
}
`,
  rainbow: `
vec4 fragment(vec2 uv) {
  float hue = uv.x + uTime * 0.2 + uBass * 0.5;
  vec3 color = vec3(
    sin(hue * 6.28) * 0.5 + 0.5,
    sin((hue + 0.33) * 6.28) * 0.5 + 0.5,
    sin((hue + 0.67) * 6.28) * 0.5 + 0.5
  );
  float bars = step(0.5, fract(uv.y * 10.0 + uTime));
  color *= bars * texture(uFFT, vec2(uv.x, 0.5)).r * 3.0;
  return vec4(color, 1.0);
}
`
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

function detectTheme(prompt: string): string {
  const lower = prompt.toLowerCase();
  
  for (const [theme, _] of Object.entries(themePresets)) {
    if (lower.includes(theme)) {
      return theme;
    }
  }
  
  // Additional keyword mappings
  if (lower.includes('code') || lower.includes('rain') || lower.includes('digital')) {
    return 'matrix';
  }
  if (lower.includes('flame') || lower.includes('hell') || lower.includes('lava')) {
    return 'fire';
  }
  if (lower.includes('water') || lower.includes('wave') || lower.includes('sea')) {
    return 'ocean';
  }
  if (lower.includes('star') || lower.includes('galaxy') || lower.includes('cosmos')) {
    return 'space';
  }
  if (lower.includes('color') || lower.includes('spectrum') || lower.includes('prism')) {
    return 'rainbow';
  }
  
  // Default to matrix for cyberpunk vibes
  return 'matrix';
}

/**
 * Offline summoner: MUST produce valid output for ANY string input.
 * Handles edge cases: empty, whitespace-only, unicode, dangerous names, etc.
 */
export function offlineSummon(prompt: string): SummonResult {
  // Sanitize input
  const sanitized = sanitizePrompt(prompt);
  
  const colors = extractColors(sanitized);
  const theme = detectTheme(sanitized);
  
  const primary = colors[0] || '#00ff00';
  const secondary = colors[1] || '#00cc00';
  const highlight = colors[2] || '#00ffff';
  
  // Create safe, truncated name
  const safeName = sanitized.substring(0, 20) || 'Generated';
  
  const skin: Skin = {
    name: `Generated: ${safeName}`,
    palette: {
      primary,
      secondary,
      background: '#0a0a0a',
      text: primary,
      textAlt: secondary,
      highlight,
      spectrum: [secondary, primary, highlight]
    },
    fontFamily: 'monospace'
  };
  
  const preset: Preset = {
    name: `${theme.charAt(0).toUpperCase() + theme.slice(1)} - ${safeName}`,
    glsl: themePresets[theme] || themePresets.matrix
  };
  
  return { skin, preset };
}
