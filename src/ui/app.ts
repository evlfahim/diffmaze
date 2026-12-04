import { createGame, move, applyDiff, getHint, getStats } from '../core/game';
import type { GameState } from '../core/game';
import { draw } from './render';

interface FeedEntry {
  id: number;
  text: string;
  kind: 'diff' | 'reroute' | 'info' | 'win';
}

interface UiState {
  game: GameState;
  startTime: number;
  elapsedMs: number;
  hintVisible: boolean;
  feed: FeedEntry[];
}

const MAX_FEED = 8;
let feedId = 0;

function pushFeed(u: UiState, text: string, kind: FeedEntry['kind']): void {
  u.feed.unshift({ id: ++feedId, text, kind });
  if (u.feed.length > MAX_FEED) u.feed.length = MAX_FEED;
}

function elapsed(u: UiState): number {
  return u.game.won ? u.elapsedMs : Date.now() - u.startTime;
}

function freshUi(seed: number, difficulty: number): UiState {
  return {
    game: createGame(seed, difficulty),
    startTime: Date.now(),
    elapsedMs: 0,
    hintVisible: false,
    feed: [],
  };
}

function render(root: HTMLElement, u: UiState): void {
  const g = u.game;
  const stats = getStats(g, elapsed(u));
  const hint = u.hintVisible ? getHint(g) : null;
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
          <button id="hint-btn">${u.hintVisible ? 'Hide hint' : 'Hint'}</button>
        </div>
      </header>

      <section class="hud">
        <div class="stat"><span class="label">Moves</span><span class="value">${stats.moves}</span></div>
        <div class="stat"><span class="label">Streak</span><span class="value">${stats.streak}</span></div>
        <div class="stat"><span class="label">Reroutes</span><span class="value">${stats.reroutes}</span></div>
        <div class="stat"><span class="label">Time</span><span class="value">${formatTime(elapsed(u))}</span></div>
        <div class="stat"><span class="label">Difficulty</span><span class="value">L${stats.difficulty.level} ${stats.difficulty.label}</span></div>
        <div class="stat"><span class="label">Score</span><span class="value">${stats.difficulty.score}</span></div>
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
          ${u.feed.map((e) => `<li class="${e.kind}">${escapeHtml(e.text)}</li>`).join('')}
          ${u.feed.length === 0 ? '<li class="info">No diffs yet — press "Apply diff" or move.</li>' : ''}
        </ul>
      </section>
    </main>
  `;

  const canvas = root.querySelector<HTMLCanvasElement>('#board');
  if (canvas) draw(canvas, g.fog, { hintPath, lastChanged: g.lastChanged, lastRevealed: g.lastRevealed });

  root.querySelector<HTMLInputElement>('#seed-input')?.addEventListener('change', (e) => {
    const v = parseInt((e.target as HTMLInputElement).value, 10);
    if (!isNaN(v)) {
      const fresh = freshUi(v >>> 0, g.difficulty);
      pushFeed(fresh, `New run seeded with ${v >>> 0}`, 'info');
      Object.assign(u, fresh);
      render(root, u);
    }
  });
  root.querySelector('#restart-btn')?.addEventListener('click', () => restart(root, u));
  root.querySelector('#diff-btn')?.addEventListener('click', () => applyDiffNow(root, u));
  root.querySelector('#hint-btn')?.addEventListener('click', () => {
    u.hintVisible = !u.hintVisible;
    render(root, u);
  });
  root.querySelectorAll<HTMLButtonElement>('.dpad button').forEach((btn) => {
    btn.addEventListener('click', () => doMove(root, u, parseInt(btn.dataset.dx!, 10), parseInt(btn.dataset.dy!, 10)));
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

function restart(root: HTMLElement, u: UiState): void {
  const fresh = freshUi(u.game.seed, u.game.difficulty);
  pushFeed(fresh, 'Run restarted', 'info');
  Object.assign(u, fresh);
  render(root, u);
}

function doMove(root: HTMLElement, u: UiState, dx: number, dy: number): void {
  if (u.game.won) return;
  const before = u.game;
  const outcome = move(before, dx, dy);
  u.game = outcome.state;
  if (!outcome.ok) {
    if (outcome.reason === 'reroute') pushFeed(u, 'Move rejected: no route to exit', 'reroute');
    else pushFeed(u, `Blocked (${outcome.reason})`, 'info');
    render(root, u);
    return;
  }
  if (u.game.rerouteRequired && !u.game.won) pushFeed(u, 'Path blocked — reroute required', 'reroute');
  if (u.game.won) {
    u.elapsedMs = Date.now() - u.startTime;
    pushFeed(u, 'Reached the exit!', 'win');
  }
  render(root, u);
}

function applyDiffNow(root: HTMLElement, u: UiState): void {
  if (u.game.won) return;
  const outcome = applyDiff(u.game, 3);
  u.game = outcome.state;
  const opText = outcome.ops.map((o) => `${o.kind}@${o.x},${o.y}`).join(' ');
  pushFeed(u, `Diff #${u.game.turn}: ${opText || 'no ops'}`, 'diff');
  if (u.game.rerouteRequired) pushFeed(u, 'Path blocked — reroute required', 'reroute');
  render(root, u);
}

export function initApp(root: HTMLElement): void {
  const u = freshUi(Math.floor(Math.random() * 100000), 3);
  pushFeed(u, 'Run started — find the exit', 'info');
  render(root, u);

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
      doMove(root, u, dir[0], dir[1]);
    } else if (e.key === 'h' || e.key === 'H') {
      u.hintVisible = !u.hintVisible;
      render(root, u);
    } else if (e.key === 'r' || e.key === 'R') {
      restart(root, u);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      applyDiffNow(root, u);
    }
  });

  setInterval(() => {
    if (!u.game.won) applyDiffNow(root, u);
  }, 12000);
}
