import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { demoTimeline } from '../src/demo/demo';
import { builtInPresets } from '../src/viz/presets';

describe('Demo timeline', () => {
  it('is sorted by time', () => {
    const timeline = demoTimeline();
    for (let i = 1; i < timeline.length; i++) {
      expect(timeline[i].at).toBeGreaterThanOrEqual(timeline[i - 1].at);
    }
  });

  it('starts with tone', () => {
    const timeline = demoTimeline();
    expect(timeline.length).toBeGreaterThan(0);
    expect(timeline[0].action).toBe('tone');
  });

  it('ends with end', () => {
    const timeline = demoTimeline();
    expect(timeline.length).toBeGreaterThan(0);
    expect(timeline[timeline.length - 1].action).toBe('end');
  });

  it('contains every built-in preset exactly once', () => {
    const timeline = demoTimeline();
    const presetNames = ['Waves', 'Tunnel', 'Plasma', 'Particles', 'Matrix', 'Spiral'];
    
    const presetSteps = timeline.filter(s => s.action === 'preset');
    expect(presetSteps.length).toBe(presetNames.length);
    
    const foundNames = presetSteps.map(s => s.caption.replace('Preset: ', ''));
    expect(foundNames.sort()).toEqual(presetNames.sort());
  });

  it('contains exactly two summons', () => {
    const timeline = demoTimeline();
    const summonSteps = timeline.filter(s => s.action === 'summon');
    expect(summonSteps.length).toBe(2);
    
    // Check prompts are present
    for (const step of summonSteps) {
      expect(step.prompt).toBeDefined();
      expect(step.prompt!.length).toBeGreaterThan(0);
    }
  });

  it('preset steps visit every built-in preset index in order, with matching captions', () => {
    const presetSteps = demoTimeline().filter(s => s.action === 'preset');
    expect(presetSteps.map(s => s.presetIndex)).toEqual(builtInPresets.map((_, i) => i));
    presetSteps.forEach((s, i) => expect(s.caption).toBe(`Preset: ${builtInPresets[i].name}`));
  });

  it('total duration < 90 seconds', () => {
    const timeline = demoTimeline();
    const lastStep = timeline[timeline.length - 1];
    expect(lastStep.at).toBeLessThan(90000);
  });

  it('timeline is deterministic (property test)', () => {
    fc.assert(
      fc.property(fc.constant(null), () => {
        const t1 = demoTimeline();
        const t2 = demoTimeline();
        expect(t1).toEqual(t2);
      }),
      { numRuns: 10 }
    );
  });

  it('times are monotonically increasing (property test)', () => {
    fc.assert(
      fc.property(fc.constant(null), () => {
        const timeline = demoTimeline();
        const times = timeline.map(s => s.at);
        for (let i = 1; i < times.length; i++) {
          expect(times[i]).toBeGreaterThanOrEqual(times[i - 1]);
        }
      }),
      { numRuns: 10 }
    );
  });
});
