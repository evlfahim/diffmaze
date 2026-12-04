import { describe, it, expect } from 'vitest';
import { computeDifficulty, suggestedGridSize, DIFFICULTY_THRESHOLDS } from '../src/core/difficulty';

const base = { elapsedMs: 0, wrongTurns: 0, deadEnds: 0, pathLength: 10, reroutes: 0, moves: 0 };

describe('computeDifficulty', () => {
  it('returns level 1 for a fresh run', () => {
    const r = computeDifficulty({ ...base, pathLength: 5 });
    expect(r.level).toBe(1);
    expect(r.label).toBe('easy');
    expect(r.score).toBeLessThan(DIFFICULTY_THRESHOLDS[0]);
  });

  it('increases with elapsed time', () => {
    const a = computeDifficulty({ ...base, elapsedMs: 0 });
    const b = computeDifficulty({ ...base, elapsedMs: 10000 });
    expect(b.score).toBeGreaterThan(a.score);
  });

  it('increases with wrong turns', () => {
    const a = computeDifficulty({ ...base, wrongTurns: 0 });
    const b = computeDifficulty({ ...base, wrongTurns: 4 });
    expect(b.score).toBeGreaterThan(a.score);
  });

  it('increases with dead ends', () => {
    const a = computeDifficulty({ ...base, deadEnds: 0 });
    const b = computeDifficulty({ ...base, deadEnds: 3 });
    expect(b.score).toBeGreaterThan(a.score);
  });

  it('increases with reroutes', () => {
    const a = computeDifficulty({ ...base, reroutes: 0 });
    const b = computeDifficulty({ ...base, reroutes: 3 });
    expect(b.score).toBeGreaterThan(a.score);
  });

  it('increases with path length', () => {
    const a = computeDifficulty({ ...base, pathLength: 5 });
    const b = computeDifficulty({ ...base, pathLength: 40 });
    expect(b.score).toBeGreaterThan(a.score);
  });

  it('treats unreachable path as max path factor', () => {
    const r = computeDifficulty({ ...base, pathLength: null });
    expect(r.factors.pathLength).toBe(30);
  });

  it('caps score at 100 and level at 5', () => {
    const r = computeDifficulty({ elapsedMs: 600000, wrongTurns: 50, deadEnds: 50, pathLength: 200, reroutes: 50, moves: 500 });
    expect(r.score).toBe(100);
    expect(r.level).toBe(5);
    expect(r.label).toBe('extreme');
  });

  it('hits each level threshold', () => {
    // wrongTurns factor = 6/turn, capped at 24; pathLength factor = 1.5/cell capped 30.
    const scoreFor = (wrongTurns: number, pathLength: number) =>
      computeDifficulty({ ...base, wrongTurns, pathLength }).score;
    expect(scoreFor(0, 10)).toBeLessThan(DIFFICULTY_THRESHOLDS[0]); // ~15
    expect(scoreFor(4, 10)).toBeGreaterThanOrEqual(DIFFICULTY_THRESHOLDS[0]); // 24+15=39
    expect(scoreFor(4, 20)).toBeGreaterThanOrEqual(DIFFICULTY_THRESHOLDS[1]); // 24+30=54
    expect(scoreFor(4, 20)).toBeLessThan(DIFFICULTY_THRESHOLDS[2]);
    expect(scoreFor(4, 20)).toBeLessThan(DIFFICULTY_THRESHOLDS[3]);
  });
});

describe('suggestedGridSize', () => {
  it('grows with level', () => {
    expect(suggestedGridSize(1)).toBeLessThan(suggestedGridSize(5));
  });
  it('clamps out-of-range levels', () => {
    expect(suggestedGridSize(0)).toBe(suggestedGridSize(1));
    expect(suggestedGridSize(99)).toBe(suggestedGridSize(5));
  });
});
