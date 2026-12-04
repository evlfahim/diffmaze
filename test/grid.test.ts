import { describe, it, expect } from 'vitest';
import { generateMaze } from '../src/core/maze';
import { createGrid, move, isWin, isOpenCell, inBounds } from '../src/core/grid';

describe('grid model and movement', () => {
  it('starts at maze start with zero moves', () => {
    const g = createGrid(generateMaze({ seed: 7, difficulty: 2 }));
    expect(g.player).toEqual(g.start);
    expect(g.moves).toBe(0);
    expect(g.won).toBe(false);
  });

  it('rejects moves out of bounds', () => {
    const g = createGrid(generateMaze({ seed: 7, difficulty: 2 }));
    // Player at (1,1); moving up to (1,0) is a wall, but moving left to (0,1) is wall too.
    // Force bounds by moving player to corner-ish: use a tiny custom state.
    const corner = { ...g, player: { x: 0, y: 0 } };
    const r = move(corner, -1, 0);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('bounds');
    expect(r.state.blocked).toBe(1);
  });

  it('rejects moves into walls', () => {
    const g = createGrid(generateMaze({ seed: 7, difficulty: 2 }));
    // (0,0) is always a wall in a generated maze
    const r = move({ ...g, player: { x: 1, y: 1 } }, -1, 0);
    // (0,1) is a wall
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('wall');
  });

  it('moves into open cells and increments moves', () => {
    const g = createGrid(generateMaze({ seed: 7, difficulty: 2 }));
    // find an open neighbor
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
    let moved = false;
    for (const [dx, dy] of dirs) {
      const nx = g.player.x + dx;
      const ny = g.player.y + dy;
      if (isOpenCell(g, nx, ny)) {
        const r = move(g, dx, dy);
        expect(r.ok).toBe(true);
        expect(r.state.player).toEqual({ x: nx, y: ny });
        expect(r.state.moves).toBe(1);
        moved = true;
        break;
      }
    }
    expect(moved).toBe(true);
  });

  it('detects win when reaching end cell', () => {
    const g = createGrid(generateMaze({ seed: 7, difficulty: 2 }));
    const near = { ...g, player: { x: g.end.x - 1, y: g.end.y } };
    // ensure the cell left of end is open; if not, place player adjacent via end's open neighbor
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
    let placed = false;
    for (const [dx, dy] of dirs) {
      const nx = g.end.x + dx;
      const ny = g.end.y + dy;
      if (isOpenCell(g, nx, ny)) {
        const r = move({ ...g, player: { x: nx, y: ny } }, -dx, -dy);
        expect(r.ok).toBe(true);
        expect(r.state.won).toBe(true);
        expect(isWin(r.state)).toBe(true);
        placed = true;
        break;
      }
    }
    expect(placed).toBe(true);
    void near;
  });

  it('blocks further moves after win', () => {
    const g = createGrid(generateMaze({ seed: 7, difficulty: 2 }));
    const won = { ...g, player: { ...g.end }, won: true };
    const r = move(won, 1, 0);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('won');
  });

  it('inBounds helper works', () => {
    const g = createGrid(generateMaze({ seed: 7, difficulty: 2 }));
    expect(inBounds(g, 0, 0)).toBe(true);
    expect(inBounds(g, -1, 0)).toBe(false);
    expect(inBounds(g, g.width, 0)).toBe(false);
  });
});
