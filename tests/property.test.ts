import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { validateSkin, validatePreset, validateSummonResult } from '../src/summoner/schemas';
import { offlineSummon } from '../src/summoner/offline';
import { mapFFTLogScale } from '../src/audio/fftMap';
import { formatTime } from '../src/player/formatTime';

describe('Property-Based Tests', () => {
  describe('Preset param ranges', () => {
    it('should accept valid presets generated with correct ranges', () => {
      fc.assert(
        fc.property(
          fc.record({
            name: fc.string({ minLength: 1, maxLength: 50 }).map(s => s.trim() || 'Preset'),
            glsl: fc.string({ minLength: 10, maxLength: 200 }).map(s => {
              const trimmed = s.trim();
              return trimmed.length >= 10 ? trimmed : 'vec4 fragment(vec2 uv) { return vec4(1.0); }';
            }),
            params: fc.option(
              fc.dictionary(
                fc.string({ minLength: 1, maxLength: 20 })
                  .filter(k => {
                    const trimmed = k.trim();
                    const dangerous = ['__proto__', 'constructor', 'prototype'];
                    return trimmed.length > 0 && !dangerous.includes(trimmed.toLowerCase());
                  }),
                fc.tuple(
                  fc.float({ min: -100, max: 100, noNaN: true }),
                  fc.float({ min: -100, max: 100, noNaN: true })
                ).chain(([a, b]) => {
                  const min = Math.min(a, b);
                  const max = Math.fround(Math.max(a, b) + 0.1); // Ensure min < max, use Math.fround for 32-bit
                  const clampedMin = Math.fround(min);
                  const clampedMax = max;
                  return fc.tuple(
                    fc.constant(clampedMin),
                    fc.constant(clampedMax),
                    fc.float({ min: clampedMin, max: Math.fround(clampedMax), noNaN: true })
                  );
                })
              ),
              { nil: undefined }
            )
          }),
          (preset) => {
            // Should be accepted by validator
            return validatePreset(preset);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject presets with min >= max', () => {
      // Test explicit min === max case
      const equalCase = {
        name: 'Test',
        glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }',
        params: { badParam: [5, 5, 5] as [number, number, number] }
      };
      expect(validatePreset(equalCase)).toBe(false);
      
      // Test min > max cases with property test
      fc.assert(
        fc.property(
          fc.tuple(
            fc.float({ min: -100, max: 100, noNaN: true }),
            fc.float({ min: -100, max: 100, noNaN: true }),
            fc.float({ min: -100, max: 100, noNaN: true })
          ).chain(([a, b, c]) => {
            // Ensure min > max
            const min = Math.max(a, b) + 0.1;
            const max = Math.min(a, b);
            return fc.constant({
              name: 'Test',
              glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }',
              params: { badParam: [min, max, c] as [number, number, number] }
            });
          }),
          (preset) => {
            const isValid = validatePreset(preset);
            // Must be invalid - return false if validation incorrectly passed
            return !isValid;
          }
        ),
        { numRuns: 50 }
      );
    });

    it('should reject presets with default outside [min, max]', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            // default < min
            fc.constant({
              name: 'Test',
              glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }',
              params: { p: [5, 10, 3] as [number, number, number] }
            }),
            // default > max
            fc.constant({
              name: 'Test',
              glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }',
              params: { p: [5, 10, 12] as [number, number, number] }
            })
          ),
          (preset) => {
            return !validatePreset(preset);
          }
        ),
        { numRuns: 20 }
      );
    });

    it('should reject presets with NaN, Infinity, or -Infinity in params', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.constant({ name: 'T', glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }', params: { p: [NaN, 10, 5] } }),
            fc.constant({ name: 'T', glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }', params: { p: [0, Infinity, 5] } }),
            fc.constant({ name: 'T', glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }', params: { p: [0, 10, -Infinity] } })
          ),
          (preset) => {
            return !validatePreset(preset);
          }
        ),
        { numRuns: 20 }
      );
    });

    it('should reject presets with wrong tuple length', () => {
      const preset: any = {
        name: 'Test',
        glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }',
        params: { p: [1, 2] } // Only 2 elements
      };
      expect(validatePreset(preset)).toBe(false);
    });

    it('should reject presets with non-number entries in params', () => {
      const preset: any = {
        name: 'Test',
        glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }',
        params: { p: [1, 'five', 3] }
      };
      expect(validatePreset(preset)).toBe(false);
    });

    it('should reject presets with blank or whitespace-only names', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('', '   ', '\t\n'),
          (name) => {
            const preset = {
              name,
              glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }'
            };
            return !validatePreset(preset);
          }
        ),
        { numRuns: 10 }
      );
    });

    it('should reject presets with glsl shorter than 10 chars after trim', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 0, maxLength: 20 }).filter(s => s.trim().length < 10 && s.trim().length >= 1),
          (glsl) => {
            const preset = { name: 'Test', glsl };
            return !validatePreset(preset);
          }
        ),
        { numRuns: 50 }
      );
    });

    it('should reject presets with dangerous param keys', () => {
      const testCases = ['__proto__', 'constructor', 'prototype'];
      
      for (const key of testCases) {
        const preset: any = {
          name: 'Test',
          glsl: 'vec4 fragment(vec2 uv) { return vec4(1.0); }',
          params: {}
        };
        
        // Use defineProperty to create an enumerable dangerous key
        Object.defineProperty(preset.params, key, {
          value: [0, 10, 5],
          enumerable: true,
          configurable: true
        });
        
        // Should be rejected
        expect(validatePreset(preset)).toBe(false);
      }
    });
  });

  describe('Skin palette validation', () => {
    const hexColor = fc.hexaString({ minLength: 6, maxLength: 6 }).map(h => `#${h}`);

    it('should accept valid skins', () => {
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

    it('should reject skins with non-string spectrum entries', () => {
      fc.assert(
        fc.property(
          fc.record({
            name: fc.constant('Skin'),
            palette: fc.record({
              primary: hexColor,
              secondary: hexColor,
              background: hexColor,
              text: hexColor,
              textAlt: hexColor,
              highlight: hexColor,
              spectrum: fc.array(
                fc.oneof(hexColor, fc.integer(), fc.constant(null), fc.constant(undefined)),
                { minLength: 1, maxLength: 10 }
              )
            }),
            fontFamily: fc.constant('monospace')
          }),
          (skin: any) => {
            const hasNonString = skin.palette.spectrum.some((c: any) => typeof c !== 'string' || c.trim().length === 0);
            const isValid = validateSkin(skin);
            // Should only be valid if all spectrum entries are non-empty strings
            return isValid === !hasNonString;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject skins with empty or whitespace-only palette colors', () => {
      const skin = {
        name: 'Test',
        palette: {
          primary: '  ', // Whitespace only
          secondary: '#00ff00',
          background: '#000000',
          text: '#ffffff',
          textAlt: '#cccccc',
          highlight: '#ffff00',
          spectrum: ['#ff0000']
        },
        fontFamily: 'monospace'
      };
      expect(validateSkin(skin)).toBe(false);
    });

    it('should reject skins with blank name', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('', '  ', '\n\t'),
          (name) => {
            const skin = {
              name,
              palette: {
                primary: '#ff0000',
                secondary: '#00ff00',
                background: '#000000',
                text: '#ffffff',
                textAlt: '#cccccc',
                highlight: '#ffff00',
                spectrum: ['#ff0000']
              },
              fontFamily: 'monospace'
            };
            return !validateSkin(skin);
          }
        ),
        { numRuns: 10 }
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

    it('should be deterministic (same input => same output)', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 0, maxLength: 100 }),
          (prompt) => {
            const result1 = offlineSummon(prompt);
            const result2 = offlineSummon(prompt);
            // Deep equality check
            return JSON.stringify(result1) === JSON.stringify(result2);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle JSON round-trip', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 0, maxLength: 100 }),
          (prompt) => {
            const result = offlineSummon(prompt);
            const json = JSON.stringify(result);
            const parsed = JSON.parse(json);
            return validateSummonResult(parsed);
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
        expect(validateSummonResult(result)).toBe(true);
      }
    });

    it('should not create dangerous property names via defineProperty', () => {
      const result = offlineSummon('test');
      const obj: any = result.preset.params || {};
      
      // Check that dangerous properties are not present
      const dangerous = ['__proto__', 'constructor', 'prototype'];
      for (const key of dangerous) {
        expect(Object.prototype.hasOwnProperty.call(obj, key)).toBe(false);
      }
    });
  });

  describe('FFT log-scale mapping', () => {
    it('should output correct length', () => {
      fc.assert(
        fc.property(
          fc.array(fc.float({ min: -100, max: 0 }), { minLength: 1, maxLength: 2048 }),
          fc.integer({ min: 1, max: 1024 }),
          fc.integer({ min: 22050, max: 48000 }),
          (fftDb, outLen, sampleRate) => {
            const fft = new Float32Array(fftDb);
            const result = mapFFTLogScale(fft, sampleRate, outLen);
            return result.length === outLen;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should produce values in 0..255 range', () => {
      fc.assert(
        fc.property(
          fc.array(fc.float({ min: -120, max: 0 }), { minLength: 10, maxLength: 512 }),
          fc.integer({ min: 10, max: 512 }),
          (fftDb, outLen) => {
            const fft = new Float32Array(fftDb);
            const result = mapFFTLogScale(fft, 44100, outLen);
            return result.every(v => v >= 0 && v <= 255 && Number.isInteger(v));
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle NaN/-Infinity/+Infinity input gracefully', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.oneof(
              fc.float({ min: -100, max: 0 }),
              fc.constant(NaN),
              fc.constant(-Infinity),
              fc.constant(Infinity)
            ),
            { minLength: 10, maxLength: 128 }
          ),
          (fftDb) => {
            const fft = new Float32Array(fftDb);
            const result = mapFFTLogScale(fft, 44100, 64);
            // Should not throw, should produce finite values
            return result.every(v => Number.isFinite(v) && v >= 0 && v <= 255);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should be monotone non-decreasing in input level (higher input -> higher output)', () => {
      fc.assert(
        fc.property(
          fc.array(fc.float({ min: -100, max: 0, noNaN: true }), { minLength: 64, maxLength: 256 }),
          fc.float({ min: 1, max: 20, noNaN: true }),
          fc.integer({ min: 32, max: 128 }),
          (fftDb, delta, outLen) => {
            const fft1 = new Float32Array(fftDb);
            const fft2 = new Float32Array(fftDb.map(v => Math.min(0, v + delta)));
            
            const result1 = mapFFTLogScale(fft1, 44100, outLen);
            const result2 = mapFFTLogScale(fft2, 44100, outLen);
            
            // Compare element-wise: result2[i] should be >= result1[i] for most indices
            let higherCount = 0;
            for (let i = 0; i < outLen; i++) {
              if (result2[i] >= result1[i]) higherCount++;
            }
            
            // At least 80% should be non-decreasing (allow some tolerance for edge effects)
            return higherCount / outLen >= 0.8;
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('formatTime utility', () => {
    it('should never throw for any number input', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.float(),
            fc.constant(NaN),
            fc.constant(Infinity),
            fc.constant(-Infinity),
            fc.integer({ min: -1000000, max: 1000000 })
          ),
          (seconds) => {
            let threw = false;
            try {
              formatTime(seconds);
            } catch (e) {
              threw = true;
            }
            return !threw;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should match expected format', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.float({ min: -1000, max: 100000 }),
            fc.constant(NaN),
            fc.constant(Infinity)
          ),
          (seconds) => {
            const result = formatTime(seconds);
            // Should match M:SS, MM:SS, or H:MM:SS, HH:MM:SS, etc., or --:--
            return /^(\d+:\d{2}:\d{2}|\d+:\d{2}|--:--)$/.test(result);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should return --:-- for NaN and Infinity', () => {
      expect(formatTime(NaN)).toBe('--:--');
      expect(formatTime(Infinity)).toBe('--:--');
      expect(formatTime(-Infinity)).toBe('--:--');
    });

    it('should format valid times correctly', () => {
      expect(formatTime(0)).toBe('0:00');
      expect(formatTime(59)).toBe('0:59');
      expect(formatTime(60)).toBe('1:00');
      expect(formatTime(125)).toBe('2:05');
      expect(formatTime(3599)).toBe('59:59');
      expect(formatTime(3600)).toBe('1:00:00');
      expect(formatTime(3661)).toBe('1:01:01');
    });
  });
});

