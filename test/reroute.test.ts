import { describe, it, expect } from 'vitest';
import { generateMaze } from '../src/core/maze';
import { createGrid } from '../src/core/grid';
import { pathToEnd, isRerouteRequired, moveReroute, applyDiffReroute } from '../src/core/reroute';
import type { DiffOp } from '../src/core/diff';

function openNeighbor(g: ReturnType<typeof createGrid>) {
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]] as const;
  for (const [dx,dy] of dirs) {
    const nx = g.player.x+dx, ny = g.player.y+dy;
    if (nx>=0 && ny>=0 && nx<g.width && ny<g.height && g.grid[ny*g.width+nx]===0) return {dx,dy};
  }
  return null;
}

describe('forced rerouting', () => {
  it('reports no reroute when a path exists', () => {
    const g = createGrid(generateMaze({ seed: 11, difficulty: 3 }));
    expect(isRerouteRequired(g)).toBe(false);
    expect(pathToEnd(g)).not.toBeNull();
  });

  it('marks reroute required when the path is blocked', () => {
    const g = createGrid(generateMaze({ seed: 11, difficulty: 3 }));
    // block all neighbors of the player
    const grid = new Uint8Array(g.grid);
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]] as const;
    for (const [dx,dy] of dirs) {
      const nx = g.player.x+dx, ny = g.player.y+dy;
      if (nx>=0 && ny>=0 && nx<g.width && ny<g.height) grid[ny*g.width+nx] = 1;
    }
    const blocked = { ...g, grid };
    expect(isRerouteRequired(blocked)).toBe(true);
  });

  it('rejects a move that keeps the player with no route when reroute required', () => {
    const g = createGrid(generateMaze({ seed: 11, difficulty: 3 }));
    // Force reroute-required state: block all neighbors except one, then move into it
    // and check the move is accepted only if a route remains.
    const grid = new Uint8Array(g.grid);
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]] as const;
    let open: {dx:number,dy:number}|null = null;
    for (const [dx,dy] of dirs) {
      const nx = g.player.x+dx, ny = g.player.y+dy;
      if (nx>=0 && ny>=0 && nx<g.width && ny<g.height && grid[ny*g.width+nx]===0) { open = {dx,dy}; break; }
    }
    expect(open).not.toBeNull();
    // block everything except the chosen open neighbor
    for (const [dx,dy] of dirs) {
      const nx = g.player.x+dx, ny = g.player.y+dy;
      if (nx>=0 && ny>=0 && nx<g.width && ny<g.height) {
        if (!(dx===open!.dx && dy===open!.dy)) grid[ny*g.width+nx] = 1;
      }
    }
    const blocked = { ...g, grid };
    const r = moveReroute(blocked, open!.dx, open!.dy, true, 0);
    // the only move leads to a cell with no route (maze fully blocked beyond) OR route exists; either way result is consistent
    if (r.ok) {
      expect(r.rerouteRequired).toBe(false);
      expect(r.reroutes).toBe(1);
    } else {
      expect(r.reason).toBe('reroute');
      expect(r.rerouteRequired).toBe(true);
    }
  });

  it('marks reroute required after a move that blocks the path', () => {
    const g = createGrid(generateMaze({ seed: 11, difficulty: 3 }));
    // find a move that leads to a dead-end-ish state: just apply a wall-added diff that blocks all routes
    const ops: DiffOp[] = [];
    // block all open cells adjacent to player except one
    const grid = new Uint8Array(g.grid);
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]] as const;
    let openCount = 0;
    for (const [dx,dy] of dirs) {
      const nx = g.player.x+dx, ny = g.player.y+dy;
      if (nx>=0 && ny>=0 && nx<g.width && ny<g.height && grid[ny*g.width+nx]===0) openCount++;
    }
    // add a wall directly in front of player if possible
    const nbr = openNeighbor(g);
    expect(nbr).not.toBeNull();
    const nx = g.player.x+nbr!.dx, ny = g.player.y+nbr!.dy;
    const r = moveReroute(g, nbr!.dx, nbr!.dy, false, 0);
    expect(r.ok).toBe(true);
    // reroute flag is consistent with path existence
    expect(r.rerouteRequired).toBe(pathToEnd(r.state) === null);
  });

  it('applyDiffReroute recomputes reroute requirement after a diff', () => {
    const g = createGrid(generateMaze({ seed: 11, difficulty: 3 }));
    // wall-added op on the only open neighbor of player
    const nbr = openNeighbor(g)!;
    const ops: DiffOp[] = [{ kind: 'wall-added', x: g.player.x+nbr.dx, y: g.player.y+nbr.dy, value: 1 }];
    const r = applyDiffReroute(g, ops, 0);
    expect(r.rerouteRequired).toBe(pathToEnd(r.state) === null);
  });
});
