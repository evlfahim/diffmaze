import { generateMaze } from '../core/maze';
import { createGrid } from '../core/grid';
import { createFog, revealAround, applyDiffFog } from '../core/state';
import { generateDiff } from '../core/diff';
import { moveReroute, pathToEnd } from '../core/reroute';
import { computeDifficulty } from '../core/difficulty';
import { getHint } from '../core/solver';
import { draw } from './render';
import type { FogState } from '../core/state';
import type { Pos } from '../core/grid';

interface FeedEntry {
  id: number;
  text: string;
  kind: 'diff' | 'reroute' | 'info' | 'win';
}

interface GameState {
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
  startTime: number;
  elapsedMs: number;
  won: boolean;
  feed: FeedEntry[];
  lastChanged: Pos[];
  lastRevealed: Pos[];
  hintPath: Pos[] | null;
  hintVisible: boolean;
}

const MAX_FEED = 8;
let feedId = 0;

function freshGame(seed: number, difficulty: number): GameState {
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
    startTime: Date.now(),
    elapsedMs: 0,
    won: false,
    feed: [],
    lastChanged: [],
    lastRevealed: [],
    hintPath: null,
    hintVisible: false,
  };
}

function pushFeed(g: GameState, text: string, kind: FeedEntry['kind']): void {
  g.feed.unshift({ id: ++feedId, text, kind });
  if (g.feed.length > MAX_FEED) g.feed.length = MAX_FEED;
}

function elapsed(g: GameState): number {
  return g.won ? g.elapsedMs : Date.now() - g.startTime;
}

function metrics(g: GameState) {
  const path = pathToEnd(g.fog.grid);
  return {
    elapsedMs: elapsed(g),
    wrongTurns: g.wrongTurns,
    deadEnds: g.deadEnds,
    pathLength: path === null ? null : path.length,
    reroutes: g.reroutes,
    moves: g.fog.grid.moves,
  };
}

function render(root: HTMLElement, g: GameState): void {
  const grid = g.fog.grid;
  const diff = computeDifficulty(metrics(g));
  const hint = g.hintVisible ? getHint(grid) : null;
  const hintPath = hint && hint.reachable ? hint.path : null;

  root.innerHTML = `
    <main class="app">
      <header class="topbar">
        <h1>DiffMaze</h1>
        <div class="controls">
          <label class="seed">Seed
            <input id="seed-input" type="number" value="${g.seed}" />
          </label>
          <button id="restart-btn">Restart</button>
          <button id="diff-btn">Apply diff</button>
          <button id="hint-btn">${g.hintVisible ? 'Hide hint' : 'Hint'}</button>
        </div>
      </header>

      <section class="hud">
        <div class="stat"><span class="label">Moves</span><span class="value">${grid.moves}</span></div>
        <div class="stat"><span class="label">Streak</span><span class="value">${g.streak}</span></div>
        <div class="stat"><span class="label">Reroutes</span><span class="value">${g.reroutes}</span></div>
        <div class="stat"><span class="label">Time</span><span class="value">${formatTime(elapsed(g))}</span></div>
        <div class="stat"><span class="label">Difficulty</span><span class="value">L${diff.level} ${diff.label}</span></div>
        <div class="stat"><span class="label">Score</span><span class="value">${diff.score}</span></div>
      </section>

      ${g.rerouteRequired ? `<div class="banner reroute">Reroute required — choose a new route!</div>` : ''}
      ${g.won ? `<div class="banner win">You reached the exit!</div>` : ''}

      <div class="board-wrap">
        <canvas id="board"></canvas>
      </div>

      <div class="dpad">
        <button data-dx="0" data-dy="-1" aria-label="Up">▲</button>
        <button data-dx="-1" data-dy="0" aria-label="Left">◀</button>
        <button data-dx="1" data-dy="0" aria-label="Right">▶</button>
        <button data-dx="0" data-dy="1" aria-label="Down">▼</button>
      </div>

      <section class="feed">
        <h2>Diff feed</h2>
        <ul>
          ${g.feed.map((e) => `<li class="${e.kind}">${escapeHtml(e.text)}</li>`).join('')}
          ${g.feed.length === 0 ? '<li class="info">No diffs yet — press "Apply diff" or move.</li>' : ''}
        </ul>
      </section>
    </main>
  `;

  const canvas = root.querySelector<HTMLCanvasElement>('#board');
  if (canvas) draw(canvas, g.fog, { hintPath, lastChanged: g.lastChanged, lastRevealed: g.lastRevealed });

  const seedInput = root.querySelector<HTMLInputElement>('#seed-input');
  seedInput?.addEventListener('change', () => {
    const v = parseInt(seedInput.value, 10);
    if (!isNaN(v)) {
      const fresh = freshGame(v >>> 0, g.difficulty);
      fresh.feed = [{ id: ++feedId, text: `New run seeded with ${v >>> 0}`, kind: 'info' }];
      Object.assign(g, fresh);
      render(root, g);
    }
  });
  root.querySelector('#restart-btn')?.addEventListener('click', () => {
    const fresh = freshGame(g.seed, g.difficulty);
    fresh.feed = [{ id: ++feedId, text: 'Run restarted', kind: 'info' }];
    Object.assign(g, fresh);
    render(root, g);
  });
  root.querySelector('#diff-btn')?.addEventListener('click', () => applyDiffNow(root, g));
  root.querySelector('#hint-btn')?.addEventListener('click', () => {
    g.hintVisible = !g.hintVisible;
    render(root, g);
  });
  root.querySelectorAll<HTMLButtonElement>('.dpad button').forEach((btn) => {
    btn.addEventListener('click', () => doMove(root, g, parseInt(btn.dataset.dx!, 10), parseInt(btn.dataset.dy!, 10)));
  });
}

