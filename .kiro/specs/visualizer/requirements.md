# Requirements (EARS)

## R1: Audio Playback
WHEN a user drops or picks an audio file, THE SYSTEM SHALL load it into the playlist and play it.
**Acceptance Criteria:**
1.1. File picker button accepts audio files (mp3, wav, ogg, m4a)
1.2. Drag-and-drop zone accepts audio files and highlights on dragover
1.3. Dropped/picked file appears in playlist with filename and duration
1.4. Audio begins playing immediately after load

## R2: Playback Controls
THE SYSTEM SHALL provide play, pause, stop, seek, and volume controls.
**Acceptance Criteria:**
2.1. Play/pause button toggles playback state
2.2. Stop button stops playback and resets position to 0:00
2.3. Seek slider allows clicking/dragging to any position
2.4. Volume slider ranges 0-100%, default 75%
2.5. Time display shows current position in MM:SS format

## R3: Audio Sources
THE SYSTEM SHALL support file input, microphone input, and a built-in test tone generator.
**Acceptance Criteria:**
3.1. Microphone input mode accessible via UI toggle
3.2. Test tone generator produces a rhythmic synth beat using Web Audio oscillators
3.3. No copyrighted audio files committed to repository
3.4. User can switch between file/mic/test-tone modes

## R4: Equalizer
THE SYSTEM SHALL provide a 10-band graphic equalizer with BiquadFilters.
**Acceptance Criteria:**
4.1. 10 frequency bands: 60Hz, 170Hz, 310Hz, 600Hz, 1kHz, 3kHz, 6kHz, 12kHz, 14kHz, 16kHz
4.2. Each band adjustable from -12dB to +12dB
4.3. EQ window displays 10 vertical sliders
4.4. EQ changes apply in real-time without interrupting playback

## R5: Audio Analysis
THE SYSTEM SHALL expose FFT, waveform, frequency bands (bass/mid/treble), and beat detection.
**Acceptance Criteria:**
5.1. AnalyserNode provides 512-bin FFT data at 60fps minimum
5.2. Bass (20-250Hz), mid (250Hz-4kHz), treble (4kHz+) energy computed per frame
5.3. Beat detection triggers on bass energy peaks exceeding threshold
5.4. Waveform data (time-domain) available for visualizer

## R6: Playlist
THE SYSTEM SHALL maintain a playlist with add/remove/reorder/select operations.
**Acceptance Criteria:**
6.1. Playlist window shows all loaded tracks with index, title, duration
6.2. User can remove tracks from playlist
6.3. Double-click a track to play it immediately
6.4. Current playing track visually highlighted

## R7: Classic Player UI
THE SYSTEM SHALL render a fixed-size main window in 2000s Winamp-classic style.
**Acceptance Criteria:**
7.1. Main window: 275x116px fixed size
7.2. Components: title bar, LED time display, scrolling song title, transport buttons, seek slider, volume slider
7.3. Mini spectrum visualizer (10-bar) in main window
7.4. All original artwork, no trademarked Winamp assets

## R8: EQ & Playlist Windows
THE SYSTEM SHALL provide separate EQ and playlist windows.
**Acceptance Criteria:**
8.1. EQ window: 10 vertical sliders, toggle button in main window
8.2. Playlist window: scrollable track list, toggle button in main window
8.3. Windows can be shown/hidden independently

## R9: Skinning System
THE SYSTEM SHALL support skins driven by JSON (colors, fonts, sprites).
**Acceptance Criteria:**
9.1. Skin JSON schema defines palette (colors), fontFamily, sprites (data URLs)
9.2. Default "Edge" green skin loads on startup
9.3. Skin changes apply immediately via CSS custom properties
9.4. All sprites are data URLs or generated, no external image dependencies

