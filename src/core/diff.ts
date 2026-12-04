import type { GridState, Pos } from './grid';
import { idx, inBounds } from './grid';
import { createRng } from './rng';

export type DiffKind = 'wall-added' | 'wall-removed' | 'path-revealed' | 'hazard-toggled';

export interface DiffOp {
  kind: DiffKind;
  x: number;
  y: number;
  /** For wall-added/wall-removed: the new wall value (1 = wall). For hazard-toggled: new hazard value. */
  value: number;
}

export interface DiffResult {
  state: GridState;
  ops: DiffOp[];
  /** Cells whose wall/hazard state changed. */
  changed: Pos[];
  /** Cells newly revealed by this diff (path-revealed). */
  revealed: Pos[];
}

/**
 * Generate a small diff for the given state. Deterministic given (seed, turn).
 * Ops are chosen from: wall added, wall removed, path revealed, hazard toggled.
 */
export function generateDiff(state: GridState, seed: number, turn: number, maxOps = 3): DiffOp[] {
  const rng = createRng((seed ^ Math.imul(turn + 1, 0x9e3779b1)) >>> 0);
  const { width, height } = state;
  const ops: DiffOp[] = [];
  const occupied = new Set<number>([idx(state, state.player.x, state.player.y), idx(state, state.start.x, state.start.y), idx(state, state.end.x, state.end.y)]);

  const openCells: number[] = [];
  const wallCells: number[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = idx(state, x, y);
      if (occupied.has(i)) continue;
      if (state.grid[i] === 0) openCells.push(i);
      else wallCells.push(i);
    }
  }

  const kinds: DiffKind[] = ['wall-added', 'wall-removed', 'path-revealed', 'hazard-toggled'];
  const opCount = Math.min(maxOps, 1 + Math.floor(rng() * maxOps));

  for (let n = 0; n < opCount; n++) {
    const kind = kinds[Math.floor(rng() * kinds.length)];
    if (kind === 'wall-added' && openCells.length > 0) {
      const i = openCells.splice(Math.floor(rng() * openCells.length), 1)[0];
      ops.push({ kind, x: i % width, y: Math.floor(i / width), value: 1 });
    } else if (kind === 'wall-removed' && wallCells.length > 0) {
      const i = wallCells.splice(Math.floor(rng() * wallCells.length), 1)[0];
      ops.push({ kind, x: i % width, y: Math.floor(i / width), value: 0 });
    } else if (kind === 'path-revealed') {
      // reveal a random open cell (marks it as newly opened route)
      const pool = openCells.length > 0 ? openCells : wallCells;
      if (pool.length === 0) continue;
      const i = pool[Math.floor(rng() * pool.length)];
      ops.push({ kind, x: i % width, y: Math.floor(i / width), value: 1 });
    } else if (kind === 'hazard-toggled') {
      const pool = openCells.length > 0 ? openCells : wallCells;
      if (pool.length === 0) continue;
      const i = pool[Math.floor(rng() * pool.length)];
      const cur = state.hazards[i];
      ops.push({ kind, x: i % width, y: Math.floor(i / width), value: cur === 1 ? 0 : 1 });
    }
  }
  return ops;
}

/** Apply a diff to a grid state, returning the new state plus changed/revealed cells. */
export function applyDiff(state: GridState, ops: DiffOp[]): DiffResult {
  const grid = new Uint8Array(state.grid);
  const hazards = new Uint8Array(state.hazards);
  const changed: Pos[] = [];
  const revealed: Pos[] = [];
  const seen = new Set<number>();

  for (const op of ops) {
    if (!inBounds(state, op.x, op.y)) continue;
    const i = idx(state, op.x, op.y);
    if (op.kind === 'wall-added' || op.kind === 'wall-removed') {
      const newVal = op.kind === 'wall-added' ? 1 : 0;
      if (grid[i] !== newVal) {
        grid[i] = newVal;
        if (!seen.has(i)) { seen.add(i); changed.push({ x: op.x, y: op.y }); }
      }
    } else if (op.kind === 'hazard-toggled') {
      const newVal = op.value;
      if (hazards[i] !== newVal) {
        hazards[i] = newVal;
        if (!seen.has(i)) { seen.add(i); changed.push({ x: op.x, y: op.y }); }
      }
    } else if (op.kind === 'path-revealed') {
      if (!seen.has(i)) { seen.add(i); revealed.push({ x: op.x, y: op.y }); }
    }
  }

  const next: GridState = { ...state, grid, hazards };
  return { state: next, ops, changed, revealed };
}

/** Convenience: generate + apply in one call. */
export function applyGeneratedDiff(state: GridState, seed: number, turn: number, maxOps = 3): DiffResult {
  const ops = generateDiff(state, seed, turn, maxOps);
  return applyDiff(state, ops);
}
