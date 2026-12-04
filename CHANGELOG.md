# Changelog

## 0.1.0

Initial release.

- Procedural maze generation with seeded RNG and difficulty target
- Diff engine: wall added/removed, path revealed, hazard toggled per turn
- Hidden-path reveal with fog-of-war state
- Forced rerouting when the current path is invalidated
- Adaptive difficulty from time, wrong turns, dead ends, path length, and reroutes
- BFS/A* hint solver
- Score, streak, and reroute-count HUD with seed/restart controls
- Pure `src/core` logic separated from DOM UI for plugin wrapping
