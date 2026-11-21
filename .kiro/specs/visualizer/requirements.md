# Requirements (EARS draft)
1. Playback. WHEN a user drops or picks an audio file THE SYSTEM SHALL load it
   into the playlist and play it with play/pause/stop/seek/volume controls.
2. Classic look. THE SYSTEM SHALL render a fixed-size main window, 10-band EQ
   and playlist in a 2000s-player layout, with a default "Edge" green skin.
3. Visualizer. WHILE audio plays THE SYSTEM SHALL render a full-window WebGL
   visualizer at >= 50 fps on a recent laptop, driven by FFT bands and beat
   detection.
4. Presets. THE SYSTEM SHALL ship at least 6 built-in presets and SHALL let the
   user cycle them with a key and auto-switch on detected drops.
5. Summon. WHEN a user enters a text prompt THE SYSTEM SHALL generate a new skin
   and a new preset within 30 s and apply both without stopping playback.
6. Safety. IF generated shader code fails to compile THE SYSTEM SHALL keep the
   previous preset and show a short "the spirits refused" message.
7. Share. THE SYSTEM SHALL let the user export a skin+preset as a small JSON
   file and load it back.
8. No account. THE SYSTEM SHALL work without sign-in; audio never leaves the
   browser.
