import { describe, it, expect } from 'vitest';
import { generateMaze } from '../src/core/maze';
import { createGrid } from '../src/core/grid';
import { generateDiff, applyDiff, applyGeneratedDiff } from '../src/core/diff';

describe('diff engine', () => {
  it('generates deterministic diffs for fixed seed/turn', () => {
    const g = createGrid(generateMaze({ seed: 11, difficulty: 3 }));
    const a = generateDiff(g, 11, 0);
    const b = generateDiff(g, 11, 0);
    expect(a).toEqual(b);
  });

  it('applies wall-added/wall-removed and reports changed cells', () => {
    const g = createGrid(generateMaze({ seed: 11, difficulty: 3 }));
    // find an open cell and a wall cell
    let open = -1, wall = -1;
    for (let i = 0; i < g.grid.length; i++) {
      if (g.grid[i] === 0 && open < 0) open = i;
      if (g.grid[i] === 1 && wall < 0) wall = i;
    }
    const ops = [
      { kind: 'wall-added' as const, x: open % g.width, y: Math.floor(open / g.width), value: 1 },
      { kind: 'wall-removed' as const, x: wall % g.width, y: Math.floor(wall / g.width), value: 0 },
    ];
    const r = applyDiff(g, ops);
    expect(r.state.grid[open]).toBe(1);
    expect(r.state.grid[wall]).toBe(0);
    expect(r.changed).toHaveLength(2);
  });

  it('toggles hazards and reports changed cells', () => {
    const g = createGrid(generateMaze({ seed: 11, difficulty: 3 }));
    const openIdx = g.grid.findIndex((v, i) => v === 0 && i !== g.player.y * g.width - 0 && true);
    // pick any open cell not occupied
    let target = -1;
    for (let i = 0; i < g.grid.length; i++) {
      if (g.grid[i] === 0) { target = i; break; }
    }
    const r = applyDiff(g, [{ kind: 'hazard-toggled', x: target % g.width, y: Math.floor(target / g.width), value: 1 }]);
    expect(r.state.hazards[target]).toBe(1);
    expect(r.changed).toHaveLength(1);
    void openIdx;
  });

  it('path-revealed returns revealed cells without changing grid', () => {
    const g = createGrid(generateMaze({ seed: 11, difficulty: 3 }));
    const r = applyDiff(g, [{ kind: 'path-revealed', x: 1, y: 1, value: 1 }]);
    expect(r.revealed).toEqual([{ x: 1, y: 1 }]);
    expect(r.state.grid[1 * g.width + 1]).toBe(g.grid[1 * g.width + 1]);
  });

  it('generated diffs apply cleanly and keep start/end/player cells untouched', () => {
    const g = createGrid(generateMaze({ seed: 5, difficulty: 3 }));
    const r = applyGeneratedDiff(g, 5, 0);
    expect(r.state.grid[g.start.y * g.width + g.start.x]).toBe(0);
    expect(r.state.grid[g.end.y * g.width + g.end.x]).toBe(0);
    expect(r.state.grid[g.player.y * g.width + g.player.x]).toBe(0);
  });

  it('does not mutate the input state', () => {
    const g = createGrid(generateMaze({ seed: 5, difficulty: 3 }));
    const before = new Uint8Array(g.grid);
    applyGeneratedDiff(g, 5, 0);
    expect(Array.from(g.grid)).toEqual(Array.from(before));
  });
});
