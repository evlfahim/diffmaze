import type { Maze } from './maze';

export interface Pos {
  x: number;
  y: number;
}

export interface GridState {
  width: number;
  height: number;
  /** 1 = wall, 0 = open. */
  grid: Uint8Array;
  /** 1 = hazard, 0 = none. */
  hazards: Uint8Array;
  start: Pos;
  end: Pos;
  player: Pos;
  /** Number of successful moves. */
  moves: number;
  /** Number of blocked attempts. */
  blocked: number;
  /** True once the player reaches the end cell. */
  won: boolean;
}

export type MoveResult =
  | { ok: true; state: GridState }
  | { ok: false; reason: 'bounds' | 'wall' | 'won'; state: GridState };

export function idx(state: { width: number }, x: number, y: number): number {
  return y * state.width + x;
}

export function inBounds(state: { width: number; height: number }, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < state.width && y < state.height;
}

export function isOpenCell(state: { width: number; height: number; grid: Uint8Array }, x: number, y: number): boolean {
  if (!inBounds(state, x, y)) return false;
  return state.grid[idx(state, x, y)] === 0;
}

export function createGrid(maze: Maze): GridState {
  return {
    width: maze.width,
    height: maze.height,
    grid: new Uint8Array(maze.grid),
    hazards: new Uint8Array(maze.width * maze.height),
    start: { ...maze.start },
    end: { ...maze.end },
    player: { ...maze.start },
    moves: 0,
    blocked: 0,
    won: false,
  };
}

export function isWin(state: GridState): boolean {
  return state.player.x === state.end.x && state.player.y === state.end.y;
}

export function move(state: GridState, dx: number, dy: number): MoveResult {
  if (state.won) return { ok: false, reason: 'won', state };
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  if (!inBounds(state, nx, ny)) {
    return { ok: false, reason: 'bounds', state: { ...state, blocked: state.blocked + 1 } };
  }
  if (state.grid[idx(state, nx, ny)] !== 0) {
    return { ok: false, reason: 'wall', state: { ...state, blocked: state.blocked + 1 } };
  }
  const player = { x: nx, y: ny };
  const won = player.x === state.end.x && player.y === state.end.y;
  return {
    ok: true,
    state: { ...state, player, moves: state.moves + 1, won },
  };
}

export function moveUp(s: GridState): MoveResult { return move(s, 0, -1); }
export function moveDown(s: GridState): MoveResult { return move(s, 0, 1); }
export function moveLeft(s: GridState): MoveResult { return move(s, -1, 0); }
export function moveRight(s: GridState): MoveResult { return move(s, 1, 0); }
