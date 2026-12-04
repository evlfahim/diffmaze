# DiffMaze

> A browser maze where every level is a living diff: changes to the grid reveal hidden paths, close routes, and force the player to reroute in real time.

Task: DiffMaze: browser maze where diffs reveal hidden paths and force rerouting; better than generic mazes by making change the mechanic #game #web _(idea from Jarvis)_

## Why it is better than what exists
- Ajver/DifficultMaze: simple static maze with no change mechanic
- AnshG09/Dynamic-Difficulty-Maze: adaptive difficulty but no visible diff/reroute concept
- KulrajbirS/Maze-Traversal-Game-using-different-Data-Structures: data-structure showcase without gameplay
- UCSD-Optics-Maze-Educational-Games/DiffractionDecoder: educational but not maze-change driven
- gh-ramz/Maze-games-with-different-classic-AI-algorithms: AI solvers without player-facing change events
- tobygameac/Automatic-Generation-of-Game-Maps-with-Specific-Difficulty: difficulty generation without dynamic rerouting

## Features
- Procedural maze generation with seeded RNG and difficulty target
- Diff engine: each turn applies a small grid diff (wall added/removed, path revealed, hazard toggled)
- Hidden path reveal: diffs expose fog-of-war corridors and mark newly opened routes
- Forced rerouting: when the current path is invalidated, player must choose a new route or lose time
- Adaptive difficulty from time, wrong turns, dead ends, path length, and reroutes
- Classic AI solver (BFS/A*) as hint and validation baseline
- Score, streak, and reroute-count HUD with restart/seed controls
- Pure core logic separated from DOM UI for plugin wrapping

## Stack
TypeScript + Vite + plain HTML/CSS, Node test runner (vitest), no paid services

## Becoming a plugin
Core in src/core (pure TypeScript, no DOM): export createGame, applyDiff, move, getHint, getStats. UI in src/ui imports the core. To wrap as a plugin, publish src/core as an ESM package and provide a thin adapter (browser, Electron, or game engine) that renders state and forwards input; keep rendering and input outside the core.

## Steps
- [ ] 1. Scaffold project: npm create vite@latest . -- --template vanilla-ts; add vitest and scripts for dev/test/build
- [ ] 2. Add seeded RNG and maze generator in src/core/maze.ts; unit test deterministic generation for fixed seed
- [ ] 3. Implement grid model and movement rules in src/core/grid.ts; unit test bounds, walls, and win detection
- [ ] 4. Implement diff engine in src/core/diff.ts: generate wall/path/hazard changes, apply them, and return changed cells plus revealed cells
- [ ] 5. Add hidden-path reveal and fog-of-war state in src/core/state.ts; unit test that diffs reveal only newly opened corridors
- [ ] 6. Implement forced rerouting: when current path is blocked, mark reroute required and require a valid next move
- [ ] 7. Add adaptive difficulty in src/core/difficulty.ts from time, wrong turns, dead ends, path length, and reroutes; unit test thresholds
- [ ] 8. Add BFS/A* hint solver in src/core/solver.ts; unit test hint validity against current grid
- [ ] 9. Build browser UI in src/ui: canvas/grid renderer, HUD, seed/restart controls, diff event feed, and keyboard/touch input
- [ ] 10. Wire UI to core through a small adapter in src/ui/app.ts; keep all game rules in src/core
- [ ] 11. Add integration tests for a full seeded run: generate, move, apply diff, reroute, solve
- [ ] 12. Write README.md with how to run locally, how to test, how to build, and how to turn the core into a plugin