## R10: WebGL Visualizer
THE SYSTEM SHALL render a full-window WebGL2 visualizer at >=50fps.
**Acceptance Criteria:**
10.1. Full-window canvas overlay (click-through to player UI below)
10.2. Maintains 50fps minimum on recent laptop (2019+, integrated GPU)
10.3. Fragment shader receives uTime, uRes, uFFT texture, uBass, uMid, uTreb, uBeat uniforms
10.4. Feedback buffer (uPrev) for MilkDrop-style trails

## R11: Preset Runtime
THE SYSTEM SHALL execute presets defined as GLSL fragment shader bodies.
**Acceptance Criteria:**
11.1. Fixed GLSL header with all required uniforms
11.2. Preset format: { name: string, glsl: string, params: Record<string, [min, max, default]> }
11.3. Runtime wraps preset.glsl in header and compiles
11.4. Shader compilation errors caught and handled gracefully

## R12: Built-in Presets
THE SYSTEM SHALL ship at least 6 built-in presets.
**Acceptance Criteria:**
12.1. Minimum 6 distinct visual styles (e.g., waves, tunnel, plasma, particles, matrix, spiral)
12.2. Each preset responds to audio (FFT, beat, bass/mid/treble)
12.3. Presets demonstrate range of effects (colors, motion, complexity)

## R13: Preset Cycling
THE SYSTEM SHALL allow manual preset cycling and automatic switching on beat drops.
**Acceptance Criteria:**
13.1. Key press (e.g., 'P') cycles to next preset
13.2. Auto-switch mode toggles on/off
13.3. When auto-switch enabled, big beat detection triggers preset change
13.4. Smooth transition between presets (no flicker)

## R14: AI Summoner UI
THE SYSTEM SHALL provide a prompt input UI for generating skins and presets.
**Acceptance Criteria:**
14.1. Text input field for prompt (e.g., "green code rain, Edge cover")
14.2. Submit button triggers summon request
14.3. Loading indicator during generation
14.4. Generated skin+preset apply automatically on success

## R15: Summon Generation
WHEN a user submits a prompt, THE SYSTEM SHALL generate a skin and preset within 30 seconds.
**Acceptance Criteria:**
15.1. API endpoint receives prompt, returns { skin, preset } JSON
15.2. Generation completes within 30 seconds
15.3. Deterministic offline fallback generates valid output when no API key present
15.4. Offline fallback extracts colors/keywords from prompt text

## R16: Summon Safety
IF generated shader code fails to compile, THE SYSTEM SHALL keep the previous preset and show "the spirits refused".
**Acceptance Criteria:**
16.1. Client test-compiles GLSL in offscreen WebGL2 context before applying
16.2. Compilation failure preserves current preset
16.3. User sees "the spirits refused" message for 3 seconds
16.4. Skin still applies even if preset fails (independent validation)

## R17: Schema Validation
THE SYSTEM SHALL validate all generated skin and preset JSON against schemas.
**Acceptance Criteria:**
17.1. Skin schema validated on server and client
17.2. Preset schema validated on server and client
17.3. Invalid JSON rejected with error message
17.4. Property-based tests (fast-check) verify schema invariants

## R18: Export/Import
THE SYSTEM SHALL allow exporting and importing skin+preset as JSON files.
**Acceptance Criteria:**
18.1. Export button downloads current skin+preset as .json file
18.2. Import button/drag-drop loads .json file
18.3. Imported skin+preset validated before applying
18.4. Invalid import shows error message

## R19: Privacy
THE SYSTEM SHALL work without user accounts; audio never leaves the browser.
**Acceptance Criteria:**
19.1. No sign-in or authentication required
19.2. Audio processing entirely client-side (Web Audio API)
19.3. Only prompt text sent to server (when API key present)
19.4. All playback state local to browser

## R20: Property-Based Testing
THE SYSTEM SHALL include property-based tests for preset parameters and skin schema.
**Acceptance Criteria:**
20.1. fast-check tests verify all preset param ranges [min, max] are valid
20.2. fast-check tests verify generated skin JSON matches schema
20.3. Tests run via `npm test` and pass
20.4. Beat detection logic has unit tests

