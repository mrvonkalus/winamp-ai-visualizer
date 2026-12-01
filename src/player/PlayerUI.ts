import type { AudioEngine } from '../audio/AudioEngine';
import type { Skin } from './types';
import { defaultSkin } from './types';
import { formatTime } from './formatTime';
import { makeDraggable } from './drag';
import './player.css';

export class PlayerUI {
  private container?: HTMLElement;
  private engine?: AudioEngine;
  private mainWindow?: HTMLElement;
  private eqWindow?: HTMLElement;
  private playlistWindow?: HTMLElement;
  public currentSkin: Skin = defaultSkin;
  
  private animationFrame?: number;
  private miniSpectrum: HTMLElement[] = [];
  private dragCleanups: Array<() => void> = [];

  init(container: HTMLElement, engine: AudioEngine): void {
    this.container = container;
    this.engine = engine;
    
    this.createMainWindow();
    this.createEQWindow();
    this.createPlaylistWindow();
    
    this.applySkin(defaultSkin);
    this.bindEvents();
    this.setupDragging();
    this.updatePlaylist(); // show the empty state on first paint
    this.startUpdateLoop();
  }

  private createMainWindow(): void {
    const main = document.createElement('div');
    main.className = 'player-main';
    main.innerHTML = `
      <div class="title-bar">
        <span class="title-text">REANIMAMP</span>
        <div class="window-controls">
          <button class="btn-eq" title="EQ">EQ</button>
          <button class="btn-playlist" title="PL">PL</button>
        </div>
      </div>
      <div class="main-content">
        <div class="display-area">
          <div class="time-display">00:00</div>
          <div class="song-title">
            <div class="song-title-scroll">No track loaded</div>
          </div>
        </div>
        <div class="mini-spectrum">
          ${Array(10).fill('<div class="spectrum-bar"></div>').join('')}
        </div>
        <div class="controls">
          <button class="btn-transport btn-prev" title="Previous">⏮</button>
          <button class="btn-transport btn-play" title="Play">▶</button>
          <button class="btn-transport btn-pause" title="Pause">⏸</button>
          <button class="btn-transport btn-stop" title="Stop">⏹</button>
          <button class="btn-transport btn-next" title="Next">⏭</button>
        </div>
        <div class="sliders">
          <div class="slider-group">
            <label>Seek</label>
            <input type="range" class="seek-slider" min="0" max="1000" value="0">
          </div>
          <div class="slider-group">
            <label>Volume</label>
            <input type="range" class="volume-slider" min="0" max="100" value="75">
          </div>
        </div>
        <div class="file-area">
          <button class="btn-file">Load File</button>
          <button class="btn-mic">Microphone</button>
          <button class="btn-tone">Test Tone</button>
          <input type="file" class="file-input" accept="audio/*" multiple style="display:none">
        </div>
      </div>
    `;
    
    this.container!.appendChild(main);
    this.mainWindow = main;
    
    // Get mini spectrum bars
    this.miniSpectrum = Array.from(main.querySelectorAll('.spectrum-bar'));
  }

  private createEQWindow(): void {
    const eq = document.createElement('div');
    eq.className = 'player-eq';
    
    const frequencies = ['60', '170', '310', '600', '1k', '3k', '6k', '12k', '14k', '16k'];
    const sliders = frequencies.map((freq, i) => `
      <div class="eq-band">
        <input type="range" class="eq-slider" data-band="${i}" min="-12" max="12" value="0" orient="vertical">
        <label>${freq}</label>
      </div>
    `).join('');
    
    eq.innerHTML = `
      <div class="eq-header">
        <span>Equalizer</span>
        <button class="btn-close">×</button>
      </div>
      <div class="eq-sliders">${sliders}</div>
    `;
    
    this.container!.appendChild(eq);
    this.eqWindow = eq;
  }

  private createPlaylistWindow(): void {
    const pl = document.createElement('div');
    pl.className = 'player-playlist';
    
    pl.innerHTML = `
      <div class="playlist-header">
        <span>Playlist</span>
        <button class="btn-close">×</button>
      </div>
      <div class="playlist-content">
        <div class="playlist-items"></div>
      </div>
    `;
    
    this.container!.appendChild(pl);
    this.playlistWindow = pl;
  }

