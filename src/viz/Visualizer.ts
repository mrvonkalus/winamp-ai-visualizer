import type { AudioEngine } from '../audio/AudioEngine';
import type { Preset } from './types';
import { GLSL_HEADER, GLSL_MAIN } from './types';
import { builtInPresets } from './presets';

export class Visualizer {
  private canvas?: HTMLCanvasElement;
  private gl?: WebGL2RenderingContext;
  private engine?: AudioEngine;
  
  private program?: WebGLProgram;
  public currentPreset?: Preset;
  private presetIndex = 0;
  private autoSwitch = false;
  
  private fftTexture?: WebGLTexture;
  private framebuffers: WebGLFramebuffer[] = [];
  private fbTextures: WebGLTexture[] = [];
  private fbIndex = 0;
  
  private startTime = Date.now();
  private animationFrame?: number;
  private lastBeat = false;
  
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
    
    // Create FFT texture
    this.fftTexture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.fftTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    
    // Create feedback buffers (ping-pong)
    for (let i = 0; i < 2; i++) {
      const fb = gl.createFramebuffer()!;
      const tex = gl.createTexture()!;
      
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      
      this.framebuffers.push(fb);
      this.fbTextures.push(tex);
    }
    
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    
    // Create quad
    const vertices = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    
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
      if (e.key === 'p' || e.key === 'P') {
        this.nextPreset();
      }
      if (e.key === 'a' || e.key === 'A') {
        this.setAutoSwitch(!this.autoSwitch);
      }
    });
  }

  private resize(): void {
    if (!this.canvas || !this.gl) return;
    
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    
    // Resize feedback textures
    for (const tex of this.fbTextures) {
      this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
      this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.canvas.width, this.canvas.height, 0, this.gl.RGBA, this.gl.UNSIGNED_BYTE, null);
    }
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
    
    // Success - replace current program
    if (this.program) {
      this.gl.deleteProgram(this.program);
    }
    
    this.program = program;
    this.currentPreset = preset;
    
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
    if (!this.gl || !this.program || !this.engine) return;
    
    const gl = this.gl;
    
    // Update FFT texture
    const fft = this.engine.getFFT();
    const fftNormalized = new Uint8Array(512);
    for (let i = 0; i < 512; i++) {
      fftNormalized[i] = Math.floor(Math.max(0, Math.min(255, (fft[i] + 100) * 2.55)));
    }
    
    gl.bindTexture(gl.TEXTURE_2D, this.fftTexture as WebGLTexture | null);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 512, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, fftNormalized);
    
    // Get audio bands
    const bands = this.engine.getBands();
    const beat = this.engine.getBeat();
    
    // Auto-switch on beat
    if (this.autoSwitch && beat && !this.lastBeat) {
      this.nextPreset();
    }
    this.lastBeat = beat;
    
    // Render to feedback buffer
    const currentFB = this.framebuffers[this.fbIndex];
    const prevTex = this.fbTextures[1 - this.fbIndex];
    
    gl.bindFramebuffer(gl.FRAMEBUFFER, currentFB);
    gl.viewport(0, 0, this.canvas!.width, this.canvas!.height);
    
    gl.useProgram(this.program);
    
    // Set uniforms
    const uTime = gl.getUniformLocation(this.program, 'uTime');
    const uRes = gl.getUniformLocation(this.program, 'uRes');
    const uFFT = gl.getUniformLocation(this.program, 'uFFT');
    const uBass = gl.getUniformLocation(this.program, 'uBass');
    const uMid = gl.getUniformLocation(this.program, 'uMid');
    const uTreb = gl.getUniformLocation(this.program, 'uTreb');
    const uBeat = gl.getUniformLocation(this.program, 'uBeat');
    const uPrev = gl.getUniformLocation(this.program, 'uPrev');
    
    gl.uniform1f(uTime, (Date.now() - this.startTime) / 1000);
    gl.uniform2f(uRes, this.canvas!.width, this.canvas!.height);
    gl.uniform1f(uBass, bands.bass);
    gl.uniform1f(uMid, bands.mid);
    gl.uniform1f(uTreb, bands.treble);
    gl.uniform1f(uBeat, beat ? 1.0 : 0.0);
    
    // Bind textures
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fftTexture!);
    gl.uniform1i(uFFT, 0);
    
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, prevTex as WebGLTexture | null);
    gl.uniform1i(uPrev, 1);
    
    // Draw
    const position = gl.getAttribLocation(this.program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    
    // Render to screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas!.width, this.canvas!.height);
    
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fbTextures[this.fbIndex] as WebGLTexture | null);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    
    // Swap buffers
    this.fbIndex = 1 - this.fbIndex;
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