## R21: M2 Stage A - FFT Log-Scale Mapping
THE SYSTEM SHALL map linear FFT bins to log-spaced frequencies for better music visualization.
**Acceptance Criteria (M2A):**
21.1. Pure mapFFTLogScale function in src/audio/fftMap.ts (log-spaced, adaptive dB, handles NaN/Infinity)
21.2. FFT texture uses R8/RED format (WebGL2) not LUMINANCE
21.3. Property tests verify output length, 0..255 range, handles invalid input, monotone behavior

## R22: M2 Stage A - Feedback Fix
THE SYSTEM SHALL properly implement feedback trails for MilkDrop-style effects.
**Acceptance Criteria (M2A):**
22.1. Preset renders to FBO(current) sampling uPrev=FBO(other)
22.2. Separate copy program blits FBO(current) to screen
22.3. Buffers swap after each frame
22.4. Uniform locations cached on preset load
22.5. Resize recreates FBO textures and clears them

## R23: M2 Stage A - Improved Presets
THE SYSTEM SHALL ship 6 presets that are clearly visible and animated.
**Acceptance Criteria (M2A):**
23.1. ALL six presets (Waves, Tunnel, Plasma, Particles, Matrix, Spiral) rewritten
23.2. Each has idle motion baseline (visible even in silence)
23.3. Each reacts to audio (FFT, bass/mid/treble, beat)
23.4. None renders pure black or saturated white
23.5. No GLSL reserved words used as variable names
23.6. Spiral properly uses uPrev for trails

## R24: M2 Stage A - Debug API
THE SYSTEM SHALL expose debug controls when ?debug is in URL.
**Acceptance Criteria (M2A):**
24.1. window.__reanimamp exposed with presetCount, presetNames, setPreset, nextPreset
24.2. setSyntheticAudio(boolean) enables deterministic synthetic spectrum
24.3. Synthetic audio has moving peaks across log range, pulsing bass, periodic beat
24.4. summon(prompt) stub present for stage B wiring

## R25: M2 Stage A - LED Timer Fix
THE SYSTEM SHALL track elapsed time for all audio sources including tone/mic.
**Acceptance Criteria (M2A):**
25.1. AudioContext.currentTime delta minus paused time tracked for tone/mic
25.2. LED updates from requestAnimationFrame loop (not just 'timeupdate')
25.3. formatTime helper function (MM:SS, HH:MM:SS, --:-- for NaN/Infinity)
25.4. Seek slider disabled for infinite duration sources
25.5. Property tests verify formatTime never throws and matches expected format

## R26: M2 Stage A - Kiro Hooks
THE SYSTEM SHALL use valid Kiro hook format (v1 JSON).
**Acceptance Criteria (M2A):**
26.1. Old .kiro/hooks/*.hook files deleted
26.2. typecheck-and-test-on-save.json (PostFileSave, command)
26.3. schema-docs-sync.json (PostFileSave on schemas.ts, agent)
26.4. shader-safety-review.json (PostFileSave on presets.ts, agent)
26.5. spec-task-verify.json (PostTaskExec, npm run build)

## R27: M2 Stage A - Schema & Property Test Quality
THE SYSTEM SHALL have real property tests that call validators with positive and negative cases.
**Acceptance Criteria (M2A):**
27.1. Validators use Number.isFinite (denormals allowed)
27.2. Design.md documents denormal policy
27.3. Property tests call real validators with VALID generated inputs (positive tests)
27.4. Property tests call validators with MUTATED/INVALID inputs (negative tests: min>=max, NaN, default outside range, wrong tuple length, non-number entries, blank names, short glsl, dangerous keys via defineProperty, non-string spectrum entries)
27.5. JSON round-trip and determinism properties for offlineSummon
27.6. No tautological tests (generators that only produce valid output then check their own invariants)
