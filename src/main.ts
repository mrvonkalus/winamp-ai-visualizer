import { AudioEngine } from './audio/AudioEngine';
import { PlayerUI } from './player/PlayerUI';
import { Visualizer } from './viz/Visualizer';
import { SummonerUI } from './summoner/SummonerUI';
import type { SummonResult } from './summoner/schemas';
import { offlineSummon } from './summoner/offline';
import { isTypingTarget } from './player/keys';
import { runDemo } from './demo/demo';

class App {
  private engine!: AudioEngine;
  private player!: PlayerUI;
  private visualizer!: Visualizer;
  private summoner!: SummonerUI;
  private previousState?: { skin: any; preset: any };

  async init() {
    // Initialize audio engine
    this.engine = new AudioEngine();
    await this.engine.init();

    // Initialize UI components
    const uiContainer = document.getElementById('ui-container')!;
    const vizCanvas = document.getElementById('viz-canvas') as HTMLCanvasElement;

    this.player = new PlayerUI();
    this.player.init(uiContainer, this.engine);

    this.visualizer = new Visualizer();
    this.visualizer.init(vizCanvas, this.engine);

    this.summoner = new SummonerUI();
    this.summoner.init(uiContainer);

    // Wire summoner to API
    this.summoner.onSummon(async (prompt: string) => {
      // Try API first (will fallback to offline if no endpoint)
      try {
        const response = await fetch('/api/summon', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt })
        });

        if (!response.ok) {
          throw new Error('API request failed');
        }

        return await response.json();
      } catch (err) {
        console.warn('API failed, using offline generation:', err);
        return offlineSummon(prompt);
      }
    });

    // Handle summon results
    this.summoner.on('summon', (result: SummonResult) => {
      console.log('Applying summon result:', result);

      // Save current state for undo
      this.previousState = {
        skin: (this.player as any).currentSkin,
        preset: (this.visualizer as any).currentPreset
      };

      // Apply skin
      this.player.applySkin(result.skin);

      // Apply preset with compile check
      const success = this.visualizer.loadPreset(result.preset);
      if (!success) {
        console.error('Preset failed to compile, keeping previous');
      }
    });

    // Handle export
    this.summoner.on('export', () => {
      const currentSkin = (this.player as any).currentSkin;
      const currentPreset = (this.visualizer as any).currentPreset;

      const data: SummonResult = {
        skin: currentSkin,
        preset: currentPreset
      };

      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json'
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reanimamp-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    // Handle import
    this.summoner.on('import', (result: SummonResult) => {
      console.log('Importing:', result);
      this.player.applySkin(result.skin);
      this.visualizer.loadPreset(result.preset);
    });

    // Handle undo
    this.summoner.on('undo', () => {
      if (this.previousState) {
        console.log('Restoring previous state');
        this.player.applySkin(this.previousState.skin);
        this.visualizer.loadPreset(this.previousState.preset);
        this.previousState = undefined;
      }
    });

    // Replace the debug-hook stub/fallback with the real summoner (no alert, no hang).
    const debugApi = (window as unknown as { __reanimamp?: { summon?: (prompt: string) => Promise<void> } }).__reanimamp;
    if (debugApi) {
      debugApi.summon = async (prompt: string) => {
        await this.summoner.requestSummon(prompt);
      };
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      
      if (e.key === ' ') {
        e.preventDefault();
        if (this.engine.isPlaying) {
          this.engine.pause();
        } else {
          this.engine.play();
        }
      }
    });

    console.log('🎵 REANIMAMP initialized');
    console.log('Controls:');
    console.log('  - Space: Play/Pause');
    console.log('  - P: Next preset');
    console.log('  - A: Toggle auto-switch');
    console.log('  - Drag and drop audio files to play');

    // Check for demo mode
    this.initDemoMode();
  }

  private initDemoMode(): void {
    if (!window.location.search.includes('demo')) return;

    // Create overlay with play button
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.9);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 20000;
      cursor: pointer;
      font-family: monospace;
      font-size: 32px;
      color: #00ff00;
    `;
    overlay.textContent = '▶ Click to start demo';
    document.body.appendChild(overlay);

    overlay.addEventListener('click', () => {
      document.body.removeChild(overlay);

      runDemo({
        startTone: () => this.engine.loadTestTone(),
        setPreset: (index: number) => this.visualizer.setPreset(index),
        summon: async (prompt: string) => {
          await this.summoner.requestSummon(prompt);
        }
      });
    });
  }
}

// Start the app
const app = new App();
app.init().catch(err => {
  console.error('Failed to initialize app:', err);
});
