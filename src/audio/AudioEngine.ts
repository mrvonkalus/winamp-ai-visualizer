import { BeatDetector } from './BeatDetector';
import type { Track, AudioBands, AudioEvent, AudioEventHandler } from './types';

export class AudioEngine {
  private context?: AudioContext;
  private analyser?: AnalyserNode;
  private gainNode?: GainNode;
  private eqNodes: BiquadFilterNode[] = [];
  private source?: MediaElementAudioSourceNode | MediaStreamAudioSourceNode | OscillatorNode;
  private audioElement?: HTMLAudioElement;
  private beatDetector = new BeatDetector();
  
  private _isPlaying = false;
  private _currentTime = 0;
  private _duration = 0;
  private _playlist: Track[] = [];
  private _currentTrackIndex = -1;
  
  // Synthetic time tracking for tone/mic sources
  private syntheticStartTime = 0;
  private syntheticPausedTime = 0;
  private syntheticTotalPaused = 0;
  
  private fftData: Float32Array = new Float32Array(512);
  private waveformData: Float32Array = new Float32Array(512);
  private eventHandlers = new Map<AudioEvent, Set<AudioEventHandler>>();
  
  // EQ frequency bands (Hz)
  private readonly eqFrequencies = [60, 170, 310, 600, 1000, 3000, 6000, 12000, 14000, 16000];

  async init(): Promise<void> {
    this.context = new AudioContext();
    
    // Create analyser
    this.analyser = this.context.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.8;
    
    // Create gain node
    this.gainNode = this.context.createGain();
    this.gainNode.gain.value = 0.75;
    
    // Create EQ chain
    let prevNode: AudioNode = this.gainNode;
    for (let i = 0; i < 10; i++) {
      const eq = this.context.createBiquadFilter();
      eq.type = 'peaking';
      eq.frequency.value = this.eqFrequencies[i];
      eq.Q.value = 1.0;
      eq.gain.value = 0;
      
      prevNode.connect(eq);
      this.eqNodes.push(eq);
      prevNode = eq;
    }
    
    // Connect to analyser and output
    prevNode.connect(this.analyser);
    this.analyser.connect(this.context.destination);
  }

