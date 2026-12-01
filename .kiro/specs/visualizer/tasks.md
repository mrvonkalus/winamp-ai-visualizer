# Implementation Tasks

## Milestone 1: Foundation & Core Features

### Setup & Scaffolding
- [x] 1.1 Create Vite + TypeScript project with vanilla template (R1-R20)
- [x] 1.2 Configure tsconfig.json with strict mode and ES2020 target (R1-R20)
- [x] 1.3 Configure vite.config.ts with Vitest integration (R20)
- [x] 1.4 Add package.json scripts: dev, build, test (R20)
- [x] 1.5 Create .gitignore (node_modules, dist, .env*) (R1-R20)
- [x] 1.6 Ensure .kiro/ directory is NOT in .gitignore (R1-R20)
- [x] 1.7 Keep existing LICENSE (MIT) and README.md (R1-R20)

### Audio Engine (src/audio/)
- [x] 2.1 Implement AudioEngine class with Web Audio API context (R1, R2, R19)
- [x] 2.2 Add file loading via FileReader + MediaElementSource (R1, R3)
- [x] 2.3 Add microphone input via getUserMedia (R3, R19)
- [x] 2.4 Add test tone generator with OscillatorNode synth (R3)
- [x] 2.5 Implement 10-band EQ with BiquadFilterNode chain (R4)
- [x] 2.6 Implement AnalyserNode with 512-bin FFT (R5)
- [x] 2.7 Add bass/mid/treble band energy calculation (R5)
- [x] 2.8 Implement beat detection with adaptive threshold (R5, R13)
- [x] 2.9 Add play/pause/stop/seek/volume controls (R2)
- [x] 2.10 Implement Playlist class with add/remove/select (R6)
- [x] 2.11 Add EventEmitter for audio events (play, pause, ended) (R2)

### Player UI (src/player/)
- [x] 3.1 Create PlayerUI class and main window HTML structure (R7)
- [x] 3.2 Implement LED time display (MM:SS format) (R2, R7)
- [x] 3.3 Implement scrolling song title (R7)
- [x] 3.4 Add transport buttons (play, pause, stop) with event handlers (R2, R7)
- [x] 3.5 Add seek slider with drag support (R2, R7)
- [x] 3.6 Add volume slider (R2, R7)
- [x] 3.7 Add mini 10-bar spectrum visualizer in main window (R7)
- [x] 3.8 Create EQ window with 10 vertical sliders (R4, R8)
- [x] 3.9 Create Playlist window with scrollable track list (R6, R8)
- [x] 3.10 Add window toggle buttons (EQ, Playlist) (R8)
- [x] 3.11 Implement Skin loader with CSS custom properties (R9)
- [x] 3.12 Create default "Edge" green skin JSON (R9)
- [x] 3.13 Style all UI components with original CSS (no Winamp assets) (R7)

### Visualizer (src/viz/)
- [x] 4.1 Create Visualizer class with WebGL2 context (R10, R11)
- [x] 4.2 Implement fullscreen canvas with pointer-events handling (R10)
- [x] 4.3 Create GLSL runtime with fixed header (uTime, uRes, uFFT, etc.) (R10, R11)
- [x] 4.4 Implement FFT texture upload (512x1 RGBA) (R10)
- [x] 4.5 Implement feedback buffer (ping-pong render targets) (R10)
- [x] 4.6 Add shader compilation with error handling (R11, R16)
- [x] 4.7 Implement preset loading with validation (R11, R16)
- [x] 4.8 Create 6 built-in presets (Waves, Tunnel, Plasma, Particles, Matrix, Spiral) (R12)
- [x] 4.9 Add preset cycling on key press ('P' key) (R13)
- [x] 4.10 Add auto-switch mode with beat detection integration (R13)
- [x] 4.11 Implement render loop targeting 60fps (R10)
- [x] 4.12 Add "The spirits refused" error toast (R16)

