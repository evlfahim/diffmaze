import type { FogState } from '../core/state';
import type { Pos } from '../core/grid';

export interface RenderOptions {
  /** Hint path cells (excluding player). */
  hintPath?: Pos[] | null;
  /** Cells changed by the last diff (highlight). */
  lastChanged?: Pos[] | null;
  /** Cells newly revealed by the last diff. */
  lastRevealed?: Pos[] | null;
}

const COLORS = {
  fog: '#0b0f1a',
  wall: '#2a3350',
  open: '#1a2236',
  revealedOpen: '#232d47',
  revealedWall: '#3a4668',
  hazard: '#ff5d5d',
  start: '#3ddc84',
  end: '#ffd166',
  player: '#4cc9f0',
  hint: 'rgba(76, 201, 240, 0.35)',
  changed: 'rgba(255, 209, 102, 0.45)',
  revealed: 'rgba(61, 220, 132, 0.35)',
};

export function draw(canvas: HTMLCanvasElement, fog: FogState, opts: RenderOptions = {}): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { grid, revealed } = fog;
  const { width, height } = grid;

  const dpr = window.devicePixelRatio || 1;
  const cssSize = Math.min(window.innerWidth - 32, 560);
  const cell = Math.floor(cssSize / Math.max(width, height));
  const w = cell * width;
  const h = cell * height;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const hintSet = new Set((opts.hintPath ?? []).map((p) => p.y * width + p.x));
  const changedSet = new Set((opts.lastChanged ?? []).map((p) => p.y * width + p.x));
  const revealedSet = new Set((opts.lastRevealed ?? []).map((p) => p.y * width + p.x));

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const isRevealed = revealed[i] === 1;
      const isWall = grid.grid[i] === 1;
      const px = x * cell;
      const py = y * cell;

      if (!isRevealed) {
        ctx.fillStyle = COLORS.fog;
      } else if (isWall) {
        ctx.fillStyle = COLORS.revealedWall;
      } else {
        ctx.fillStyle = COLORS.revealedOpen;
      }
      ctx.fillRect(px, py, cell, cell);

      if (isRevealed) {
        if (changedSet.has(i)) {
          ctx.fillStyle = COLORS.changed;
          ctx.fillRect(px, py, cell, cell);
        }
        if (revealedSet.has(i)) {
          ctx.fillStyle = COLORS.revealed;
          ctx.fillRect(px, py, cell, cell);
        }
        if (hintSet.has(i)) {
          ctx.fillStyle = COLORS.hint;
          ctx.fillRect(px + cell * 0.25, py + cell * 0.25, cell * 0.5, cell * 0.5);
        }
        if (!isWall && grid.hazards[i] === 1) {
          ctx.fillStyle = COLORS.hazard;
          ctx.beginPath();
          ctx.arc(px + cell / 2, py + cell / 2, cell * 0.22, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Start / end markers
  const drawMarker = (x: number, y: number, color: string, label: string) => {
    const isRevealed = revealed[y * width + x] === 1;
    if (!isRevealed) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x * cell + cell / 2, y * cell + cell / 2, cell * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f1420';
    ctx.font = `bold ${Math.max(8, cell * 0.4)}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x * cell + cell / 2, y * cell + cell / 2);
  };
  drawMarker(grid.start.x, grid.start.y, COLORS.start, 'S');
  drawMarker(grid.end.x, grid.end.y, COLORS.end, 'E');

  // Player
  const { x: px, y: py } = grid.player;
  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.arc(px * cell + cell / 2, py * cell + cell / 2, cell * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f1420';
  ctx.lineWidth = 2;
  ctx.stroke();
}
