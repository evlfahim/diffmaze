import { describe, it, expect } from 'vitest';
import { generateMaze } from '../src/core/maze';
import { createGrid } from '../src/core/grid';
import { bfsPath, astarPath, getHint } from '../src/core/solver';

function checkPath(g: ReturnType<typeof createGrid>, path: ({x:number,y:number})[]) {
  // path starts adjacent to player and ends at end
  expect(path[path.length - 1]).toEqual(g.end);
  let cx = g.player.x, cy = g.player.y;
  for (const cell of path) {
    expect(Math.abs(cell.x - cx) + Math.abs(cell.y - cy)).toBe(1);
    expect(g.grid[cell.y * g.width + cell.x]).toBe(0);
    cx = cell.x; cy = cell.y;
  }
}

describe('BFS/A* hint solver', () => {
  it('BFS path is valid and reaches the end', () => {
    const g = createGrid(generateMaze({ seed: 7, difficulty: 3 }));
    const path = bfsPath(g);
    expect(path).not.toBeNull();
    checkPath(g, path!);
  });

  it('A* path is valid and reaches the end', () => {
    const g = createGrid(generateMaze({ seed: 7, difficulty: 3 }));
    const path = astarPath(g);
    expect(path).not.toBeNull();
    checkPath(g, path!);
  });

  it('BFS and A* agree on path length', () => {
    const g = createGrid(generateMaze({ seed: 42, difficulty: 4 }));
    expect(bfsPath(g)!.length).toBe(astarPath(g)!.length);
  });

  it('getHint returns a valid first step', () => {
    const g = createGrid(generateMaze({ seed: 99, difficulty: 3 }));
    const hint = getHint(g, 'astar');
    expect(hint.reachable).toBe(true);
    expect(hint.path.length).toBeGreaterThan(0);
    const next = hint.path[0];
    expect(hint.dx).toBe(next.x - g.player.x);
    expect(hint.dy).toBe(next.y - g.player.y);
    expect(Math.abs(hint.dx) + Math.abs(hint.dy)).toBe(1);
    checkPath(g, hint.path);
  });

  it('getHint with bfs algorithm works', () => {
    const g = createGrid(generateMaze({ seed: 5, difficulty: 2 }));
    const hint = getHint(g, 'bfs');
    expect(hint.algorithm).toBe('bfs');
    expect(hint.reachable).toBe(true);
    checkPath(g, hint.path);
  });

  it('reports unreachable when no route exists', () => {
    const g = createGrid(generateMaze({ seed: 11, difficulty: 3 }));
    const grid = new Uint8Array(g.grid);
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]] as const;
    for (const [dx,dy] of dirs) {
      const nx = g.player.x+dx, ny = g.player.y+dy;
      if (nx>=0 && ny>=0 && nx<g.width && ny<g.height) grid[ny*g.width+nx] = 1;
    }
    const blocked = { ...g, grid };
    const hint = getHint(blocked);
    expect(hint.reachable).toBe(false);
    expect(hint.path).toEqual([]);
    expect(bfsPath(blocked)).toBeNull();
    expect(astarPath(blocked)).toBeNull();
  });

  it('returns empty path when player is at the end', () => {
    const g = createGrid(generateMaze({ seed: 3, difficulty: 2 }));
    const atEnd = { ...g, player: { ...g.end } };
    const hint = getHint(atEnd);
    expect(hint.reachable).toBe(true);
    expect(hint.path).toEqual([]);
    expect(hint.dx).toBe(0);
    expect(hint.dy).toBe(0);
  });
});
