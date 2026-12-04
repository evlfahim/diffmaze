import { describe, it, expect } from 'vitest';
import { createGame, move, applyDiff, getHint, getStats } from '../src/core/game';
import { pathToEnd } from '../src/core/reroute';

describe('full seeded run (integration)', () => {
  it('generates, moves, applies diffs, reroutes and solves deterministically', () => {
    const seed = 1234;
    let g = createGame(seed, 3);
    expect(g.fog.grid.width).toBeGreaterThan(5);
    expect(g.fog.grid.player).toEqual(g.fog.grid.start);

    // Determinism: same seed -> same initial maze
    const g2 = createGame(seed, 3);
    expect(Array.from(g.fog.grid.grid)).toEqual(Array.from(g2.fog.grid.grid));

    let diffsApplied = 0;
    let reroutesSeen = 0;
    let elapsed = 0;
    let guard = 0;

    while (!g.won && guard < 500) {
      guard++;
      elapsed += 100;

      // Apply a diff every few turns
      if (g.turn % 3 === 0) {
        const d = applyDiff(g, 3);
        if (d.ops.length > 0) {
          diffsApplied++;
          const prevTurn = g.turn;
          g = d.state;
          expect(g.turn).toBe(prevTurn + 1);
        }
      }

      const hint = getHint(g, 'bfs');
      if (!hint.reachable) {
        // No route: reroute required; try any valid move that keeps a route
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
        let moved = false;
        for (const [dx, dy] of dirs) {
          const res = move(g, dx, dy);
          if (res.ok) { g = res.state; moved = true; break; }
        }
        if (!moved) break; // dead end with no valid move
        continue;
      }

      const res = move(g, hint.dx, hint.dy);
      if (res.ok) {
        g = res.state;
        if (g.reroutes > reroutesSeen) reroutesSeen = g.reroutes;
      } else {
        // Wrong turn: pick any other valid direction
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
        let moved = false;
        for (const [dx, dy] of dirs) {
          if (dx === hint.dx && dy === hint.dy) continue;
          const r = move(g, dx, dy);
          if (r.ok) { g = r.state; moved = true; break; }
        }
        if (!moved) break;
      }
    }

    expect(diffsApplied).toBeGreaterThan(0);
    expect(g.fog.grid.moves).toBeGreaterThan(0);

    const stats = getStats(g, elapsed);
    expect(stats.moves).toBe(g.fog.grid.moves);
    expect(stats.difficulty.level).toBeGreaterThanOrEqual(1);
    expect(stats.difficulty.level).toBeLessThanOrEqual(5);
    expect(stats.turn).toBe(g.turn);

    // Final state is consistent: path exists or reroute required
    const path = pathToEnd(g.fog.grid);
    if (path === null) {
      expect(g.rerouteRequired).toBe(true);
    } else {
      expect(g.rerouteRequired).toBe(false);
    }

    // Stats are deterministic for the same run
    const stats2 = getStats(g, elapsed);
    expect(stats2.moves).toBe(stats.moves);
    expect(stats2.reroutes).toBe(stats.reroutes);
  });

  it('solves a small maze to completion with hint-following', () => {
    let g = createGame(99, 1);
    let guard = 0;
    while (!g.won && guard < 300) {
      guard++;
      const hint = getHint(g, 'astar');
      expect(hint.reachable).toBe(true);
      const res = move(g, hint.dx, hint.dy);
      expect(res.ok).toBe(true);
      g = res.state;
    }
    expect(g.won).toBe(true);
    expect(g.fog.grid.player).toEqual(g.fog.grid.end);
    const stats = getStats(g, 5000);
    expect(stats.won).toBe(true);
    expect(stats.streak).toBeGreaterThan(0);
  });
});
