import { describe, it, expect, beforeEach } from 'vitest';
import { BeatDetector } from '../src/audio/BeatDetector';

describe('BeatDetector', () => {
  let detector: BeatDetector;

  beforeEach(() => {
    detector = new BeatDetector();
  });

  it('should not detect beat with insufficient history', () => {
    const beat = detector.detect(0.5, Date.now());
    expect(beat).toBe(false);
  });

  it('should detect beat when energy exceeds threshold', () => {
    const now = Date.now();
    
    // Build up history with low energy
    for (let i = 0; i < 43; i++) {
      detector.detect(0.2, now + i);
    }
    
    // High energy should trigger beat
    const beat = detector.detect(0.6, now + 43);
    expect(beat).toBe(true);
  });

  it('should respect cooldown period', () => {
    const now = Date.now();
    
    // Build history
    for (let i = 0; i < 43; i++) {
      detector.detect(0.2, now + i);
    }
    
    // First beat
    const beat1 = detector.detect(0.6, now + 43);
    expect(beat1).toBe(true);
    
    // Second beat within cooldown
    const beat2 = detector.detect(0.6, now + 100);
    expect(beat2).toBe(false);
    
    // Third beat after cooldown
    const beat3 = detector.detect(0.6, now + 400);
    expect(beat3).toBe(true);
  });

  it('should reset state', () => {
    const now = Date.now();
    
    for (let i = 0; i < 43; i++) {
      detector.detect(0.5, now + i);
    }
    
    detector.reset();
    
    const beat = detector.detect(0.8, now + 100);
    expect(beat).toBe(false); // No history after reset
  });
});
