# DiffMaze

A browser maze where every level is a living diff: changes to the grid reveal hidden paths, close routes, and force the player to reroute in real time.

![DiffMaze screenshot](docs/screenshots/diffmaze.png)

## Why it is better

| Project | What it does | What it lacks |
| --- | --- | --- |
| Ajver/DifficultMaze | Simple static maze | No change mechanic |
| AnshG09/Dynamic-Difficulty-Maze | Adaptive difficulty | No visible diff / reroute concept |
| KulrajbirS/Maze-Traversal-Game-using-different-Data-Structures | Data-structure showcase | No gameplay |
| UCSD-Optics-Maze-Educational-Games/DiffractionDecoder | Educational maze | Not change-driven |
| gh-ramz/Maze-games-with-different-classic-AI-algorithms | AI solvers | No player-facing change events |
| tobygameac/Automatic-Generation-of-Game-Maps-with-Specific-Difficulty | Difficulty generation | No dynamic rerouting |

DiffMaze makes **change the mechanic**: every turn applies a small grid diff (wall added/removed, path revealed, hazard toggled), so the maze you planned around is never the maze you finish.

## Features

- Procedural maze generation with seeded RNG and difficulty target
- Diff engine: each turn applies a small grid diff (wall added/removed, path revealed, hazard toggled)
- Hidden-path reveal: diffs expose fog-of-war corridors and mark newly opened routes
- Forced rerouting: when the current path is invalidated, the player must choose a new route
- Adaptive difficulty from time, wrong turns, dead ends, path length, and reroutes
- BFS/A* hint solver as hint and validation baseline
- Score, streak, and reroute-count HUD with seed/restart controls
- Pure core logic separated from DOM UI for plugin wrapping

## Install and run

```bash
npm install
npm run dev
```

Then open the printed local URL (default `http://localhost:5173`).

Controls: arrow keys / WASD to move, `H` to toggle hint, `R` to restart, `Space` to apply a diff, touch d-pad on mobile.

## Tests

```bash
npm test
```

Vitest suite: unit tests for maze/grid/diff/state/reroute/difficulty/solver/game plus integration tests for a full seeded run.

## Build

```bash
npm run build
```

Type-checks with `tsc` and bundles with Vite into `dist/`. Preview with `npm run preview`.

## Project layout

```
src/core/   Pure TypeScript game logic (no DOM)
src/ui/     Browser UI: canvas renderer and app wiring
src/main.ts Entry point
test/       Vitest unit and integration tests
```

## Plugin

The core in `src/core/` is pure TypeScript with no DOM dependencies. To wrap it as a plugin:

1. Publish `src/core` as an ESM package (e.g. via `tsup`/`tsc` with an `exports` map).
2. Provide a thin adapter (browser, Electron, or game engine) that renders `GameState` and forwards input (`move`, `applyDiff`, `getHint`, `getStats`), injecting elapsed time into `getStats`.
3. Keep rendering and input outside the core — all rules live in `src/core`.

```ts
import { createGame, move, applyDiff, getHint, getStats } from './core/game';

let game = createGame(seed, difficulty);
const { state, ok } = move(game, dx, dy);
game = state;
const { state: g2, ops, changed, revealed } = applyDiff(game);
const hint = getHint(game, 'astar');
const stats = getStats(game, elapsedMs);
```

All functions are pure: they return new state objects and never mutate their inputs.
