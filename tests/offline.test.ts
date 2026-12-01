import { describe, it, expect } from 'vitest';
import { offlineSummon } from '../src/summoner/offline';
import { validateSummonResult } from '../src/summoner/schemas';

describe('offlineSummon', () => {
  it('should generate valid result for any prompt', () => {
    const result = offlineSummon('test prompt');
    expect(validateSummonResult(result)).toBe(true);
  });

  it('should extract color keywords', () => {
    const result = offlineSummon('red and blue waves');
    expect(result.skin.palette.primary).toBe('#ff0000');
  });

  it('should detect grid/matrix structure', () => {
    const result = offlineSummon('green code rain matrix style');
    expect(result.preset.name.toLowerCase()).toContain('grid');
  });

  it('should detect structure from prompt', () => {
    const result = offlineSummon('spiral vortex swirl');
    expect(result.preset.name.toLowerCase()).toContain('vortex');
  });

  it('should generate colors from hash when no keywords', () => {
    const result = offlineSummon('abstract visualization');
    // HSL colors are also valid CSS
    expect(result.skin.palette.primary).toMatch(/^(#[0-9a-f]{6}|hsl\(.+\))$/i);
  });

  it('should produce consistent results for same prompt', () => {
    const prompt = 'consistent test';
    const result1 = offlineSummon(prompt);
    const result2 = offlineSummon(prompt);
    expect(result1.skin.palette.primary).toBe(result2.skin.palette.primary);
    expect(result1.preset.glsl).toBe(result2.preset.glsl);
  });

  it('should theme blood/hades prompts as red, not default green', () => {
    const result = offlineSummon('blood red hades vault');
    expect(result.skin.palette.primary).toBe('#ff1a1a');
    expect(result.skin.palette.secondary).toBe('#8b0000');
    expect(result.skin.palette.background).toBe('#120000');
  });

  it('should theme ice cathedral as cyan/white', () => {
    const result = offlineSummon('ice cathedral');
    expect(result.skin.palette.primary).toBe('#7ffcff');
    expect(result.skin.palette.highlight).toBe('#c0f8ff');
  });

  it('should theme neon sunset as magenta/orange', () => {
    const result = offlineSummon('neon sunset');
    expect(result.skin.palette.primary).toBe('#ff2bd6');
    expect(result.skin.palette.secondary).toBe('#ff7a18');
  });

  it('should still use the first explicit color word when no mood matches', () => {
    const result = offlineSummon('red and blue waves');
    expect(result.skin.palette.primary).toBe('#ff0000');
    expect(result.skin.palette.secondary).toBe('#0000ff');
  });
});
