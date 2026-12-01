import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { clampPosition } from '../src/player/drag';

describe('clampPosition', () => {
  it('keeps window fully inside viewport when it fits', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -500, max: 2000 }),
        fc.integer({ min: -500, max: 2000 }),
        fc.integer({ min: 100, max: 800 }),
        fc.integer({ min: 100, max: 600 }),
        fc.integer({ min: 1024, max: 2560 }),
        fc.integer({ min: 768, max: 1440 }),
        (x, y, w, h, vw, vh) => {
          // Skip if window doesn't fit
          if (w > vw || h > vh) return true;

          const [cx, cy] = clampPosition(x, y, w, h, vw, vh);

          // Window must be fully inside viewport
          return cx >= 0 && cy >= 0 && cx + w <= vw && cy + h <= vh;
        }
      )
    );
  });

  it('is idempotent', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -500, max: 2000 }),
        fc.integer({ min: -500, max: 2000 }),
        fc.integer({ min: 100, max: 800 }),
        fc.integer({ min: 100, max: 600 }),
        fc.integer({ min: 1024, max: 2560 }),
        fc.integer({ min: 768, max: 1440 }),
        (x, y, w, h, vw, vh) => {
          const [cx1, cy1] = clampPosition(x, y, w, h, vw, vh);
          const [cx2, cy2] = clampPosition(cx1, cy1, w, h, vw, vh);
          return cx1 === cx2 && cy1 === cy2;
        }
      )
    );
  });

  it('pins to top-left if window is too large', () => {
    const [x, y] = clampPosition(500, 500, 2000, 2000, 1024, 768);
    expect(x).toBe(0);
    expect(y).toBe(0);
  });

  it('allows window at viewport edges', () => {
    const vw = 1024;
    const vh = 768;
    const w = 300;
    const h = 200;

    // Top-left
    const [x1, y1] = clampPosition(0, 0, w, h, vw, vh);
    expect(x1).toBe(0);
    expect(y1).toBe(0);

    // Bottom-right
    const [x2, y2] = clampPosition(vw - w, vh - h, w, h, vw, vh);
    expect(x2).toBe(vw - w);
    expect(y2).toBe(vh - h);
  });
});