function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function doMove(root: HTMLElement, g: GameState, dx: number, dy: number): void {
  if (g.won) return;
  const res = moveReroute(g.fog.grid, dx, dy, g.rerouteRequired, g.reroutes);
  if (!res.ok) {
    g.wrongTurns++;
    g.streak = 0;
    if (res.reason === 'reroute') pushFeed(g, 'Move rejected: no route to exit', 'reroute');
    else pushFeed(g, `Blocked (${res.reason})`, 'info');
    g.fog = { grid: res.state, revealed: g.fog.revealed };
    render(root, g);
    return;
  }
  // successful move: reveal fog around the new player position
  const nextFog: FogState = { grid: res.state, revealed: new Uint8Array(g.fog.revealed) };
  revealAround(nextFog, 1);
  g.fog = nextFog;
  g.rerouteRequired = res.rerouteRequired;
  g.reroutes = res.reroutes;
  g.streak++;
  g.bestStreak = Math.max(g.bestStreak, g.streak);
  if (g.rerouteRequired) {
    g.deadEnds++;
    pushFeed(g, 'Path blocked — reroute required', 'reroute');
  }
  if (res.state.won) {
    g.won = true;
    g.elapsedMs = Date.now() - g.startTime;
    pushFeed(g, 'Reached the exit!', 'win');
  }
  g.lastChanged = [];
  g.lastRevealed = [];
  render(root, g);
}

function applyDiffNow(root: HTMLElement, g: GameState): void {
  if (g.won) return;
  g.turn++;
  const ops = generateDiff(g.fog.grid, g.seed, g.turn, 3);
  const fogRes = applyDiffFog(g.fog, ops);
  g.fog = fogRes.fog;
  g.lastChanged = fogRes.changed;
  g.lastRevealed = fogRes.revealed;
  g.rerouteRequired = pathToEnd(fogRes.fog.grid) === null;
  g.reroutes = g.reroutes; // reroutes only increment on successful reroute moves
  const opText = ops.map((o) => `${o.kind}@${o.x},${o.y}`).join(' ');
  pushFeed(g, `Diff #${g.turn}: ${opText || 'no ops'}`, 'diff');
  if (g.rerouteRequired) {
    g.deadEnds++;
    pushFeed(g, 'Path blocked — reroute required', 'reroute');
  }
  render(root, g);
}

export function initApp(root: HTMLElement): void {
  const g = freshGame(Math.floor(Math.random() * 100000), 3);
  pushFeed(g, 'Run started — find the exit', 'info');
  render(root, g);

  window.addEventListener('keydown', (e) => {
    const map: Record<string, [number, number]> = {
      ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
      ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
      ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
      ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
    };
    const dir = map[e.key];
    if (dir) {
      e.preventDefault();
      doMove(root, g, dir[0], dir[1]);
    } else if (e.key === 'h' || e.key === 'H') {
      g.hintVisible = !g.hintVisible;
      render(root, g);
    } else if (e.key === 'r' || e.key === 'R') {
      const fresh = freshGame(g.seed, g.difficulty);
      fresh.feed = [{ id: ++feedId, text: 'Run restarted', kind: 'info' }];
      Object.assign(g, fresh);
      render(root, g);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      applyDiffNow(root, g);
    }
  });

  // Auto-apply a diff every 12 seconds to keep the maze "living"
  setInterval(() => {
    if (!g.won) applyDiffNow(root, g);
  }, 12000);
}
