import type { GridState, Pos } from './grid';
import { idx, inBounds } from './grid';

export interface Hint {
  /** Next step direction (dx, dy) toward the end. */
  dx: number;
  dy: number;
  /** Full path from player to end (excluding player, including end). */
  path: Pos[];
  /** 'bfs' or 'astar'. */
  algorithm: 'bfs' | 'astar';
  /** True when no route exists. */
  reachable: boolean;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

function reconstruct(prev: Int32Array, startIdx: number, endIdx: number, width: number): Pos[] {
  const path: Pos[] = [];
  let cur = endIdx;
  while (cur !== -1 && cur !== startIdx) {
    path.push({ x: cur % width, y: Math.floor(cur / width) });
    cur = prev[cur];
  }
  return path.reverse();
}

/** BFS shortest path (uniform cost). */
export function bfsPath(state: GridState): Pos[] | null {
  const { width, height } = state;
  const startIdx = idx(state, state.player.x, state.player.y);
  const endIdx = idx(state, state.end.x, state.end.y);
  if (startIdx === endIdx) return [];
  const prev = new Int32Array(width * height).fill(-1);
  const seen = new Uint8Array(width * height);
  const queue: number[] = [startIdx];
  seen[startIdx] = 1;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === endIdx) break;
    const cx = cur % width;
    const cy = Math.floor(cur / width);
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!inBounds(state, nx, ny)) continue;
      const ni = idx(state, nx, ny);
      if (seen[ni] || state.grid[ni] !== 0) continue;
      seen[ni] = 1;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  if (!seen[endIdx]) return null;
  return reconstruct(prev, startIdx, endIdx, width);
}

/** A* with Manhattan heuristic (admissible for uniform-cost grid). */
export function astarPath(state: GridState): Pos[] | null {
  const { width, height } = state;
  const startIdx = idx(state, state.player.x, state.player.y);
  const endIdx = idx(state, state.end.x, state.end.y);
  if (startIdx === endIdx) return [];
  const ex = state.end.x;
  const ey = state.end.y;
  const g = new Float64Array(width * height).fill(Infinity);
  const f = new Float64Array(width * height).fill(Infinity);
  const prev = new Int32Array(width * height).fill(-1);
  const closed = new Uint8Array(width * height);
  g[startIdx] = 0;
  f[startIdx] = Math.abs(state.player.x - ex) + Math.abs(state.player.y - ey);
  // Simple binary-heap-free priority via array (grids are small).
  const open: number[] = [startIdx];
  while (open.length > 0) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[best]]) best = i;
    const cur = open.splice(best, 1)[0];
    if (closed[cur]) continue;
    closed[cur] = 1;
    if (cur === endIdx) return reconstruct(prev, startIdx, endIdx, width);
    const cx = cur % width;
    const cy = Math.floor(cur / width);
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!inBounds(state, nx, ny)) continue;
      const ni = idx(state, nx, ny);
      if (closed[ni] || state.grid[ni] !== 0) continue;
      const tentative = g[cur] + 1;
      if (tentative < g[ni]) {
        g[ni] = tentative;
        f[ni] = tentative + Math.abs(nx - ex) + Math.abs(ny - ey);
        prev[ni] = cur;
        if (!open.includes(ni)) open.push(ni);
      }
    }
  }
  return null;
}

/** Get a hint: next step + full path. Uses A* by default (falls back to BFS). */
export function getHint(state: GridState, algorithm: 'bfs' | 'astar' = 'astar'): Hint {
  const path = algorithm === 'bfs' ? bfsPath(state) : astarPath(state);
  if (path === null) {
    return { dx: 0, dy: 0, path: [], algorithm, reachable: false };
  }
  if (path.length === 0) {
    return { dx: 0, dy: 0, path: [], algorithm, reachable: true };
  }
  const next = path[0];
  return {
    dx: next.x - state.player.x,
    dy: next.y - state.player.y,
    path,
    algorithm,
    reachable: true,
  };
}
