import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { toneMapPreserveHue, isNearWhite, TONEMAP_GLSL } from '../src/viz/tonemap';
import { GLSL_MAIN } from '../src/viz/types';
import { offlineSummon } from '../src/summoner/offline';

describe('toneMapPreserveHue', () => {
  it('keeps output channels in [0,1]', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 10, noNaN: true }),
        fc.float({ min: 0, max: 10, noNaN: true }),
        fc.float({ min: 0, max: 10, noNaN: true }),
        (r, g, b) => {
          const [ro, go, bo] = toneMapPreserveHue(r, g, b);
          return ro >= 0 && ro <= 1 && go >= 0 && go <= 1 && bo >= 0 && bo <= 1;
        }
      )
    );
  });

  it('preserves hue order: for non-grey input, output is not pure white', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 10, noNaN: true }),
        fc.float({ min: 0, max: 10, noNaN: true }),
        fc.float({ min: 0, max: 10, noNaN: true }),
        (r, g, b) => {
          const minChan = Math.min(r, g, b);
          const maxChan = Math.max(r, g, b);
          const spread = maxChan - minChan;
          
          // If input is grey (all channels equal), skip
          if (spread < 0.01) return true;
          
          const [ro, go, bo] = toneMapPreserveHue(r, g, b);
          
          // Output should not be pure white (all channels equal to 1)
          const outSpread = Math.max(ro, go, bo) - Math.min(ro, go, bo);
          return outSpread > 0.001;
        }
      )
    );
  });

  it('preserves channel ordering', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 10, noNaN: true }),
        fc.float({ min: 0, max: 10, noNaN: true }),
        fc.float({ min: 0, max: 10, noNaN: true }),
        (r, g, b) => {
          const [ro, go, bo] = toneMapPreserveHue(r, g, b);
          
          // If r was largest, ro should be largest (or tied)
          if (r >= g && r >= b) {
            return ro >= go - 0.0001 && ro >= bo - 0.0001;
          }
          if (g >= r && g >= b) {
            return go >= ro - 0.0001 && go >= bo - 0.0001;
          }
          if (b >= r && b >= g) {
            return bo >= ro - 0.0001 && bo >= go - 0.0001;
          }
          return true;
        }
      )
    );
  });

  it('is idempotent: toneMap(toneMap(x)) = toneMap(x)', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 10, noNaN: true }),
        fc.float({ min: 0, max: 10, noNaN: true }),
        fc.float({ min: 0, max: 10, noNaN: true }),
        (r, g, b) => {
          const [r1, g1, b1] = toneMapPreserveHue(r, g, b);
          const [r2, g2, b2] = toneMapPreserveHue(r1, g1, b1);
          return (
            Math.abs(r1 - r2) < 0.0001 &&
            Math.abs(g1 - g2) < 0.0001 &&
            Math.abs(b1 - b2) < 0.0001
          );
        }
      )
    );
  });
});

describe('isNearWhite', () => {
  it('detects pure white', () => {
    expect(isNearWhite('#ffffff')).toBe(true);
  });

  it('detects near-white colors', () => {
    expect(isNearWhite('#fefefe')).toBe(true);
    expect(isNearWhite('#f0f0f0')).toBe(true);
  });

  it('rejects colored highlights', () => {
    expect(isNearWhite('#7ffcff')).toBe(false); // cyan
    expect(isNearWhite('#ff6b4a')).toBe(false); // orange
    expect(isNearWhite('#9aff9a')).toBe(false); // green
  });
});

describe('tone-map wiring', () => {
  it('every preset main() tone-maps before the RGBA8 framebuffer clamps', () => {
    expect(GLSL_MAIN).toContain(TONEMAP_GLSL);
    expect(GLSL_MAIN).toMatch(/fragColor\s*=\s*vec4\(reanimToneMap\(/);
  });

  it('summoned GLSL never uses additive feedback (it saturates to white)', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), (prompt) => {
        const glsl = offlineSummon(prompt).preset.glsl;
        return !/\+=\s*prev\b/.test(glsl) && !/\+=\s*texture\(uPrev/.test(glsl);
      })
    );
    for (const p of ['ice cathedral', 'frozen snow ring', 'ice vortex', 'blood red hades vault']) {
      expect(offlineSummon(p).preset.glsl).not.toMatch(/\+=\s*(prev|texture\(uPrev)/);
    }
  });
});
