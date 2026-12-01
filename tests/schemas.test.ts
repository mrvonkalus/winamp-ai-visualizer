import { describe, it, expect } from 'vitest';
import { validateSkin, validatePreset, validateSummonResult } from '../src/summoner/schemas';
import { defaultSkin } from '../src/player/types';
import { isNearWhite } from '../src/viz/tonemap';

describe('Schema Validation', () => {
  describe('validateSkin', () => {
    it('should accept valid skin', () => {
      expect(validateSkin(defaultSkin)).toBe(true);
    });

    it('should reject null', () => {
      expect(validateSkin(null)).toBe(false);
    });

    it('should reject missing name', () => {
      const invalid = { ...defaultSkin, name: undefined };
      expect(validateSkin(invalid)).toBe(false);
    });

    it('should reject missing palette', () => {
      const invalid = { ...defaultSkin, palette: undefined };
      expect(validateSkin(invalid)).toBe(false);
    });

    it('should reject invalid spectrum', () => {
      const invalid = {
        ...defaultSkin,
        palette: { ...defaultSkin.palette, spectrum: ['#fff', 123] }
      };
      expect(validateSkin(invalid)).toBe(false);
    });

    it('should reject whitespace-only name', () => {
      const invalid = {
        ...defaultSkin,
        name: '   '
      };
      expect(validateSkin(invalid)).toBe(false);
    });

    it('should reject empty spectrum', () => {
      const invalid = {
        ...defaultSkin,
        palette: { ...defaultSkin.palette, spectrum: [] }
      };
      expect(validateSkin(invalid)).toBe(false);
    });

    it('should reject too-long spectrum', () => {
      const invalid = {
        ...defaultSkin,
        palette: { ...defaultSkin.palette, spectrum: Array(11).fill('#fff') }
      };
      expect(validateSkin(invalid)).toBe(false);
    });
  });

  describe('validatePreset', () => {
    it('should accept valid preset', () => {
      const preset = {
        name: 'Test',
        glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }'
      };
      expect(validatePreset(preset)).toBe(true);
    });

    it('should accept preset with valid params', () => {
      const preset = {
        name: 'Test',
        glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }',
        params: {
          speed: [0, 10, 5],
          intensity: [0.0, 1.0, 0.5]
        }
      };
      expect(validatePreset(preset)).toBe(true);
    });

    it('should reject preset with invalid param range', () => {
      const preset = {
        name: 'Test',
        glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }',
        params: {
          bad: [10, 0, 5] // min > max
        }
      };
      expect(validatePreset(preset)).toBe(false);
    });

    it('should reject preset with default outside range', () => {
      const preset = {
        name: 'Test',
        glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }',
        params: {
          bad: [0, 10, 15] // default > max
        }
      };
      expect(validatePreset(preset)).toBe(false);
    });

    it('should reject missing glsl', () => {
      const preset = { name: 'Test' };
      expect(validatePreset(preset)).toBe(false);
    });

    it('should reject whitespace-only name', () => {
      const preset = {
        name: '   ',
        glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }'
      };
      expect(validatePreset(preset)).toBe(false);
    });

    it('should reject too-short glsl', () => {
      const preset = {
        name: 'Test',
        glsl: 'short'
      };
      expect(validatePreset(preset)).toBe(false);
    });

    it('should reject dangerous param keys', () => {
      // Note: __proto__ in object literal doesn't create an own property
      // So we test with constructor/prototype instead
      const preset1: any = {
        name: 'Test',
        glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }',
        params: {}
      };
      preset1.params['constructor'] = [0, 10, 5];
      expect(validatePreset(preset1)).toBe(false);

      const preset2: any = {
        name: 'Test',
        glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }',
        params: {}
      };
      preset2.params['prototype'] = [0, 10, 5];
      expect(validatePreset(preset2)).toBe(false);
    });

    it('should reject min==max', () => {
      const preset = {
        name: 'Test',
        glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }',
        params: {
          bad: [5.0, 5.0, 5.0]
        }
      };
      expect(validatePreset(preset)).toBe(false);
    });

    it('should reject denormal floats', () => {
      const preset = {
        name: 'Test',
        glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }',
        params: {
          bad: [2.8e-45, 2.8e-45, 2.8e-45]
        }
      };
      expect(validatePreset(preset)).toBe(false);
    });
  });

  describe('validateSummonResult', () => {
    it('should accept valid result', () => {
      const result = {
        skin: defaultSkin,
        preset: {
          name: 'Test',
          glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }'
        }
      };
      expect(validateSummonResult(result)).toBe(true);
    });

    it('should reject result with invalid skin', () => {
      const result = {
        skin: { name: 'Invalid' },
        preset: {
          name: 'Test',
          glsl: 'code'
        }
      };
      expect(validateSummonResult(result)).toBe(false);
    });

    it('should reject result with invalid preset', () => {
      const result = {
        skin: defaultSkin,
        preset: { name: 'Test' }
      };
      expect(validateSummonResult(result)).toBe(false);
    });
  });

  describe('moodPalettes', () => {
    it('all highlights are not near-white (spread > 0.15)', async () => {
      // Import moodPalettes dynamically by reading offline.ts
      // Since it's not exported, we test via offlineSummon
      const { offlineSummon } = await import('../src/summoner/offline');
      const moods = [
        'hades vault',
        'ice cathedral',
        'sunset neon',
        'matrix code rain',
        'fire flames',
        'gold temple',
        'toxic swamp'
      ];

      for (const mood of moods) {
        const result = offlineSummon(mood);
        const highlight = result.skin.palette.highlight;
        expect(isNearWhite(highlight, 0.15), `${mood} highlight ${highlight} is too white`).toBe(false);
        for (const key of ['primary', 'secondary'] as const) {
          const c = result.skin.palette[key];
          expect(isNearWhite(c, 0.15), `${mood} ${key} ${c} is too white`).toBe(false);
        }
      }
    });
  });
});
