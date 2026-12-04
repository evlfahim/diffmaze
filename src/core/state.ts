import type { GridState, Pos } from './grid';
import { idx, inBounds, move } from './grid';
import type { DiffOp } from './diff';
import { applyDiff } from './diff';

/** Fog-of-war wrapper around a GridState. */
export interface FogState {
  grid: GridState;
  /** 1 = cell has been revealed (seen), 0 = fog. */
  revealed: Uint8Array;
}

export function createFog(grid: GridState): FogState {
  const revealed = new Uint8Array(grid.width * grid.height);
  revealed[idx(grid, grid.player.x, grid.player.y)] = 1;
  return { grid, revealed };
}

/** Reveal cells within Manhattan distance `radius` of the player. Returns newly revealed cells. */
export function revealAround(fog: FogState, radius = 1): Pos[] {
  const { grid, revealed } = fog;
  const newly: Pos[] = [];
  const { x: px, y: py } = grid.player;
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const d = Math.abs(x - px) + Math.abs(y - py);
      if (d > radius) continue;
      const i = idx(grid, x, y);
      if (revealed[i] === 0) {
        revealed[i] = 1;
        newly.push({ x, y });
      }
    }
  }
  return newly;
}

/** Move the player and reveal the surrounding area. */
export function moveFog(fog: FogState, dx: number, dy: number): { fog: FogState; ok: boolean; reason?: string; revealed: Pos[] } {
  const res = move(fog.grid, dx, dy);
  if (!res.ok) return { fog, ok: false, reason: res.reason, revealed: [] };
  const next: FogState = { grid: res.state, revealed: new Uint8Array(fog.revealed) };
  const revealed = revealAround(next, 1);
  return { fog: next, ok: true, revealed };
}

/**
 * Apply a diff and reveal only the newly opened corridors:
 * wall-removed cells and path-revealed cells. Other ops (wall-added, hazard-toggled)
 * do not reveal cells.
 */
export function applyDiffFog(fog: FogState, ops: DiffOp[]): { fog: FogState; changed: Pos[]; revealed: Pos[] } {
  const res = applyDiff(fog.grid, ops);
  const revealed = new Uint8Array(fog.revealed);
  const newly: Pos[] = [];
  const seen = new Set<number>();

  for (const op of ops) {
    if (!inBounds(fog.grid, op.x, op.y)) continue;
    if (op.kind !== 'wall-removed' && op.kind !== 'path-revealed') continue;
    const i = idx(fog.grid, op.x, op.y);
    if (seen.has(i)) continue;
    seen.add(i);
    if (revealed[i] === 0) {
      revealed[i] = 1;
      newly.push({ x: op.x, y: op.y });
    }
  }

  return { fog: { grid: res.state, revealed }, changed: res.changed, revealed: newly };
}

/** Check whether a cell is revealed. */
export function isRevealed(fog: FogState, x: number, y: number): boolean {
  if (!inBounds(fog.grid, x, y)) return false;
  return fog.revealed[idx(fog.grid, x, y)] === 1;
}
