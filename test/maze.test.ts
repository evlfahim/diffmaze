import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/rng';
import { generateMaze, isOpen, mazePath, sizeForDifficulty } from '../src/core/maze';

describe('seeded RNG', () => {
  it('is deterministic for a fixed seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });
  it('differs across seeds', () => {
    const a = createRng(1);
    const b = createRng(2);
    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());
    expect(seqA).not.toEqual(seqB);
  });
});

describe('maze generator', () => {
  it('generates identical mazes for the same seed', () => {
    const m1 = generateMaze({ seed: 7, difficulty: 3 });
    const m2 = generateMaze({ seed: 7, difficulty: 3 });
    expect(m1.width).toBe(m2.width);
    expect(m1.height).toBe(m2.height);
    expect(Array.from(m1.grid)).toEqual(Array.from(m2.grid));
    expect(m1.start).toEqual(m2.start);
    expect(m1.end).toEqual(m2.end);
  });
  it('generates different mazes for different seeds', () => {
    const m1 = generateMaze({ seed: 1, difficulty: 3 });
    const m2 = generateMaze({ seed: 2, difficulty: 3 });
    expect(Array.from(m1.grid)).not.toEqual(Array.from(m2.grid));
  });
  it('produces a solvable maze with open start/end', () => {
    for (const seed of [1, 2, 3, 42, 999]) {
      const m = generateMaze({ seed, difficulty: 4 });
      expect(isOpen(m, m.start.x, m.start.y)).toBe(true);
      expect(isOpen(m, m.end.x, m.end.y)).toBe(true);
      const path = mazePath(m);
      expect(path).not.toBeNull();
      expect(path![0]).toEqual(m.start);
      expect(path![path!.length - 1]).toEqual(m.end);
    }
  });
  it('scales size with difficulty', () => {
    expect(sizeForDifficulty(1).width).toBeLessThan(sizeForDifficulty(5).width);
  });
});
