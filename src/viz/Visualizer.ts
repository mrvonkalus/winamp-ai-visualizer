import type { AudioEngine } from '../audio/AudioEngine';
import type { Preset } from './types';
import { GLSL_HEADER, GLSL_MAIN } from './types';
import { TONEMAP_GLSL } from './tonemap';
import { builtInPresets } from './presets';
import { mapFFTLogScale, smoothFFT } from '../audio/fftMap';
import { isTypingTarget } from '../player/keys';

export class Visualizer {
  private canvas?: HTMLCanvasElement;
  private gl?: WebGL2RenderingContext;
  private engine?: AudioEngine;
  
  private program?: WebGLProgram;
  private copyProgram?: WebGLProgram; // Separate program for blitting FBO to screen
  private uniformLocations: Map<string, WebGLUniformLocation | null> = new Map();
  public currentPreset?: Preset;
  private presetIndex = 0;
  private autoSwitch = false;
  
  private fftTexture?: WebGLTexture;
  private prevFFT: Uint8Array | null = null;
  private framebuffers: WebGLFramebuffer[] = [];
  private fbTextures: WebGLTexture[] = [];
  private fbIndex = 0;
  
  private vertexBuffer?: WebGLBuffer;
  
  private startTime = Date.now();
  private animationFrame?: number;
  private lastBeat = false;
  
  private syntheticAudioEnabled = false;
  private toastElement?: HTMLElement;

