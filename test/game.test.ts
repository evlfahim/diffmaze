import { describe, it, expect } from 'vitest';
import { createGame, move, applyDiff, getHint, getStats } from '../src/core/game';

describe('game facade', () => {
  it('creates a fresh seeded game', () => {
    const g = createGame(42, 3);
    expect(g.seed).toBe(42);
    expect(g.fog.grid.player).toEqual(g.fog.grid.start);
    expect(g.won).toBe(false);
  });

  it('moves and reveals fog', () => {
    let g = createGame(42, 3);
    const hint = getHint(g);
    expect(hint.reachable).toBe(true);
    const res = move(g, hint.dx, hint.dy);
    expect(res.ok).toBe(true);
    expect(res.state.fog.revealed.some((v) => v === 1)).toBe(true);
  });

  it('applies a diff and reveals newly opened corridors', () => {
    let g = createGame(7, 3);
    const res = applyDiff(g, 3);
    expect(res.state.turn).toBe(1);
    expect(res.ops.length).toBeGreaterThan(0);
  });

  it('reports stats with difficulty', () => {
    const g = createGame(1, 3);
    const stats = getStats(g, 1000);
    expect(stats.difficulty.level).toBeGreaterThanOrEqual(1);
    expect(stats.moves).toBe(0);
  });
});
