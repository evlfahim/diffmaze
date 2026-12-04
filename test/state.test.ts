import { describe, it, expect } from 'vitest';
import { generateMaze } from '../src/core/maze';
import { createGrid } from '../src/core/grid';
import { createFog, revealAround, moveFog, applyDiffFog, isRevealed } from '../src/core/state';
import type { DiffOp } from '../src/core/diff';

function setup(seed = 42) {
  const maze = generateMaze({ seed, difficulty: 3 });
  const grid = createGrid(maze);
  return createFog(grid);
}

describe('fog-of-war state', () => {
  it('reveals only the player cell at creation', () => {
    const fog = setup();
    let count = 0;
    for (let i = 0; i < fog.revealed.length; i++) if (fog.revealed[i] === 1) count++;
    expect(count).toBe(1);
    expect(isRevealed(fog, fog.grid.player.x, fog.grid.player.y)).toBe(true);
  });

  it('revealAround reveals Manhattan radius-1 cells and is idempotent', () => {
    const fog = setup();
    const first = revealAround(fog, 1);
    expect(first.length).toBeGreaterThan(0);
    const second = revealAround(fog, 1);
    expect(second.length).toBe(0);
  });

  it('moveFog reveals new cells around the new player position', () => {
    const fog = setup();
    // find an open direction
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]] as const;
    let moved = false;
    for (const [dx, dy] of dirs) {
      const r = moveFog(fog, dx, dy);
      if (r.ok) {
        moved = true;
        expect(r.revealed.length).toBeGreaterThan(0);
        expect(isRevealed(r.fog, r.fog.grid.player.x, r.fog.grid.player.y)).toBe(true);
        break;
      }
    }
    expect(moved).toBe(true);
  });

  it('diffs reveal only newly opened corridors (wall-removed + path-revealed)', () => {
    const fog = setup();
    // find an open cell and a wall cell
    const { width, height, grid } = fog.grid;
    let openIdx = -1, wallIdx = -1;
    const playerIdx = fog.grid.player.y * width + fog.grid.player.x;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] === 0 && i !== playerIdx && openIdx === -1) openIdx = i;
      if (grid[i] === 1 && wallIdx === -1) wallIdx = i;
      if (openIdx !== -1 && wallIdx !== -1) break;
    }
    const ops: DiffOp[] = [
      { kind: 'wall-removed', x: wallIdx % width, y: Math.floor(wallIdx / width), value: 0 },
      { kind: 'path-revealed', x: openIdx % width, y: Math.floor(openIdx / width), value: 1 },
      { kind: 'wall-added', x: openIdx % width, y: Math.floor(openIdx / width), value: 1 },
      { kind: 'hazard-toggled', x: openIdx % width, y: Math.floor(openIdx / width), value: 1 },
    ];
    const { fog: next, revealed } = applyDiffFog(fog, ops);
    // wall-removed cell and path-revealed cell revealed; wall-added/hazard-toggled alone don't reveal
    const revealedSet = new Set(revealed.map(p => p.y * width + p.x));
    expect(revealedSet.has(wallIdx)).toBe(true);
    expect(revealedSet.has(openIdx)).toBe(true);
    // hazard-toggled cell that is not otherwise revealed should not be revealed
    // (openIdx is revealed via path-revealed, so check a hazard-only cell)
    const fog2 = setup();
    const ops2: DiffOp[] = [{ kind: 'hazard-toggled', x: openIdx % width, y: Math.floor(openIdx / width), value: 1 }];
    const r2 = applyDiffFog(fog2, ops2);
    expect(r2.revealed.length).toBe(0);
    expect(isRevealed(next, wallIdx % width, Math.floor(wallIdx / width))).toBe(true);
  });

  it('does not re-reveal already revealed cells', () => {
    const fog = setup();
    revealAround(fog, 1);
    const { width } = fog.grid;
    const ops: DiffOp[] = [{ kind: 'path-revealed', x: fog.grid.player.x, y: fog.grid.player.y, value: 1 }];
    const r = applyDiffFog(fog, ops);
    expect(r.revealed.length).toBe(0);
    void width;
  });
});
