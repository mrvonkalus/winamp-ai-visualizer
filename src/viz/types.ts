export interface Preset {
  name: string;
  glsl: string;
  params?: Record<string, [number, number, number]>; // [min, max, default]
}

export const GLSL_HEADER = `#version 300 es
precision highp float;

uniform float uTime;
uniform vec2 uRes;
uniform sampler2D uFFT;
uniform float uBass;
uniform float uMid;
uniform float uTreb;
uniform float uBeat;
uniform sampler2D uPrev;

out vec4 fragColor;

`;

export const GLSL_MAIN = `
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  fragColor = fragment(uv);
}
`;
