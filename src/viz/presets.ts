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

  // Dark background so particles read as colour, not grey fog
  vec3 color = vec3(0.01, 0.02, 0.04);

  for (int i = 0; i < 24; i++) {
    float fi = float(i);
    float angle = fi * 0.26 + uTime * 0.55 + sin(fi * 0.7 + uTime * 0.2) * 0.8;
    float radius = mod(uTime * 0.25 + fi * 0.042, 1.15) * (0.7 + uMid * 0.5);
    vec2 pos = vec2(cos(angle), sin(angle)) * radius;
    float dist = length(p - pos);

    float fftX = pow((fi + 0.5) / 24.0, 1.2);
    float fftVal = texture(uFFT, vec2(fftX, 0.5)).r;

    float glow = exp(-dist * dist * 90.0) * (0.8 + fftVal * 1.6 + uBass * 0.4);
    glow += 0.014 / (dist + 0.02) * (0.3 + fftVal * 0.6);
    glow = min(glow, 1.3);

    // Distinct hues per particle (cyan / magenta / lime / gold cycle)
    float hue = fract(fi * 0.17 + uTime * 0.03);
    vec3 particleColor = 0.5 + 0.5 * vec3(
      sin(hue * 6.28318),
      sin(hue * 6.28318 + 2.094),
      sin(hue * 6.28318 + 4.189)
    );
    particleColor = mix(vec3(dot(particleColor, vec3(0.33))), particleColor, 1.45);
    particleColor = clamp(particleColor, 0.05, 1.0);

    color += particleColor * glow * 0.6;
  }

  color += vec3(0.2, 0.45, 1.0) * uTreb * 0.08;
  color += vec3(1.0, 0.25, 0.45) * uBeat * 0.2;
  color = color / (1.0 + color * 0.35);
  return vec4(clamp(color, 0.0, 1.0), 1.0);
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

  float r = max(length(p), 1e-4);
  float a = atan(p.y, p.x);
  // Integer winding (3 arms): a jump of 2*PI at the atan branch cut
  // changes the phase by a multiple of 2*PI, so cos() is continuous.
  const float ARMS = 3.0;
  float spiralPhase = log(r) * 4.0 - a * ARMS + uTime * 0.8;
  float armGlow = pow(0.5 + 0.5 * cos(spiralPhase), 3.0);

  float fftX = fract(a / 6.28318530718);
  float fftVal = texture(uFFT, vec2(pow(fftX, 1.2), 0.5)).r;

  vec3 color = vec3(0.0);
  color.r = armGlow * (0.55 + uTreb * 0.7);
  color.g = armGlow * (0.45 + fftVal * 1.1);
  color.b = armGlow * (0.75 + uMid * 0.5);

  float idleGlow = pow(0.5 + 0.5 * cos(spiralPhase + 1.047), 2.0);
  color += vec3(0.08, 0.12, 0.2) * idleGlow * (1.0 - r * 0.3);

  vec2 trailOffset = (p / r) * 0.002 * (0.5 + uBass * 0.5);
  vec2 prevUv = uv + trailOffset;
  vec3 prev = texture(uPrev, prevUv).rgb;
  color = mix(prev * 0.92, color, 0.4);

  return vec4(color, 1.0);
}
`
  }
];