  private bindEvents(): void {
    if (!this.mainWindow || !this.engine) return;
    
    // Transport controls
    this.mainWindow.querySelector('.btn-play')?.addEventListener('click', () => {
      this.engine!.play();
    });
    
    this.mainWindow.querySelector('.btn-pause')?.addEventListener('click', () => {
      this.engine!.pause();
    });
    
    this.mainWindow.querySelector('.btn-stop')?.addEventListener('click', () => {
      this.engine!.stop();
    });
    
    this.mainWindow.querySelector('.btn-prev')?.addEventListener('click', () => {
      const idx = this.engine!.currentTrackIndex;
      if (idx > 0) {
        this.engine!.playTrack(idx - 1);
      }
    });
    
    this.mainWindow.querySelector('.btn-next')?.addEventListener('click', () => {
      const idx = this.engine!.currentTrackIndex;
      if (idx < this.engine!.playlist.length - 1) {
        this.engine!.playTrack(idx + 1);
      }
    });
    
    // Seek slider
    const seekSlider = this.mainWindow.querySelector('.seek-slider') as HTMLInputElement;
    seekSlider?.addEventListener('input', (e) => {
      const value = parseInt((e.target as HTMLInputElement).value);
      this.engine!.seek(value / 1000);
    });
    
    // Volume slider
    const volumeSlider = this.mainWindow.querySelector('.volume-slider') as HTMLInputElement;
    volumeSlider?.addEventListener('input', (e) => {
      const value = parseInt((e.target as HTMLInputElement).value);
      this.engine!.setVolume(value / 100);
    });
    
    // File input
    const fileBtn = this.mainWindow.querySelector('.btn-file');
    const fileInput = this.mainWindow.querySelector('.file-input') as HTMLInputElement;
    
    fileBtn?.addEventListener('click', () => {
      fileInput.click();
    });
    
    fileInput?.addEventListener('change', (e) => {
      const files = (e.target as HTMLInputElement).files;
      if (files) {
        Array.from(files).forEach(file => {
          this.engine!.loadFile(file);
        });
      }
    });
    
    // Microphone
    this.mainWindow.querySelector('.btn-mic')?.addEventListener('click', () => {
      this.engine!.loadMicrophone().catch(err => {
        alert('Microphone access denied: ' + err.message);
      });
    });
    
    // Test tone
    this.mainWindow.querySelector('.btn-tone')?.addEventListener('click', () => {
      this.engine!.loadTestTone();
    });
    
    // Window toggles
    this.mainWindow.querySelector('.btn-eq')?.addEventListener('click', () => {
      this.toggleEQ();
    });
    
    this.mainWindow.querySelector('.btn-playlist')?.addEventListener('click', () => {
      this.togglePlaylist();
    });
    
    // EQ sliders
    if (this.eqWindow) {
      this.eqWindow.querySelectorAll('.eq-slider').forEach(slider => {
        slider.addEventListener('input', (e) => {
          const band = parseInt((e.target as HTMLElement).dataset.band!);
          const value = parseFloat((e.target as HTMLInputElement).value);
          this.engine!.setEQBand(band, value);
        });
      });
      
      this.eqWindow.querySelector('.btn-close')?.addEventListener('click', () => {
        this.toggleEQ();
      });
    }
    
    // Playlist close
    this.playlistWindow?.querySelector('.btn-close')?.addEventListener('click', () => {
      this.togglePlaylist();
    });
    
    // Engine events
    this.engine.on('trackchange', () => {
      this.updatePlaylist();
    });
    
    this.engine.on('timeupdate', () => {
      this.updateTimeDisplay();
    });
    
    // Drag and drop
    document.addEventListener('dragover', (e) => {
      e.preventDefault();
    });
    
    document.addEventListener('drop', (e) => {
      e.preventDefault();
      const files = Array.from(e.dataTransfer?.files || []);
      files.forEach(file => {
        if (file.type.startsWith('audio/')) {
          this.engine!.loadFile(file);
        }
      });
    });
  }

  private isHidden(el: HTMLElement): boolean {
    return el.style.display === 'none' || getComputedStyle(el).display === 'none';
  }

  private setupDragging(): void {
    // Main window
    const titleBar = this.mainWindow?.querySelector('.title-bar') as HTMLElement;
    if (titleBar && this.mainWindow) {
      this.dragCleanups.push(makeDraggable(this.mainWindow, titleBar));
    }

    // EQ window
    const eqHeader = this.eqWindow?.querySelector('.eq-header') as HTMLElement;
    if (eqHeader && this.eqWindow) {
      this.dragCleanups.push(makeDraggable(this.eqWindow, eqHeader));
    }

    // Playlist window
    const plHeader = this.playlistWindow?.querySelector('.playlist-header') as HTMLElement;
    if (plHeader && this.playlistWindow) {
      this.dragCleanups.push(makeDraggable(this.playlistWindow, plHeader));
    }
  }

