# DiffMaze

A browser maze where every level is a living diff: changes to the grid reveal hidden paths, close routes, and force the player to reroute in real time.

## How it works

- Procedural maze generation with a seeded RNG and difficulty target (`src/core/maze.ts`, `src/core/rng.ts`).
- A diff engine applies small grid changes each turn — wall added/removed, path revealed, hazard toggled (`src/core/diff.ts`).
- Hidden-path reveal: diffs expose fog-of-war corridors and mark newly opened routes (`src/core/state.ts`).
- Forced rerouting: when the current path is invalidated, the player must choose a new route (`src/core/reroute.ts`).
- Adaptive difficulty from time, wrong turns, dead ends, path length, and reroutes (`src/core/difficulty.ts`).
- BFS/A* hint solver as a hint and validation baseline (`src/core/solver.ts`).
- Score, streak, and reroute-count HUD with seed/restart controls (`src/ui/`).

## Run locally

```bash
npm install
npm run dev
```

Then open the printed local URL (default `http://localhost:5173`).

Controls: arrow keys / WASD to move, `H` to toggle hint, `R` to restart, `Space` to apply a diff, touch d-pad on mobile.

## Test

```bash
npm test
```

Runs the vitest suite (unit tests for maze/grid/diff/state/reroute/difficulty/solver/game plus integration tests for a full seeded run).

## Build

```bash
npm run build
```

Type-checks with `tsc` and bundles with Vite into `dist/`. Preview the production build with `npm run preview`.

## Project layout

```
src/core/   Pure TypeScript game logic (no DOM): maze, grid, diff, state, reroute, difficulty, solver, game facade
src/ui/     Browser UI: canvas renderer (render.ts) and app wiring (app.ts)
src/main.ts Entry point that mounts the UI
test/       Vitest unit and integration tests
```

## Turning the core into a plugin

The core in `src/core/` is pure TypeScript with no DOM dependencies. To wrap it as a plugin:

1. Publish `src/core` as an ESM package (e.g. via `tsup`/`tsc` with an `exports` map pointing at the compiled `game.ts` and sibling modules).
2. Provide a thin adapter (browser, Electron, or game engine) that:
   - renders `GameState` (grid, fog, player, hazards, hint path, diff highlights),
   - forwards input (`move`, `applyDiff`, `getHint`, `getStats`),
   - injects elapsed time into `getStats` (the core never reads the clock).
3. Keep rendering and input outside the core — all rules live in `src/core`.

### Core API (`src/core/game.ts`)

```ts
import { createGame, move, applyDiff, getHint, getStats } from './core/game';

let game = createGame(seed, difficulty);
const { state, ok, revealed } = move(game, dx, dy);
game = state;
const { state: g2, ops, changed, revealed: r2 } = applyDiff(game);
const hint = getHint(game, 'astar'); // { next, path, reachable }
const stats = getStats(game, elapsedMs);
```

All functions are pure: they return new state objects and never mutate their inputs.