### Summoner (src/summoner/)
- [x] 5.1 Create SummonerUI class with prompt input field (R14)
- [x] 5.2 Add submit button and loading indicator (R14)
- [x] 5.3 Define Skin and Preset TypeScript interfaces (R9, R11, R17)
- [x] 5.4 Implement schema validators (validateSkin, validatePreset) (R17)
- [x] 5.5 Implement offline fallback: keyword extraction (R15, R16)
- [x] 5.6 Implement offline fallback: color extraction and palette generation (R15)
- [x] 5.7 Implement offline fallback: theme detection and preset generation (R15)
- [x] 5.8 Add summon API client with fetch + timeout (30s) (R15)
- [x] 5.9 Integrate shader test-compile before applying preset (R16)
- [x] 5.10 Add error handling and "spirits refused" message (R16)

### API Endpoint (api/)
- [x] 6.1 Create summon.ts Vercel-style serverless function (R15)
- [x] 6.2 Add POST handler accepting { prompt: string } (R15)
- [x] 6.3 Add environment variable check for API keys (R15)
- [x] 6.4 Implement LLM call placeholder (returns offline result if no key) (R15)
- [x] 6.5 Add server-side schema validation (R17)
- [x] 6.6 Return JSON response with { skin, preset } (R15)

### Export/Import
- [x] 7.1 Add export button to UI (R18)
- [x] 7.2 Implement JSON export (current skin + preset) (R18)
- [x] 7.3 Add import button with file picker (R18)
- [x] 7.4 Add drag-and-drop zone for JSON import (R18)
- [x] 7.5 Validate imported JSON and show errors (R18)

### Testing
- [x] 8.1 Install Vitest and fast-check (R20)
- [x] 8.2 Write unit tests for beat detection algorithm (R5, R20)
- [x] 8.3 Write unit tests for offline summoner (keyword/color extraction) (R15, R20)
- [x] 8.4 Write property tests for preset param ranges (R11, R20)
- [x] 8.5 Write property tests for skin schema validation (R9, R20)
- [x] 8.6 Write unit tests for playlist operations (R6, R20)
- [x] 8.7 Write unit tests for schema validators (R17, R20)
- [x] 8.8 Ensure all tests pass with `npm test` (R20)

### Integration & Polish
- [x] 9.1 Wire AudioEngine to PlayerUI (R1, R2)
- [x] 9.2 Wire AudioEngine to Visualizer (R5, R10)
- [x] 9.3 Wire SummonerUI to API and skin/preset application (R14, R15)
- [x] 9.4 Add keyboard shortcuts (Space = play/pause, P = next preset) (R2, R13)
- [x] 9.5 Test file drag-and-drop for audio and JSON (R1, R18)
- [x] 9.6 Fix all TypeScript errors with `tsc --noEmit` (R1-R20)
- [x] 9.7 Verify build succeeds with `npm run build` (R1-R20)
- [x] 9.8 Verify tests pass with `npm test` (R20)

### Kiro Agent Hooks
- [x] 10.1 Create .kiro/hooks/test-on-save.kiro.hook (run tests on src/**/*.ts save) (R20)
- [x] 10.2 Create .kiro/hooks/update-readme.kiro.hook (update README on schema change) (R17)

