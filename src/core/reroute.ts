import type { GridState, Pos } from './grid';
import { idx, inBounds, move } from './grid';
import type { DiffOp } from './diff';
import { applyDiff } from './diff';

/** BFS path from player to end; returns list of cells (excluding player, including end) or null. */
export function pathToEnd(state: GridState): Pos[] | null {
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
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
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
  const path: Pos[] = [];
  let cur = endIdx;
  while (cur !== -1 && cur !== startIdx) {
    path.push({ x: cur % width, y: Math.floor(cur / width) });
    cur = prev[cur];
  }
  return path.reverse();
}

/** True when the player has no route to the end (current path blocked). */
export function isRerouteRequired(state: GridState): boolean {
  return pathToEnd(state) === null;
}

export interface RerouteResult {
  state: GridState;
  ok: boolean;
  reason?: 'bounds' | 'wall' | 'won' | 'reroute';
  rerouteRequired: boolean;
  reroutes: number;
}

/**
 * Move the player. When a reroute is required, the move is only accepted if it
 * keeps the player with a valid route to the end; otherwise the move is rejected
 * and the reroute stays required.
 */
export function moveReroute(state: GridState, dx: number, dy: number, rerouteRequired: boolean, reroutes: number): RerouteResult {
  const res = move(state, dx, dy);
  if (!res.ok) {
    return { state: res.state, ok: false, reason: res.reason, rerouteRequired, reroutes };
  }
  if (rerouteRequired) {
    if (pathToEnd(res.state) === null) {
      // Move leads to a dead end: reject it, keep the reroute required.
      return { state: { ...state, blocked: state.blocked + 1 }, ok: false, reason: 'reroute', rerouteRequired: true, reroutes };
    }
    return { state: res.state, ok: true, rerouteRequired: false, reroutes: reroutes + 1 };
  }
  const blocked = pathToEnd(res.state) === null;
  return { state: res.state, ok: true, rerouteRequired: blocked, reroutes };
}

/** Apply a diff and recompute whether a reroute is now required. */
export function applyDiffReroute(
  state: GridState,
  ops: DiffOp[],
  reroutes: number,
): { state: GridState; changed: Pos[]; revealed: Pos[]; rerouteRequired: boolean; reroutes: number } {
  const res = applyDiff(state, ops);
  const rerouteRequired = pathToEnd(res.state) === null;
  return { state: res.state, changed: res.changed, revealed: res.revealed, rerouteRequired, reroutes };
}
