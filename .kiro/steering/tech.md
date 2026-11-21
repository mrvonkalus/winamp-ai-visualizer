# Tech
- Vite + TypeScript, no heavy framework (vanilla or Preact).
- Web Audio API AnalyserNode for FFT/waveform; WebGL2 fragment shaders for
  visualizer presets (MilkDrop-like per-frame equations as GLSL uniforms).
- AI: server route that turns a prompt into (a) a skin JSON (colors, fonts,
  bitmap-style sprites via image generation) and (b) a GLSL preset; validate
  generated GLSL compiles before swapping in, fall back to last good preset.
- Hosting: static site + one serverless function (Vercel or similar).
- Tests: Vitest; property-based tests (fast-check) for preset parameter ranges
  and the skin JSON schema (Kiro PBT is a judged feature).
- License MIT. Keep /.kiro committed, never gitignored.
