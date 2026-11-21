import type { Skin } from '../player/types';
import type { Preset } from '../viz/types';

export interface SummonResult {
  skin: Skin;
  preset: Preset;
}

function isNonEmptyTrimmed(s: string, maxLen = Infinity): boolean {
  const trimmed = s.trim();
  return trimmed.length > 0 && trimmed.length <= maxLen;
}

function isDangerousKey(key: string): boolean {
  const dangerous = ['__proto__', 'constructor', 'prototype'];
  return dangerous.includes(key.trim().toLowerCase());
}

function isFiniteNumber(n: number): boolean {
  // Number.isFinite checks for finite numbers (not NaN, not Infinity)
  // Denormals (subnormal numbers) are allowed as they are still finite
  return Number.isFinite(n);
}

export function validateSkin(obj: unknown): obj is Skin {
  if (typeof obj !== 'object' || obj === null) return false;
  const s = obj as any;
  
  return (
    typeof s.name === 'string' &&
    isNonEmptyTrimmed(s.name, 100) &&
    typeof s.palette === 'object' &&
    s.palette !== null &&
    typeof s.palette.primary === 'string' &&
    isNonEmptyTrimmed(s.palette.primary) &&
    typeof s.palette.secondary === 'string' &&
    isNonEmptyTrimmed(s.palette.secondary) &&
    typeof s.palette.background === 'string' &&
    isNonEmptyTrimmed(s.palette.background) &&
    typeof s.palette.text === 'string' &&
    isNonEmptyTrimmed(s.palette.text) &&
    typeof s.palette.textAlt === 'string' &&
    isNonEmptyTrimmed(s.palette.textAlt) &&
    typeof s.palette.highlight === 'string' &&
    isNonEmptyTrimmed(s.palette.highlight) &&
    Array.isArray(s.palette.spectrum) &&
    s.palette.spectrum.length >= 1 &&
    s.palette.spectrum.length <= 10 &&
    s.palette.spectrum.every((c: any) => typeof c === 'string' && isNonEmptyTrimmed(c)) &&
    typeof s.fontFamily === 'string' &&
    isNonEmptyTrimmed(s.fontFamily)
  );
}

export function validatePreset(obj: unknown): obj is Preset {
  if (typeof obj !== 'object' || obj === null) return false;
  const p = obj as any;
  
  if (typeof p.name !== 'string' || !isNonEmptyTrimmed(p.name, 100)) {
    return false;
  }
  
  if (typeof p.glsl !== 'string' || !isNonEmptyTrimmed(p.glsl, 50000) || p.glsl.trim().length < 10) {
    return false;
  }
  
  if (p.params !== undefined) {
    if (typeof p.params !== 'object' || p.params === null) return false;
    
    // Check for dangerous keys that don't show up in Object.keys
    if (p.params.hasOwnProperty('__proto__') || 
        p.params.hasOwnProperty('constructor') || 
        p.params.hasOwnProperty('prototype')) {
      return false;
    }
    
    // Check all enumerable keys
    for (const key of Object.keys(p.params)) {
      if (typeof key !== 'string' || !isNonEmptyTrimmed(key, 50) || isDangerousKey(key)) {
        return false;
      }
      
      const value = p.params[key];
      if (!Array.isArray(value) || value.length !== 3) return false;
      if (!value.every(v => typeof v === 'number')) return false;
      
      const [min, max, def] = value;
      if (!isFiniteNumber(min) || !isFiniteNumber(max) || !isFiniteNumber(def)) {
        return false;
      }
      if (min >= max || def < min || def > max) {
        return false;
      }
    }
  }
  
  return true;
}

export function validateSummonResult(obj: unknown): obj is SummonResult {
  if (typeof obj !== 'object' || obj === null) return false;
  const r = obj as any;
  return validateSkin(r.skin) && validatePreset(r.preset);
}
