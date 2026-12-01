/**
 * Tone-mapping utilities for preventing bright colors from blowing out to white.
 * Preserves hue while keeping output in [0,1] range.
 */

/**
 * Apply hue-preserving tone-map by scaling RGB by 1/max(1, maxChannel).
 * This prevents clipping while maintaining color relationships.
 */
export function toneMapPreserveHue(r: number, g: number, b: number): [number, number, number] {
  // Handle NaN/Infinity
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return [0, 0, 0];
  }
  
  const maxChannel = Math.max(r, g, b);
  if (maxChannel <= 1.0) {
    return [r, g, b];
  }
  const scale = 1.0 / maxChannel;
  return [r * scale, g * scale, b * scale];
}

/**
 * GLSL mirror of toneMapPreserveHue. Appended to every preset (GLSL_MAIN) so the
 * hue-preserving scale happens BEFORE the RGBA8 framebuffer clamps channels to 1.0
 * (clamping per channel is what turned pale palettes into a white disc).
 */
export const TONEMAP_GLSL = `
vec3 reanimToneMap(vec3 color) {
  color = max(color, vec3(0.0));
  float maxChannel = max(color.r, max(color.g, color.b));
  if (maxChannel <= 1.0) return color;
  return color / maxChannel;
}
`;

/**
 * Check if a hex color is near-white (all channels close together and high).
 */
export function isNearWhite(hex: string, maxSpread = 0.15): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  
  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;
  
  const minChannel = Math.min(r, g, b);
  const maxChannel = Math.max(r, g, b);
  const spread = maxChannel - minChannel;
  
  return spread < maxSpread;
}