  private toggleEQ(): void {
    if (this.eqWindow) {
      this.eqWindow.style.display = this.isHidden(this.eqWindow) ? 'block' : 'none';
    }
  }

  private togglePlaylist(): void {
    if (this.playlistWindow) {
      this.playlistWindow.style.display = this.isHidden(this.playlistWindow) ? 'flex' : 'none';
    }
  }

  private updateTimeDisplay(): void {
    if (!this.engine) return;
    
    const time = this.engine.currentTime;
    const duration = this.engine.duration;
    
    const display = this.mainWindow!.querySelector('.time-display');
    if (display) {
      display.textContent = formatTime(time);
    }
    
    // Update seek slider (disabled for tone/mic, enabled for files)
    const seekSlider = this.mainWindow!.querySelector('.seek-slider') as HTMLInputElement;
    if (seekSlider) {
      if (isFinite(duration) && duration > 0) {
        seekSlider.disabled = false;
        seekSlider.value = String(Math.floor((time / duration) * 1000));
      } else {
        // Disable seek for infinite duration sources
        seekSlider.disabled = true;
        seekSlider.value = '0';
      }
    }
  }

  private updatePlaylist(): void {
    const container = this.playlistWindow!.querySelector('.playlist-items');
    if (!container) return;
    
    const playlist = this.engine!.playlist;
    const currentIdx = this.engine!.currentTrackIndex;
    
    if (playlist.length === 0) {
      container.innerHTML = '<div class="playlist-empty">No tracks — drop a file or Test Tone</div>';
      return;
    }
    
    container.innerHTML = playlist.map((track, i) => {
      const duration = track.duration === Infinity ? '∞' : formatTime(track.duration);
      const active = i === currentIdx ? 'active' : '';
      return `
        <div class="playlist-item ${active}" data-index="${i}">
          <span class="track-num">${i + 1}.</span>
          <span class="track-name">${track.name}</span>
          <span class="track-duration">${duration}</span>
          <button class="btn-remove" data-index="${i}">×</button>
        </div>
      `;
    }).join('');
    
    // Bind playlist item clicks
    container.querySelectorAll('.playlist-item').forEach(item => {
      item.addEventListener('dblclick', (e) => {
        const idx = parseInt((e.currentTarget as HTMLElement).dataset.index!);
        this.engine!.playTrack(idx);
      });
    });
    
    container.querySelectorAll('.btn-remove').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = parseInt((e.currentTarget as HTMLElement).dataset.index!);
        this.engine!.removeTrack(idx);
      });
    });
    
    // Update song title
    if (currentIdx >= 0 && currentIdx < playlist.length) {
      const title = this.mainWindow!.querySelector('.song-title-scroll');
      if (title) {
        title.textContent = playlist[currentIdx].name;
      }
    }
  }

  private startUpdateLoop(): void {
    const update = () => {
      this.updateMiniSpectrum();
      this.updateTimeDisplay(); // Update time every frame (not just on 'timeupdate' event)
      this.animationFrame = requestAnimationFrame(update);
    };
    update();
  }

  private updateMiniSpectrum(): void {
    if (!this.engine) return;
    
    const fft = this.engine.getFFT();
    const step = Math.floor(fft.length / 10);
    
    this.miniSpectrum.forEach((bar, i) => {
      let sum = 0;
      for (let j = 0; j < step; j++) {
        sum += Math.max(0, (fft[i * step + j] + 100) / 100);
      }
      const height = (sum / step) * 100;
      bar.style.height = `${Math.min(100, height)}%`;
    });
  }

  applySkin(skin: Skin): void {
    this.currentSkin = skin;
    
    const root = document.documentElement;
    root.style.setProperty('--skin-primary', skin.palette.primary);
    root.style.setProperty('--skin-secondary', skin.palette.secondary);
    root.style.setProperty('--skin-background', skin.palette.background);
    root.style.setProperty('--skin-text', skin.palette.text);
    root.style.setProperty('--skin-text-alt', skin.palette.textAlt);
    root.style.setProperty('--skin-highlight', skin.palette.highlight);
    root.style.setProperty('--skin-font', skin.fontFamily);
    
    // Spectrum gradient
    const spectrum = skin.palette.spectrum.join(', ');
    root.style.setProperty('--skin-spectrum', spectrum);
  }

  show(): void {
    this.mainWindow!.style.display = 'block';
  }

  hide(): void {
    this.mainWindow!.style.display = 'none';
  }

  destroy(): void {
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
    }
    this.dragCleanups.forEach(cleanup => cleanup());
  }
}
