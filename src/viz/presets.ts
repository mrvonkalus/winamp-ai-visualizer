import type { Preset } from './types';

export const builtInPresets: Preset[] = [
  {
    name: 'Waves',
    glsl: `
vec4 fragment(vec2 uv) {
  float wave = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float freq = texture(uFFT, vec2(fi * 0.05, 0.5)).r;
    wave += sin(uv.x * 10.0 + uTime * 2.0 + fi) * freq * 0.1;
  }
  wave += uv.y;
  
  vec3 color = vec3(0.0);
  if (wave > 0.4 && wave < 0.6) {
    color = mix(vec3(0.0, 1.0, 0.0), vec3(0.0, 1.0, 1.0), uBass);
  }
  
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
  
  float tunnel = mod(1.0 / r + uTime * 0.5 + uBass * 2.0, 1.0);
  float rings = mod(a * 8.0 + uTime, 6.28) / 6.28;
  
  float fft = texture(uFFT, vec2(tunnel, 0.5)).r;
  
  vec3 color = vec3(0.0);
  color.g = smoothstep(0.4, 0.6, tunnel) * fft;
  color.b = smoothstep(0.4, 0.6, rings) * uMid;
  color.r = uBeat;
  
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
  
  float v = 0.0;
  v += sin(p.x * 10.0 + uTime);
  v += sin(p.y * 10.0 + uTime * 1.1);
  v += sin((p.x + p.y) * 10.0 + uTime * 0.9);
  v += sin(length(p) * 10.0 + uTime * 1.3);
  v *= 0.25;
  
  v += uBass * 0.5;
  
  vec3 color = vec3(
    sin(v * 3.14159 + uTime),
    sin(v * 3.14159 + uTime + 2.0),
    sin(v * 3.14159 + uTime + 4.0)
  ) * 0.5 + 0.5;
  
  if (uBeat > 0.5) {
    color = vec3(1.0);
  }
  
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
  
  for (int i = 0; i < 20; i++) {
    float fi = float(i);
    float angle = fi * 0.314 + uTime * 0.5;
    float radius = mod(uTime * 0.2 + fi * 0.1, 1.0) * (1.0 + uMid);
    
    vec2 pos = vec2(cos(angle), sin(angle)) * radius;
    float dist = length(p - pos);
    
    float fft = texture(uFFT, vec2(fi * 0.05, 0.5)).r;
    float intensity = (1.0 - smoothstep(0.0, 0.1, dist)) * fft;
    
    color += vec3(0.0, intensity, intensity * 0.5);
  }
  
  color += vec3(uTreb * 0.2);
  
  return vec4(color, 1.0);
}
`
  },
  {
    name: 'Matrix',
    glsl: `
vec4 fragment(vec2 uv) {
  float cols = 40.0;
  float col = floor(uv.x * cols);
  float speed = fract(col * 123.456) * 0.5 + 0.5;
  float y = fract(uv.y - uTime * speed * (0.3 + uBass * 0.3));
  
  float char = step(0.95, fract(sin(col * 123.0 + floor(y * 20.0)) * 43758.5453));
  
  vec3 color = vec3(0.0, char, 0.0);
  color *= (1.0 - uv.y) * (1.0 + uBass);
  
  float fft = texture(uFFT, vec2(col / cols, 0.5)).r;
  color.g *= fft * 2.0;
  
  if (uBeat > 0.5) {
    color.b = 0.5;
  }
  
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
  float a = atan(p.y, p.x);
  
  float spiral = mod(log(r + 0.1) * 5.0 - a * 3.0 + uTime, 1.0);
  
  float fftIdx = fract(a / 6.28);
  float fft = texture(uFFT, vec2(fftIdx, 0.5)).r;
  
  vec3 color = vec3(0.0);
  color.r = smoothstep(0.4, 0.6, spiral) * uTreb;
  color.g = smoothstep(0.3, 0.7, spiral) * fft * 2.0;
  color.b = smoothstep(0.2, 0.8, spiral) * uMid;
  
  // Feedback for trails
  vec2 prevUv = uv + vec2(0.001) * (uBass - 0.5);
  vec3 prev = texture(uPrev, prevUv).rgb;
  color = mix(prev * 0.95, color, 0.3);
  
  return vec4(color, 1.0);
}
`
  }
];
