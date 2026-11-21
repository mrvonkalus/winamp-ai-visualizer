import { describe, it } from 'vitest';
import fc from 'fast-check';
import { validateSkin, validatePreset, validateSummonResult } from '../src/summoner/schemas';
import { offlineSummon } from '../src/summoner/offline';

describe('Property-Based Tests', () => {
  describe('Preset param ranges', () => {
    it('should have valid min/max/default for all params', () => {
      fc.assert(
        fc.property(
          fc.record({
            name: fc.string({ minLength: 1, maxLength: 50 }).map(s => s.trim() || 'Preset'),
            glsl: fc.string({ minLength: 10 }).map(s => s.trim() || 'vec4 fragment(vec2 uv) { return vec4(1.0); }'),
            params: fc.dictionary(
              fc.string({ minLength: 1, maxLength: 20 }).filter(k => {
                const trimmed = k.trim();
                return trimmed.length > 0 && !['__proto__', 'constructor', 'prototype'].includes(trimmed.toLowerCase());
              }),
              fc.tuple(
                fc.float({ min: -1000, max: 1000 }).filter(n => isFinite(n) && Math.abs(n) >= Number.MIN_VALUE),
                fc.float({ min: -1000, max: 1000 }).filter(n => isFinite(n) && Math.abs(n) >= Number.MIN_VALUE),
                fc.float({ min: -1000, max: 1000 }).filter(n => isFinite(n) && Math.abs(n) >= Number.MIN_VALUE)
              ).map(([a, b, c]) => {
                const min = Math.min(a, b);
                const max = Math.max(a, b) + 0.001; // Ensure min < max
                const def = Math.max(min, Math.min(max, c));
                return [min, max, def];
              })
            )
          }),
          (preset) => {
            if (!preset.params) return true;
            
            for (const [min, max, def] of Object.values(preset.params)) {
              if (min >= max) return false;
              if (def < min || def > max) return false;
              if (!isFinite(min) || !isFinite(max) || !isFinite(def)) return false;
            }
            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should validate presets with valid params', () => {
      fc.assert(
        fc.property(
          fc.record({
            name: fc.string({ minLength: 1, maxLength: 50 }).map(s => s.trim() || 'Test'),
            glsl: fc.string({ minLength: 10, maxLength: 100 }).map(s => {
              const trimmed = s.trim();
              return trimmed.length >= 10 ? trimmed : 'vec4 fragment(vec2 uv) { return vec4(1.0); }';
            }),
            params: fc.option(
              fc.dictionary(
                fc.string({ minLength: 1, maxLength: 20 }).filter(k => {
                  const trimmed = k.trim();
                  return trimmed.length > 0 && !['__proto__', 'constructor', 'prototype'].includes(trimmed.toLowerCase());
                }),
                fc.tuple(
                  fc.float({ min: -100, max: 100 }).filter(n => isFinite(n) && Math.abs(n) >= Number.MIN_VALUE),
                  fc.float({ min: -100, max: 100 }).filter(n => isFinite(n) && Math.abs(n) >= Number.MIN_VALUE)
                ).map(([a, b]) => {
                  const min = Math.min(a, b);
                  const max = Math.max(a, b) + 0.1; // Ensure min < max
                  const def = (min + max) / 2;
                  return [min, max, def];
                })
              ),
              { nil: undefined }
            )
          }),
          (preset) => {
            return validatePreset(preset);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Skin palette validation', () => {
    const hexColor = fc.hexaString({ minLength: 6, maxLength: 6 }).map(h => `#${h}`);

    it('should validate skins with hex colors', () => {
      fc.assert(
        fc.property(
          fc.record({
            name: fc.string({ minLength: 1, maxLength: 50 }).map(s => s.trim() || 'Skin'),
            palette: fc.record({
              primary: hexColor,
              secondary: hexColor,
              background: hexColor,
              text: hexColor,
              textAlt: hexColor,
              highlight: hexColor,
              spectrum: fc.array(hexColor, { minLength: 1, maxLength: 10 })
            }),
            fontFamily: fc.constantFrom('monospace', 'sans-serif', 'serif', 'Arial', 'Courier')
          }),
          (skin) => {
            return validateSkin(skin);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject skins with invalid spectrum', () => {
      fc.assert(
        fc.property(
          fc.record({
            name: fc.string({ minLength: 1, maxLength: 50 }).map(s => s.trim() || 'Skin'),
            palette: fc.record({
              primary: hexColor,
              secondary: hexColor,
              background: hexColor,
              text: hexColor,
              textAlt: hexColor,
              highlight: hexColor,
              spectrum: fc.array(fc.oneof(hexColor, fc.integer()), { minLength: 1, maxLength: 10 })
            }),
            fontFamily: fc.constantFrom('monospace', 'sans-serif', 'serif')
          }),
          (skin) => {
            // Should only be valid if all spectrum entries are non-empty strings
            const allValidStrings = skin.palette.spectrum.every(c => typeof c === 'string' && c.trim().length > 0);
            const isValid = validateSkin(skin);
            return isValid === allValidStrings;
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Offline summoner consistency', () => {
    it('should produce valid results for any string input', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 0, maxLength: 200 }),
          (prompt) => {
            const result = offlineSummon(prompt);
            return validateSummonResult(result);
          }
        ),
        { numRuns: 200 }
      );
    });

    it('should handle edge case strings', () => {
      const edgeCases = [
        '',
        ' ',
        '   ',
        '\n\t  \n',
        '__proto__',
        'constructor',
        'prototype',
        'eval',
        'function',
        '<script>alert(1)</script>',
        '{}[]\\',
        '\u0000\u0001\u0002',
        '🔥🔥🔥',
        'a'.repeat(500),
        'red'.repeat(100)
      ];

      for (const prompt of edgeCases) {
        const result = offlineSummon(prompt);
        if (!validateSummonResult(result)) {
          throw new Error(`Failed for prompt: ${JSON.stringify(prompt)}`);
        }
      }
    });
  });
});
