import { generateMaze } from './maze';
import { createGrid } from './grid';
import type { GridState, Pos } from './grid';
import { createFog, revealAround, applyDiffFog } from './state';
import type { FogState } from './state';
import { generateDiff } from './diff';
import type { DiffOp } from './diff';
import { moveReroute, pathToEnd } from './reroute';
import { computeDifficulty } from './difficulty';
import type { DifficultyResult } from './difficulty';
import { getHint as solverHint } from './solver';
import type { Hint } from './solver';

/**
 * DiffMaze core facade.
 *
 * Pure TypeScript, no DOM. All game rules live here; the UI layer renders
 * state and forwards input. Time is injected by the caller (elapsedMs) so the
 * core stays deterministic and testable.
 */

export interface GameState {
  seed: number;
  difficulty: number;
  fog: FogState;
  turn: number;
  rerouteRequired: boolean;
  reroutes: number;
  wrongTurns: number;
  deadEnds: number;
  streak: number;
  bestStreak: number;
  won: boolean;
  lastChanged: Pos[];
  lastRevealed: Pos[];
}

export interface MoveOutcome {
  state: GameState;
  ok: boolean;
  reason?: 'bounds' | 'wall' | 'won' | 'reroute';
  revealed: Pos[];
}

export interface DiffOutcome {
  state: GameState;
  ops: DiffOp[];
  changed: Pos[];
  revealed: Pos[];
}

export interface GameStats {
  moves: number;
  streak: number;
  bestStreak: number;
  reroutes: number;
  wrongTurns: number;
  deadEnds: number;
  turn: number;
  pathLength: number | null;
  won: boolean;
  difficulty: DifficultyResult;
}

export function createGame(seed: number, difficulty = 3): GameState {
  const maze = generateMaze({ seed, difficulty });
  const grid = createGrid(maze);
  const fog = createFog(grid);
  return {
    seed,
    difficulty,
    fog,
    turn: 0,
    rerouteRequired: false,
    reroutes: 0,
    wrongTurns: 0,
    deadEnds: 0,
    streak: 0,
    bestStreak: 0,
    won: false,
    lastChanged: [],
    lastRevealed: [],
  };
}

/** Move the player. Applies fog reveal, reroute rules, streak and win detection. */
export function move(g: GameState, dx: number, dy: number): MoveOutcome {
  if (g.won) return { state: g, ok: false, reason: 'won', revealed: [] };
  const res = moveReroute(g.fog.grid, dx, dy, g.rerouteRequired, g.reroutes);
  if (!res.ok) {
    const next: GameState = {
      ...g,
      fog: { grid: res.state, revealed: g.fog.revealed },
      wrongTurns: g.wrongTurns + 1,
      streak: 0,
      lastChanged: [],
      lastRevealed: [],
    };
    return { state: next, ok: false, reason: res.reason, revealed: [] };
  }
  const nextFog: FogState = { grid: res.state, revealed: new Uint8Array(g.fog.revealed) };
  const revealed = revealAround(nextFog, 1);
  const won = res.state.won;
  const next: GameState = {
    ...g,
    fog: nextFog,
    rerouteRequired: res.rerouteRequired,
    reroutes: res.reroutes,
    streak: g.streak + 1,
    bestStreak: Math.max(g.bestStreak, g.streak + 1),
    won,
    deadEnds: g.deadEnds + (res.rerouteRequired && !won ? 1 : 0),
    lastChanged: [],
    lastRevealed: [],
  };
  return { state: next, ok: true, revealed };
}

/** Generate and apply a diff. Reveals newly opened corridors and recomputes reroute. */
export function applyDiff(g: GameState, maxOps = 3): DiffOutcome {
  if (g.won) return { state: g, ops: [], changed: [], revealed: [] };
  const turn = g.turn + 1;
  const ops = generateDiff(g.fog.grid, g.seed, turn, maxOps);
  const fogRes = applyDiffFog(g.fog, ops);
  const rerouteRequired = pathToEnd(fogRes.fog.grid) === null;
  const next: GameState = {
    ...g,
    turn,
    fog: fogRes.fog,
    rerouteRequired,
    deadEnds: g.deadEnds + (rerouteRequired ? 1 : 0),
    lastChanged: fogRes.changed,
    lastRevealed: fogRes.revealed,
  };
  return { state: next, ops, changed: fogRes.changed, revealed: fogRes.revealed };
}

/** Hint via BFS/A*. */
export function getHint(g: GameState, algorithm: 'bfs' | 'astar' = 'astar'): Hint {
  return solverHint(g.fog.grid, algorithm);
}

/** Stats snapshot. elapsedMs is injected by the caller. */
export function getStats(g: GameState, elapsedMs: number): GameStats {
  const path = pathToEnd(g.fog.grid);
  const pathLength = path === null ? null : path.length;
  const difficulty = computeDifficulty({
    elapsedMs,
    wrongTurns: g.wrongTurns,
    deadEnds: g.deadEnds,
    pathLength,
    reroutes: g.reroutes,
    moves: g.fog.grid.moves,
  });
  return {
    moves: g.fog.grid.moves,
    streak: g.streak,
    bestStreak: g.bestStreak,
    reroutes: g.reroutes,
    wrongTurns: g.wrongTurns,
    deadEnds: g.deadEnds,
    turn: g.turn,
    pathLength,
    won: g.won,
    difficulty,
  };
}

export type { GridState, FogState, Pos, DiffOp, Hint, DifficultyResult };
