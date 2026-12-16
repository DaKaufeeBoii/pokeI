import { describe, it, expect } from 'vitest';
import { getDefensiveMultiplier } from '../type-chart';

describe('getDefensiveMultiplier', () => {
  it('computes 4x weakness for Ground vs Water/Electric? No, Ice vs Dragon/Ground (Garchomp)', () => {
    expect(getDefensiveMultiplier('ice', ['dragon', 'ground'])).toBe(4);
  });

  it('computes immunity for Ground vs Levitate', () => {
    expect(getDefensiveMultiplier('ground', ['electric'], 'levitate')).toBe(0);
  });

  it('computes Thick Fat halving Fire and Ice', () => {
    expect(getDefensiveMultiplier('fire', ['grass', 'poison'], 'thick-fat')).toBe(1);
    expect(getDefensiveMultiplier('ice', ['water'], 'thick-fat')).toBe(0.25);
  });

  it('computes Ghost immunity to Normal and Fighting', () => {
    expect(getDefensiveMultiplier('normal', ['ghost'])).toBe(0);
    expect(getDefensiveMultiplier('fighting', ['ghost', 'dragon'])).toBe(0);
  });
});