## Milestone 2: Stage A - Fixes & Enhancements
- [x] 11.1 Create src/audio/fftMap.ts with pure mapFFTLogScale function (log-spaced, adaptive dB, handles NaN/Infinity)
- [x] 11.2 Update Visualizer to use R8/RED format for FFT texture (WebGL2)
- [x] 11.3 Fix feedback bug: separate copy program, proper FBO->screen blit, swap buffers correctly
- [x] 11.4 Cache uniform locations on preset load for performance
- [x] 11.5 Rewrite ALL six presets (Waves, Tunnel, Plasma, Particles, Matrix, Spiral) for visibility
- [x] 11.6 Ensure each preset has idle motion baseline + audio reactivity + no pure black/white
- [x] 11.7 Add debug API (?debug URL param): window.__reanimamp with preset controls + setSyntheticAudio
- [x] 11.8 Implement synthetic audio generator for deterministic headless testing
- [x] 11.9 Create src/player/formatTime.ts pure function (MM:SS, HH:MM:SS, --:-- for NaN/Infinity)
- [x] 11.10 Track elapsed time for tone/mic sources (AudioContext.currentTime delta minus paused time)
- [x] 11.11 Update LED from requestAnimationFrame loop (not just 'timeupdate' event)
- [x] 11.12 Disable seek slider for infinite duration sources (tone/mic)
- [x] 11.13 Delete old .kiro/hooks/*.hook files (invalid format)
- [x] 11.14 Create typecheck-and-test-on-save.json hook (PostFileSave, command)
- [x] 11.15 Create schema-docs-sync.json hook (PostFileSave on schemas.ts, agent)
- [x] 11.16 Create shader-safety-review.json hook (PostFileSave on presets.ts, agent)
- [x] 11.17 Create spec-task-verify.json hook (PostTaskExec, npm run build)
- [x] 11.18 Fix schemas.ts: use Number.isFinite, denormals ARE allowed (finite is enough)
- [x] 11.19 Update design.md to document denormal policy (allowed, not rejected)
- [x] 11.20 Rewrite property tests to call real validators with VALID inputs (positive tests)
- [x] 11.21 Add property tests for MUTATED/INVALID inputs (negative tests: min>=max, NaN, etc.)
- [x] 11.22 Add JSON round-trip property test for offlineSummon
- [x] 11.23 Add determinism property test for offlineSummon (same input => same output)
- [x] 11.24 Add property tests for mapFFTLogScale (length, range, handles NaN/Infinity, monotone)
- [x] 11.25 Add property tests for formatTime (never throws, matches regex, correct formats)

## Milestone 2: Deployment & Demo (Future)
- [ ] Deploy to Vercel/Netlify with serverless function
- [ ] Create demo video (<3 min) with Ars Goetia music
- [ ] Upload video to YouTube (public, unlisted OK)
- [ ] Write Kiro usage write-up in README
- [ ] Submit to Devpost before Dec 4, 2:00 PM PT

## Milestone 3: Dec 1 Polish Pass
- [x] 12.1 Create src/viz/tonemap.ts with pure toneMapPreserveHue function
- [x] 12.2 Tone-map every preset in GLSL_MAIN (before the RGBA8 framebuffer clamps channels) and in the final blit
- [x] 12.3 Fix ice palette: highlight #c0f8ff (not #ffffff), secondary deep ice blue #2f7dff (not near-white #d7fbff)
- [x] 12.4 Vortex/rings feedback uses a decaying max(color, prev*0.82) trail; additive feedback saturated to white (verified in headless Chrome: 0% white pixels in the centre for ice cathedral)
- [x] 12.5 Add fast-check property: toneMap output channels in [0,1]
- [x] 12.6 Add fast-check property: toneMap preserves hue (non-grey input not pure white)
- [x] 12.7 Add fast-check property: toneMap preserves channel ordering
- [x] 12.8 Add fast-check property: toneMap is idempotent
- [x] 12.9 Add property test: all moodPalettes primary/secondary/highlight not near-white (spread > 0.15)
- [x] 12.9b Add property: summoned GLSL never uses additive uPrev feedback; GLSL_MAIN always tone-maps
- [x] 12.10 Create src/player/drag.ts with clampPosition function
- [x] 12.11 Add makeDraggable function with pointer events (down/move/up, setPointerCapture)
- [x] 12.12 Add fast-check property: clampPosition keeps rect inside viewport
- [x] 12.13 Add fast-check property: clampPosition is idempotent
- [x] 12.14 Add dragging to main player window (.title-bar)
- [x] 12.15 Add dragging to EQ window (.eq-header)
- [x] 12.16 Add dragging to playlist window (.playlist-header)
- [x] 12.17 Add summoner-header div to SummonerUI and make it draggable
- [x] 12.18 Update CSS: cursor:move on all draggable headers
- [x] 12.19 Update CSS: 3D borders (inset box-shadow) on all windows
- [x] 12.20 Update CSS: title bars use a dark tint of the skin (color-mix) so skin text stays readable on every palette
- [x] 12.21 Update CSS: LED timer/readouts with glow (text-shadow)
- [x] 12.22 Update CSS: EQ window position (left:310px, not overlapping main)
- [x] 12.23 Update CSS: Playlist window position (top:312px, below the main window)
- [x] 12.24 Add playlist empty state: "No tracks — drop a file or Test Tone" (rendered on first paint)
- [x] 12.25 Add .playlist-empty CSS style (dim LED text)
- [x] 12.26 Add previousState tracking in main.ts App class
- [x] 12.27 Save current skin+preset before applying summon result
- [x] 12.28 Add undo button to SummonerUI (hidden by default)
- [x] 12.29 Show undo button after successful summon
- [x] 12.30 Wire undo button to restore previousState
- [x] 12.31 Add 'undo' event handler in main.ts
- [x] 12.32 Update summoner.css with undo button styles
- [x] 12.33 Remove matcher from spec-task-verify.json hook (PostTaskExec)
- [x] 12.34 Verify all 4 hooks use v1 schema (version, name, trigger, action, timeout, enabled)

## Milestone 4: Demo Package
- [x] 13.1 Create src/demo/demo.ts with demoTimeline() pure function
- [x] 13.2 Timeline: start Test Tone, cycle every preset (~6s each), summon "ice cathedral", summon "blood red hades vault", end
- [x] 13.3 Add runDemo(app hooks) function: executes timeline with setTimeout, shows caption bar, hides cursor
- [x] 13.4 Trigger demo with ?demo URL param: show "▶ Click to start demo" overlay, then run
- [x] 13.5 Reuse AudioEngine.loadTestTone, Visualizer.setPreset(index) (captions match the screen), SummonerUI.requestSummon for demo steps
- [x] 13.6 Create tests/demo.test.ts with timeline validation tests
- [x] 13.7 Test: timeline is sorted by `at`
- [x] 13.8 Test: timeline starts with 'tone'
- [x] 13.9 Test: timeline ends with 'end'
- [x] 13.10 Test: contains every built-in preset exactly once
- [x] 13.11 Test: contains exactly two summons
- [x] 13.12 Test: total duration < 90s
- [x] 13.13 Add fast-check property: timeline is deterministic
- [x] 13.14 Add fast-check property: times are monotonically increasing
- [x] 13.15 Update README Features: add draggable windows, tone-mapping, Undo, playlist empty state, demo mode
- [x] 13.16 Update README Quick Start: mention `?demo` and port 3000
- [x] 13.17 Update README Testing: list all property tests (tonemap, drag, palettes, demo)
- [x] 13.18 Update README Kiro story: add Dec 1 episode (tone-map fix, hook schema, demo)
- [x] 13.19 Update README deliverables: mark public URL and repo ⏳ (private until submission)
- [x] 13.20 Create docs/devpost-kiro-writeup.md (paste-ready, ~500-700 words)
- [x] 13.21 Devpost: How we used Kiro section with Specs/Steering/Hooks/Property-test story/Headless workflow subsections
- [x] 13.22 Devpost: use facts (Milestone 1 Nov 21, test count after M1 and final, real bug stories, Dec 1 fixes, hook schema)
- [x] 13.23 Devpost: What we'd do next section
- [x] 13.24 Update .kiro/specs/visualizer/tasks.md with Milestone 4 list (ticked)
- [x] 13.25 Run `npm run build` and `npx vitest run` once at the end