  init(canvas: HTMLCanvasElement, engine: AudioEngine): void {
    this.canvas = canvas;
    this.engine = engine;
    
    const gl = canvas.getContext('webgl2');
    if (!gl) {
      throw new Error('WebGL2 not supported');
    }
    this.gl = gl;
    
    this.resize();
    window.addEventListener('resize', () => this.resize());
    
    // Create FFT texture (512x1 R8 format)
    this.fftTexture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.fftTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // Allocate R8 texture (WebGL2 supports gl.R8 + gl.RED)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 512, 1, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    
    // Create feedback buffers (ping-pong)
    this.createFeedbackBuffers();
    
    // Create quad
    const vertices = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    this.vertexBuffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    
    // Create copy program for blitting FBO to screen
    this.createCopyProgram();
    
    // Load first preset
    this.loadPreset(builtInPresets[0]);
    
    // Create toast element
    this.toastElement = document.createElement('div');
    this.toastElement.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(0, 0, 0, 0.8);
      color: #ff0000;
      padding: 20px 40px;
      font-size: 24px;
      font-family: monospace;
      border: 2px solid #ff0000;
      z-index: 1000;
      display: none;
    `;
    document.body.appendChild(this.toastElement);
    
    // Start render loop
    this.startRenderLoop();
    
    // Keyboard controls
    document.addEventListener('keydown', (e) => {
      if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      
      if (e.key === 'p' || e.key === 'P') {
        this.nextPreset();
      }
      if (e.key === 'a' || e.key === 'A') {
        this.setAutoSwitch(!this.autoSwitch);
      }
    });
    
    // Debug API if ?debug in URL
    if (typeof window !== 'undefined' && window.location.search.includes('debug')) {
      this.exposeDebugAPI();
    }
  }
  
  private createFeedbackBuffers(): void {
    const gl = this.gl!;
    
    for (let i = 0; i < 2; i++) {
      const fb = gl.createFramebuffer()!;
      const tex = gl.createTexture()!;
      
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.canvas!.width, this.canvas!.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      
      this.framebuffers.push(fb);
      this.fbTextures.push(tex);
    }
    
    // Clear both feedback buffers
    for (let i = 0; i < 2; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffers[i]);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  
  private createCopyProgram(): void {
    const gl = this.gl!;
    
    const vertSrc = `#version 300 es
      in vec2 position;
      out vec2 vUv;
      void main() {
        vUv = position * 0.5 + 0.5;
        gl_Position = vec4(position, 0.0, 1.0);
      }
    `;
    
    const fragSrc = `#version 300 es
      precision highp float;
      in vec2 vUv;
      out vec4 fragColor;
      uniform sampler2D uTex;
      
      ${TONEMAP_GLSL}

      void main() {
        vec3 color = texture(uTex, vUv).rgb;
        color = reanimToneMap(color);
        fragColor = vec4(color, 1.0);
      }
    `;
    
    const vertShader = this.compileShader(gl.VERTEX_SHADER, vertSrc);
    const fragShader = this.compileShader(gl.FRAGMENT_SHADER, fragSrc);
    
    if (!vertShader || !fragShader) {
      throw new Error('Failed to compile copy program shaders');
    }
    
    this.copyProgram = gl.createProgram()!;
    gl.attachShader(this.copyProgram, vertShader);
    gl.attachShader(this.copyProgram, fragShader);
    gl.linkProgram(this.copyProgram);
    
    if (!gl.getProgramParameter(this.copyProgram, gl.LINK_STATUS)) {
      throw new Error('Failed to link copy program: ' + gl.getProgramInfoLog(this.copyProgram));
    }
  }
  
  private exposeDebugAPI(): void {
    const api = {
      presetCount: builtInPresets.length,
      presetNames: builtInPresets.map(p => p.name),
      setPreset: (index: number) => {
        if (index >= 0 && index < builtInPresets.length) {
          this.presetIndex = index;
          this.loadPreset(builtInPresets[index]);
        }
      },
      nextPreset: () => this.nextPreset(),
      setSyntheticAudio: (enabled: boolean) => {
        this.syntheticAudioEnabled = enabled;
      },
      // App.wireDebugSummon replaces this with SummonerUI.requestSummon.
      // The fallback never alerts (that blocked headless browsers) and
      // always settles: it listens on the summoner element (the event does
      // not bubble) and times out rather than hanging if nothing fires.
      summon: (prompt: string): Promise<void> => {
        return new Promise((resolve) => {
          const root = document.querySelector('.summoner');
          const input = root?.querySelector('.summoner-input') as HTMLInputElement | null;
          const btn = root?.querySelector('.summoner-btn') as HTMLButtonElement | null;
          if (!root || !input || !btn) {
            console.error('Summoner UI not found');
            resolve();
            return;
          }

          const finish = () => {
            window.clearTimeout(timer);
            root.removeEventListener('summon', onSummon);
            resolve();
          };
          const onSummon = () => finish();
          const timer = window.setTimeout(finish, 8000);
          root.addEventListener('summon', onSummon, { once: true });

          input.value = prompt;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          btn.click();
        });
      }
    };
    
    (window as any).__reanimamp = api;
    console.log('Debug API exposed: window.__reanimamp', api);
  }

  private resize(): void {
    if (!this.canvas || !this.gl) return;
    
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    
    // Recreate feedback textures at new size and clear them
    for (let i = 0; i < this.fbTextures.length; i++) {
      const tex = this.fbTextures[i];
      this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
      this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.canvas.width, this.canvas.height, 0, this.gl.RGBA, this.gl.UNSIGNED_BYTE, null);
      
      // Clear the FBO
      this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.framebuffers[i]);
      this.gl.clearColor(0, 0, 0, 1);
      this.gl.clear(this.gl.COLOR_BUFFER_BIT);
    }
    
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
  }

  loadPreset(preset: Preset): boolean {
    if (!this.gl) return false;
    
    const vertexShader = this.compileShader(this.gl.VERTEX_SHADER, `#version 300 es
      in vec2 position;
      void main() {
        gl_Position = vec4(position, 0.0, 1.0);
      }
    `);
    
    if (!vertexShader) {
      this.showToast('👻 The spirits refused (vertex)');
      return false;
    }
    
    const fragmentSource = GLSL_HEADER + preset.glsl + GLSL_MAIN;
    const fragmentShader = this.compileShader(this.gl.FRAGMENT_SHADER, fragmentSource);
    
    if (!fragmentShader) {
      this.showToast('👻 The spirits refused');
      return false;
    }
    
    const program = this.gl.createProgram();
    if (!program) return false;
    
    this.gl.attachShader(program, vertexShader);
    this.gl.attachShader(program, fragmentShader);
    this.gl.linkProgram(program);
    
    if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
      console.error('Program link error:', this.gl.getProgramInfoLog(program));
      this.showToast('👻 The spirits refused (link)');
      return false;
    }
    
    // Success - replace current program and cache uniform locations
    if (this.program) {
      this.gl.deleteProgram(this.program);
    }
    
    this.program = program;
    this.currentPreset = preset;
    
    // Cache uniform locations
    this.uniformLocations.clear();
    this.gl.useProgram(this.program);
    const uniformNames = ['uTime', 'uRes', 'uFFT', 'uBass', 'uMid', 'uTreb', 'uBeat', 'uPrev'];
    for (const name of uniformNames) {
      this.uniformLocations.set(name, this.gl.getUniformLocation(this.program, name));
    }
    
    return true;
  }

  private compileShader(type: number, source: string): WebGLShader | null {
    if (!this.gl) return null;
    
    const shader = this.gl.createShader(type);
    if (!shader) return null;
    
    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);
    
    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', this.gl.getShaderInfoLog(shader));
      this.gl.deleteShader(shader);
      return null;
    }
    
    return shader;
  }

  /** Jump to a built-in preset by index (used by ?demo so captions match the screen). */
  setPreset(index: number): void {
    if (index < 0 || index >= builtInPresets.length) return;
    this.presetIndex = index;
    this.loadPreset(builtInPresets[index]);
  }

  nextPreset(): void {
    this.presetIndex = (this.presetIndex + 1) % builtInPresets.length;
    this.loadPreset(builtInPresets[this.presetIndex]);
  }

  setAutoSwitch(enabled: boolean): void {
    this.autoSwitch = enabled;
    console.log('Auto-switch:', enabled);
  }

  private showToast(message: string): void {
    if (!this.toastElement) return;
    
    this.toastElement.textContent = message;
    this.toastElement.style.display = 'block';
    
    setTimeout(() => {
      if (this.toastElement) {
        this.toastElement.style.display = 'none';
      }
    }, 3000);
  }

  private startRenderLoop(): void {
    const render = () => {
      this.render();
      this.animationFrame = requestAnimationFrame(render);
    };
    render();
  }

  render(): void {
    if (!this.gl || !this.program || !this.copyProgram || !this.engine) return;
    
    const gl = this.gl;
    
    // Get audio data (real or synthetic)
    const { fft, bands, beat } = this.getAudioData();
    
    // Map FFT to log scale with temporal smoothing
    const sampleRate = (this.engine as any).context?.sampleRate || 44100;
    const logFFT = mapFFTLogScale(fft, sampleRate, 512, 30, 16000);
    const smoothedFFT = smoothFFT(logFFT, this.prevFFT, 0.3);
    this.prevFFT = smoothedFFT;
    
    // Update FFT texture
    gl.bindTexture(gl.TEXTURE_2D, this.fftTexture!);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 512, 1, 0, gl.RED, gl.UNSIGNED_BYTE, smoothedFFT);
    
    // Auto-switch on beat
    if (this.autoSwitch && beat && !this.lastBeat) {
      this.nextPreset();
    }
    this.lastBeat = beat;
    
    // STEP 1: Render preset to FBO(current), sampling uPrev=FBO(other)
    const currentFB = this.framebuffers[this.fbIndex];
    const prevTex = this.fbTextures[1 - this.fbIndex];
    
    gl.bindFramebuffer(gl.FRAMEBUFFER, currentFB);
    gl.viewport(0, 0, this.canvas!.width, this.canvas!.height);
    
    gl.useProgram(this.program);
    
    // Bind vertex buffer
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer!);
    const position = gl.getAttribLocation(this.program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    
    // Set uniforms using cached locations
    const uTime = this.uniformLocations.get('uTime');
    const uRes = this.uniformLocations.get('uRes');
    const uFFT = this.uniformLocations.get('uFFT');
    const uBass = this.uniformLocations.get('uBass');
    const uMid = this.uniformLocations.get('uMid');
    const uTreb = this.uniformLocations.get('uTreb');
    const uBeat = this.uniformLocations.get('uBeat');
    const uPrev = this.uniformLocations.get('uPrev');
    
    if (uTime) gl.uniform1f(uTime, (Date.now() - this.startTime) / 1000);
    if (uRes) gl.uniform2f(uRes, this.canvas!.width, this.canvas!.height);
    if (uBass) gl.uniform1f(uBass, bands.bass);
    if (uMid) gl.uniform1f(uMid, bands.mid);
    if (uTreb) gl.uniform1f(uTreb, bands.treble);
    if (uBeat) gl.uniform1f(uBeat, beat ? 1.0 : 0.0);
    
    // Bind textures
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fftTexture!);
    if (uFFT) gl.uniform1i(uFFT, 0);
    
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, prevTex);
    if (uPrev) gl.uniform1i(uPrev, 1);
    
    // Draw preset to FBO
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    
    // STEP 2: Blit FBO(current) to screen using copy program
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas!.width, this.canvas!.height);
    
    gl.useProgram(this.copyProgram);
    
    const copyPosition = gl.getAttribLocation(this.copyProgram, 'position');
    gl.enableVertexAttribArray(copyPosition);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer!);
    gl.vertexAttribPointer(copyPosition, 2, gl.FLOAT, false, 0, 0);
    
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fbTextures[this.fbIndex]);
    const uTex = gl.getUniformLocation(this.copyProgram, 'uTex');
    if (uTex) gl.uniform1i(uTex, 0);
    
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    
    // STEP 3: Swap buffers
    this.fbIndex = 1 - this.fbIndex;
  }
  
  private getAudioData(): { fft: Float32Array; bands: { bass: number; mid: number; treble: number }; beat: boolean } {
    if (this.syntheticAudioEnabled) {
      // Generate deterministic synthetic audio for headless testing
      const t = (Date.now() - this.startTime) / 1000;
      const fft = new Float32Array(512);
      
      // Several moving peaks across the log range
      const peaks = [
        { hz: 60, amp: -30 + Math.sin(t * 2) * 10 },   // Bass pulse
        { hz: 200, amp: -40 + Math.sin(t * 1.5) * 8 },
        { hz: 800, amp: -45 + Math.sin(t * 3) * 6 },
        { hz: 2000, amp: -50 + Math.sin(t * 2.5) * 5 },
        { hz: 5000, amp: -55 + Math.sin(t * 4) * 4 },
        { hz: 10000, amp: -60 + Math.sin(t * 3.5) * 3 }
      ];
      
      const sampleRate = 44100;
      const nyquist = sampleRate / 2;
      const hzPerBin = nyquist / 512;
      
      // Fill with noise floor
      for (let i = 0; i < 512; i++) {
        fft[i] = -80 + Math.random() * 5;
      }
      
      // Add peaks
      for (const peak of peaks) {
        const bin = Math.floor(peak.hz / hzPerBin);
        const width = 5;
        for (let i = Math.max(0, bin - width); i < Math.min(512, bin + width); i++) {
          const dist = Math.abs(i - bin);
          const falloff = Math.max(0, 1 - dist / width);
          fft[i] = Math.max(fft[i], peak.amp * falloff);
        }
      }
      
      const bass = Math.max(0, Math.min(1, (peaks[0].amp + 50) / 50));
      const mid = Math.max(0, Math.min(1, (peaks[2].amp + 55) / 50));
      const treble = Math.max(0, Math.min(1, (peaks[4].amp + 65) / 50));
      const beat = Math.floor(t * 2) % 2 === 0 && (t * 2) % 1 < 0.1; // Periodic beat
      
      return { fft, bands: { bass, mid, treble }, beat };
    } else {
      // Real audio data
      return {
        fft: this.engine!.getFFT(),
        bands: this.engine!.getBands(),
        beat: this.engine!.getBeat()
      };
    }
  }

  destroy(): void {
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
    }
    if (this.gl && this.program) {
      this.gl.deleteProgram(this.program);
    }
    if (this.toastElement) {
      document.body.removeChild(this.toastElement);
    }
  }
}