  destroy(): void {
    this.stop();
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.src = '';
    }
    this.context?.close();
  }

  async loadFile(file: File): Promise<void> {
    const track: Track = {
      id: `${Date.now()}-${Math.random()}`,
      name: file.name,
      duration: 0,
      file,
      source: 'file'
    };
    
    this._playlist.push(track);
    this.emit('trackchange');
    
    // If no track playing, play this one
    if (this._currentTrackIndex === -1) {
      await this.playTrack(this._playlist.length - 1);
    }
  }

  async loadMicrophone(): Promise<void> {
    if (!this.context) throw new Error('AudioEngine not initialized');
    
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.disconnectSource();
    
    this.source = this.context.createMediaStreamSource(stream);
    this.source.connect(this.gainNode!);
    
    const track: Track = {
      id: `mic-${Date.now()}`,
      name: 'Microphone',
      duration: Infinity,
      source: 'mic'
    };
    
    this._playlist = [track];
    this._currentTrackIndex = 0;
    this._duration = Infinity;
    this._isPlaying = true;
    
    // Start synthetic time tracking
    this.syntheticStartTime = this.context.currentTime;
    this.syntheticTotalPaused = 0;
    
    this.emit('play');
    this.emit('trackchange');
  }

  loadTestTone(): void {
    if (!this.context) throw new Error('AudioEngine not initialized');
    
    this.disconnectSource();
    
    // Create a rhythmic test tone
    const osc1 = this.context.createOscillator();
    const osc2 = this.context.createOscillator();
    const lfo = this.context.createOscillator();
    const lfoGain = this.context.createGain();
    const mixer = this.context.createGain();
    
    osc1.type = 'square';
    osc1.frequency.value = 220;
    
    osc2.type = 'sawtooth';
    osc2.frequency.value = 110;
    
    lfo.type = 'sine';
    lfo.frequency.value = 2; // 2 beats per second
    lfoGain.gain.value = 200;
    
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    
    osc1.connect(mixer);
    osc2.connect(mixer);
    mixer.gain.value = 0.3;
    mixer.connect(this.gainNode!);
    
    osc1.start();
    osc2.start();
    lfo.start();
    
    const track: Track = {
      id: `tone-${Date.now()}`,
      name: 'Test Tone',
      duration: Infinity,
      source: 'tone'
    };
    
    this._playlist = [track];
    this._currentTrackIndex = 0;
    this._duration = Infinity;
    this._isPlaying = true;
    
    // Start synthetic time tracking
    this.syntheticStartTime = this.context.currentTime;
    this.syntheticTotalPaused = 0;
    
    this.emit('play');
    this.emit('trackchange');
  }

  private disconnectSource(): void {
    if (this.source) {
      this.source.disconnect();
      if ('stop' in this.source) {
        this.source.stop();
      }
    }
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.src = '';
    }
  }

  play(): void {
    if (!this.context) return;
    
    if (this.context.state === 'suspended') {
      this.context.resume();
    }
    
    if (this.audioElement) {
      this.audioElement.play();
    } else if (this._currentTrackIndex >= 0) {
      const track = this._playlist[this._currentTrackIndex];
      if (track && (track.source === 'tone' || track.source === 'mic')) {
        // Resume synthetic time tracking
        if (this.syntheticPausedTime > 0) {
          this.syntheticTotalPaused += this.context.currentTime - this.syntheticPausedTime;
          this.syntheticPausedTime = 0;
        }
      }
    }
    
    this._isPlaying = true;
    this.emit('play');
  }

  pause(): void {
    if (this.audioElement) {
      this.audioElement.pause();
    } else if (this.context && this._currentTrackIndex >= 0) {
      const track = this._playlist[this._currentTrackIndex];
      if (track && (track.source === 'tone' || track.source === 'mic')) {
        // Pause synthetic time tracking
        this.syntheticPausedTime = this.context.currentTime;
      }
    }
    this._isPlaying = false;
    this.emit('pause');
  }

  stop(): void {
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.currentTime = 0;
    }
    
    // Reset synthetic time tracking
    this.syntheticStartTime = 0;
    this.syntheticTotalPaused = 0;
    this.syntheticPausedTime = 0;
    
    this._isPlaying = false;
    this._currentTime = 0;
    this.beatDetector.reset();
    this.emit('stop');
  }

  seek(position: number): void {
    if (this.audioElement) {
      this.audioElement.currentTime = position * this._duration;
    }
  }

  setVolume(volume: number): void {
    if (this.gainNode) {
      this.gainNode.gain.value = Math.max(0, Math.min(1, volume));
    }
  }

  setEQBand(index: number, gain: number): void {
    if (index >= 0 && index < this.eqNodes.length) {
      this.eqNodes[index].gain.value = Math.max(-12, Math.min(12, gain));
    }
  }

  getEQBand(index: number): number {
    if (index >= 0 && index < this.eqNodes.length) {
      return this.eqNodes[index].gain.value;
    }
    return 0;
  }

  get isPlaying(): boolean {
    return this._isPlaying;
  }

  get currentTime(): number {
    if (this.audioElement) {
      return this.audioElement.currentTime;
    } else if (this.context && this._currentTrackIndex >= 0) {
      const track = this._playlist[this._currentTrackIndex];
      if (track && (track.source === 'tone' || track.source === 'mic')) {
        // Calculate synthetic elapsed time
        if (this._isPlaying) {
          return this.context.currentTime - this.syntheticStartTime - this.syntheticTotalPaused;
        } else {
          // Paused: return time at pause
          if (this.syntheticPausedTime > 0) {
            return this.syntheticPausedTime - this.syntheticStartTime - this.syntheticTotalPaused;
          }
          return 0;
        }
      }
    }
    return this._currentTime;
  }

  get duration(): number {
    return this._duration;
  }

  get playlist(): Track[] {
    return this._playlist;
  }

  get currentTrackIndex(): number {
    return this._currentTrackIndex;
  }

  addTrack(track: Track): void {
    this._playlist.push(track);
    this.emit('trackchange');
  }

  removeTrack(index: number): void {
    if (index >= 0 && index < this._playlist.length) {
      this._playlist.splice(index, 1);
      if (index === this._currentTrackIndex) {
        this.stop();
        this._currentTrackIndex = -1;
      } else if (index < this._currentTrackIndex) {
        this._currentTrackIndex--;
      }
      this.emit('trackchange');
    }
  }

  async playTrack(index: number): Promise<void> {
    if (index < 0 || index >= this._playlist.length) return;
    if (!this.context) return;
    
    const track = this._playlist[index];
    
    if (track.source === 'mic') {
      await this.loadMicrophone();
      return;
    }
    
    if (track.source === 'tone') {
      this.loadTestTone();
      return;
    }
    
    if (!track.file) return;
    
    this.disconnectSource();
    
    // Create audio element
    const audio = new Audio();
    audio.src = URL.createObjectURL(track.file);
    
    audio.addEventListener('loadedmetadata', () => {
      track.duration = audio.duration;
      this._duration = audio.duration;
      this.emit('trackchange');
    });
    
    audio.addEventListener('timeupdate', () => {
      this._currentTime = audio.currentTime;
      this.emit('timeupdate');
    });
    
    audio.addEventListener('ended', () => {
      this.emit('ended');
      // Auto-play next track
      if (this._currentTrackIndex < this._playlist.length - 1) {
        this.playTrack(this._currentTrackIndex + 1);
      } else {
        this.stop();
      }
    });
    
    this.audioElement = audio;
    this._currentTrackIndex = index;
    
    // Create source and connect
    this.source = this.context.createMediaElementSource(audio);
    this.source.connect(this.gainNode!);
    
    audio.play();
    this._isPlaying = true;
    this.emit('play');
    this.emit('trackchange');
  }

  getFFT(): Float32Array {
    if (this.analyser) {
      // Type-cast to satisfy TypeScript, as Web Audio API uses ArrayBuffer
      const data = this.fftData as any;
      this.analyser.getFloatFrequencyData(data);
    }
    return this.fftData;
  }

  getWaveform(): Float32Array {
    if (this.analyser) {
      // Type-cast to satisfy TypeScript, as Web Audio API uses ArrayBuffer
      const data = this.waveformData as any;
      this.analyser.getFloatTimeDomainData(data);
    }
    return this.waveformData;
  }

  getBands(): AudioBands {
    const fft = this.getFFT();
    
    // Bass: 20-250Hz (bins 0-12 at 44.1kHz)
    const bassEnd = Math.floor(250 / (this.context!.sampleRate / this.analyser!.fftSize));
    let bass = 0;
    for (let i = 0; i < bassEnd; i++) {
      bass += Math.max(0, (fft[i] + 100) / 100);
    }
    bass /= bassEnd;
    
    // Mid: 250Hz-4kHz (bins 12-192)
    const midStart = bassEnd;
    const midEnd = Math.floor(4000 / (this.context!.sampleRate / this.analyser!.fftSize));
    let mid = 0;
    for (let i = midStart; i < midEnd; i++) {
      mid += Math.max(0, (fft[i] + 100) / 100);
    }
    mid /= (midEnd - midStart);
    
    // Treble: 4kHz+ (bins 192+)
    const trebStart = midEnd;
    let treble = 0;
    const trebCount = Math.min(256, fft.length) - trebStart;
    for (let i = trebStart; i < trebStart + trebCount; i++) {
      treble += Math.max(0, (fft[i] + 100) / 100);
    }
    treble /= trebCount;
    
    return {
      bass: Math.max(0, Math.min(1, bass)),
      mid: Math.max(0, Math.min(1, mid)),
      treble: Math.max(0, Math.min(1, treble))
    };
  }

  getBeat(): boolean {
    const bands = this.getBands();
    return this.beatDetector.detect(bands.bass, Date.now());
  }

  on(event: AudioEvent, handler: AudioEventHandler): void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    this.eventHandlers.get(event)!.add(handler);
  }

  off(event: AudioEvent, handler: AudioEventHandler): void {
    this.eventHandlers.get(event)?.delete(handler);
  }

  private emit(event: AudioEvent): void {
    this.eventHandlers.get(event)?.forEach(handler => handler());
  }
}
