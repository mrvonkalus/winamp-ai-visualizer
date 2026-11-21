# Design notes (draft)
- Audio graph: MediaElementSource -> 10 BiquadFilters (EQ) -> Analyser -> out.
  Analyser feeds a Float32 FFT texture + bass/mid/treble/beat uniforms per frame.
- Preset format: { name, glsl (fragment body), params: {k: [min,max,default]} }.
  Runtime wraps body in a fixed header exposing uTime, uRes, uFFT, uBass, uMid,
  uTreb, uBeat, uPrev (feedback buffer for MilkDrop-style trails).
- Skin format: { palette, fontFamily, sprites: {mainBg, buttons...} as data URLs }.
- Summon endpoint: prompt -> LLM (best available model) returns preset+palette
  JSON; image model renders a pixel-art panel sprite. Server validates JSON
  schema; client test-compiles GLSL in an offscreen context before swapping.
- Kiro features to showcase: spec-driven tasks, agent hook that runs the
  property tests on save, a hook that regenerates preset thumbnails, steering
  docs above, and an MCP server if useful (e.g. image generation).
