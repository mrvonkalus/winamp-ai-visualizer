import type { Preset } from './types';

export const builtInPresets: Preset[] = [
  {
    name: 'Waves',
    glsl: `
vec4 fragment(vec2 uv) {
  vec3 color = vec3(0.0);
  
  // Multiple bright oscilloscope/ribbon waves
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    
    // Log-spaced FFT sampling (now works with corrected FFT texture)
    float fftX = pow(fi / 5.0, 1.5); // More energy at low freqs
    float fftVal = texture(uFFT, vec2(fftX, 0.5)).r;
    
    // Wave function with bass/mid modulation
    float wave = sin(uv.x * 15.0 + uTime * 1.5 + fi * 0.5) * (0.15 + fftVal * 0.3 + uBass * 0.2);
    float midPoint = 0.3 + fi * 0.1;
    
    // Distance to wave line
    float dist = abs(uv.y - (midPoint + wave));
    
    // Bright glow with color variation
    float intensity = 0.005 / (dist + 0.001);
    vec3 waveColor = vec3(
      0.2 + sin(fi * 0.8 + uTime * 0.5) * 0.5 + 0.5,
      0.5 + uMid * 0.5,
      0.7 + uTreb * 0.3
    );
    
    color += waveColor * intensity * (0.5 + fftVal * 1.5);
  }
  
  // Idle motion baseline: gentle horizontal gradient animation
  color += vec3(0.1, 0.2, 0.15) * (0.2 + 0.1 * sin(uv.x * 3.0 + uTime * 0.5));
  
  // Beat flash
  color += vec3(1.0) * uBeat * 0.3;
  
  return vec4(color, 1.0);
}
`
  },
  {
    name: 'Tunnel',
    glsl: `
vec4 fragment(vec2 uv) {
  vec2 p = uv * 2.0 - 1.0;
  p.x *= uRes.x / uRes.y;
  
  float r = length(p);
  float a = atan(p.y, p.x);
  
  // Tunnel depth with bass modulation
  float tunnel = mod(1.0 / (r + 0.1) + uTime * 0.5 + uBass * 2.0, 1.0);
  float rings = mod(a * 6.0 + uTime * 2.0, 6.28) / 6.28;
  
  // Log-spaced FFT sampling
  float fftVal = texture(uFFT, vec2(tunnel, 0.5)).r;
  
  // Bright tunnel walls
  vec3 color = vec3(0.0);
  float wallGlow = smoothstep(0.45, 0.55, tunnel) * (1.0 + fftVal * 2.0);
  color.g = wallGlow * 0.8;
  color.b = wallGlow * 0.4;
  
  // Ring segments
  float ringGlow = smoothstep(0.45, 0.55, rings) * (0.5 + uMid * 1.5);
  color.r = ringGlow * 0.6;
  color.b += ringGlow * 0.3;
  
  // Idle baseline glow
  color += vec3(0.05, 0.1, 0.15) * (1.0 - r * 0.5);
  
  // Beat flash
  color += vec3(1.0, 0.5, 0.0) * uBeat * 0.5;
  
  return vec4(color, 1.0);
}
`
  },
  {
    name: 'Plasma',
    glsl: `
vec4 fragment(vec2 uv) {
  vec2 p = uv * 2.0 - 1.0;
  p.x *= uRes.x / uRes.y;
  
  // Multi-frequency plasma
  float v = 0.0;
  v += sin(p.x * 8.0 + uTime * 1.2);
  v += sin(p.y * 8.0 + uTime * 0.9);
  v += sin((p.x + p.y) * 6.0 + uTime * 1.5);
  v += sin(length(p) * 10.0 + uTime * 1.8);
  v *= 0.25;
  
  // Audio modulation
  v += uBass * 0.8;
  float fftVal = texture(uFFT, vec2(fract(v * 0.5 + 0.5), 0.5)).r;
  v += fftVal * 0.5;
  
  // Colorful plasma with good dynamic range
  vec3 color = vec3(
    0.4 + sin(v * 3.14159 + uTime * 0.5) * 0.5,
    0.5 + sin(v * 3.14159 + uTime * 0.5 + 2.0) * 0.5,
    0.6 + sin(v * 3.14159 + uTime * 0.5 + 4.0) * 0.4
  );
  
  // Brightness boost
  color *= 1.2 + uMid * 0.8;
  
  // Beat flash (not white, plasma color)
  color += color * uBeat * 1.5;
  
  return vec4(color, 1.0);
}
`
  },
  {
    name: 'Particles',
    glsl: `
vec4 fragment(vec2 uv) {
  vec2 p = uv * 2.0 - 1.0;
  p.x *= uRes.x / uRes.y;
  
  vec3 color = vec3(0.0);
  
  // Particle system with log-spaced FFT
  for (int i = 0; i < 24; i++) {
    float fi = float(i);
    
    float angle = fi * 0.26 + uTime * 0.8 + sin(fi * 0.5) * 2.0;
    float radius = mod(uTime * 0.3 + fi * 0.042, 1.2) * (0.8 + uMid * 0.6);
    
    vec2 pos = vec2(cos(angle), sin(angle)) * radius;
    float dist = length(p - pos);
    
    // Log-spaced FFT lookup
    float fftX = pow(fi / 24.0, 1.3);
    float fftVal = texture(uFFT, vec2(fftX, 0.5)).r;
    
    // Reduced intensity to prevent washout - tone-mapped glow
    float intensity = (0.008 / (dist + 0.015)) * (0.5 + fftVal * 0.8);
    intensity = intensity / (1.0 + intensity); // Tone mapping
    
    vec3 particleColor = vec3(
      0.3 + sin(fi * 0.3) * 0.5 + 0.5,
      0.6 + uMid * 0.4,
      0.8 + uTreb * 0.2
    );
    
    color += particleColor * intensity * 0.7; // Overall brightness reduction
  }
  
  // Idle ambient glow
  color += vec3(0.05, 0.1, 0.15) * (0.5 + 0.2 * sin(uTime * 0.8));
  
  // Treble sparkle (reduced)
  color += vec3(0.8, 0.9, 1.0) * uTreb * 0.15;
  
  return vec4(color, 1.0);
}
`
  },
  {
    name: 'Matrix',
    glsl: `
vec4 fragment(vec2 uv) {
  float cols = 50.0;
  float col = floor(uv.x * cols);
  
  // Falling glyphs with varied speeds (baseline always visible)
  float speed = 0.3 + fract(col * 234.567) * 0.4;
  float yOffset = mod(uv.y - uTime * speed * (1.0 + uBass * 0.5), 1.0);
  
  // Glyph pattern
  float glyphRow = floor(yOffset * 25.0);
  float glyphPattern = step(0.88, fract(sin(col * 234.0 + glyphRow) * 43758.5453));
  
  // Head brightness (leading edge of column)
  float headBrightness = 1.0 - smoothstep(0.0, 0.15, yOffset);
  
  // Tail fade
  float tailFade = 1.0 - smoothstep(0.15, 0.7, yOffset);
  
  // Log-spaced FFT per column
  float fftX = pow(col / cols, 1.2);
  float fftVal = texture(uFFT, vec2(fftX, 0.5)).r;
  
  // Bright green matrix rain
  float intensity = glyphPattern * (headBrightness * 2.0 + tailFade * 0.6) * (0.7 + fftVal * 1.5);
  vec3 color = vec3(0.0, intensity, intensity * 0.3);
  
  // Bass boost on heads
  color.g += headBrightness * uBass * 0.8;
  
  // Baseline falling rain (always visible even in silence)
  color += vec3(0.0, 0.1, 0.02) * glyphPattern * tailFade;
  
  // Beat flash (cyan tint)
  color += vec3(0.3, 1.0, 0.8) * uBeat * 0.6 * glyphPattern;
  
  return vec4(color, 1.0);
}
`
  },
  {
    name: 'Spiral',
    glsl: `
vec4 fragment(vec2 uv) {
  vec2 p = uv * 2.0 - 1.0;
  p.x *= uRes.x / uRes.y;
  
  float r = length(p);
  // Use continuous angle without branch cut
  float a = atan(p.y, p.x);
  
  // Logarithmic spiral with seamless rotation
  float spiral = mod(log(r + 0.1) * 4.0 - a * 2.5 + uTime * 0.8, 1.0);
  
  // FFT lookup using continuous normalized angle (0 to 1)
  float angleNorm = (a + 3.14159265) / (2.0 * 3.14159265); // Map -PI..PI to 0..1
  float fftX = pow(angleNorm, 1.2);
  float fftVal = texture(uFFT, vec2(fftX, 0.5)).r;
  
  // Spiral arms with glow - use sin/cos for seamless wrapping
  float spiralPhase = log(r + 0.1) * 4.0 - a * 2.5 + uTime * 0.8;
  float armGlow = 0.5 + 0.5 * cos(spiralPhase * 6.28318);
  armGlow = pow(armGlow, 3.0); // Sharpen arms
  
  vec3 color = vec3(0.0);
  color.r = armGlow * (0.6 + uTreb * 0.8);
  color.g = armGlow * (0.4 + fftVal * 1.2);
  color.b = armGlow * (0.7 + uMid * 0.6);
  
  // Idle baseline spiral (always visible)
  float idleGlow = 0.5 + 0.5 * cos((spiralPhase + 0.5) * 6.28318);
  color += vec3(0.1, 0.15, 0.2) * pow(idleGlow, 2.0) * (1.0 - r * 0.3);
  
  // Feedback trails (properly uses uPrev now that feedback bug is fixed)
  vec2 trailOffset = normalize(p) * 0.002 * (0.5 + uBass * 0.5);
  vec2 prevUv = uv + trailOffset;
  vec3 prev = texture(uPrev, prevUv).rgb;
  color = mix(prev * 0.92, color, 0.4);
  
  return vec4(color, 1.0);
}
`
  }
];

