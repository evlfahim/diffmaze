/**
 * Adaptive difficulty.
 *
 * Combines time on the clock, wrong turns, dead ends, remaining path length and
 * reroutes into a 0..100 difficulty score and a 1..5 level. Pure and deterministic.
 */

export interface DifficultyMetrics {
  /** Milliseconds elapsed since the run started. */
  elapsedMs: number;
  /** Number of blocked/wrong moves (wall/bounds/reroute rejections). */
  wrongTurns: number;
  /** Number of times the player hit a dead end (no route to end). */
  deadEnds: number;
  /** Current BFS path length to the end (cells), or null/Infinity when unreachable. */
  pathLength: number | null;
  /** Number of forced reroutes completed. */
  reroutes: number;
  /** Total successful moves. */
  moves: number;
}

export interface DifficultyResult {
  /** 0..100 */
  score: number;
  /** 1 (easy) .. 5 (extreme) */
  level: number;
  label: 'easy' | 'normal' | 'hard' | 'expert' | 'extreme';
  /** Per-factor contributions, for debugging/UI. */
  factors: {
    time: number;
    wrongTurns: number;
    deadEnds: number;
    pathLength: number;
    reroutes: number;
  };
}

export const DIFFICULTY_THRESHOLDS = [25, 45, 65, 85] as const; // level boundaries

export const FACTOR_CAPS = {
  time: 30,
  pathLength: 30,
  wrongTurns: 24,
  deadEnds: 24,
  reroutes: 24,
} as const;

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function computeDifficulty(m: DifficultyMetrics): DifficultyResult {
  const time = clamp((m.elapsedMs / 1000) * 2, 0, FACTOR_CAPS.time);
  const wrongTurns = clamp(m.wrongTurns * 6, 0, FACTOR_CAPS.wrongTurns);
  const deadEnds = clamp(m.deadEnds * 8, 0, FACTOR_CAPS.deadEnds);
  const reroutes = clamp(m.reroutes * 7, 0, FACTOR_CAPS.reroutes);
  const pathLen = m.pathLength === null || !isFinite(m.pathLength) ? 30 : clamp(m.pathLength * 1.5, 0, FACTOR_CAPS.pathLength);

  const score = Math.round(clamp(time + wrongTurns + deadEnds + reroutes + pathLen, 0, 100));

  let level = 1;
  for (const t of DIFFICULTY_THRESHOLDS) if (score >= t) level++;
  level = clamp(level, 1, 5);

  const label = (['easy', 'normal', 'hard', 'expert', 'extreme'] as const)[level - 1];

  return {
    score,
    level,
    label,
    factors: {
      time: Math.round(time),
      wrongTurns: Math.round(wrongTurns),
      deadEnds: Math.round(deadEnds),
      pathLength: Math.round(pathLen),
      reroutes: Math.round(reroutes),
    },
  };
}

/** Suggest a grid size (odd, >= 5) for a target level. */
export function suggestedGridSize(level: number): number {
  const base = [9, 11, 13, 15, 17];
  const idx = clamp(level, 1, 5) - 1;
  return base[idx];
}
