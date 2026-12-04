import { createRng } from './rng';

export interface Maze {
  /** Odd width/height in grid cells (walls included). */
  width: number;
  height: number;
  /** 1 = wall, 0 = open cell. */
  grid: Uint8Array;
  start: { x: number; y: number };
  end: { x: number; y: number };
  seed: number;
}

export interface MazeOptions {
  seed: number;
  /** Difficulty 1..5; maps to grid size. */
  difficulty?: number;
}

/** Grid size for a difficulty level (odd dimensions). */
export function sizeForDifficulty(difficulty: number): { width: number; height: number } {
  const d = Math.max(1, Math.min(5, Math.round(difficulty)));
  const side = 5 + d * 2; // 7..15
  return { width: side, height: side };
}

export function generateMaze(opts: MazeOptions): Maze {
  const seed = opts.seed >>> 0;
  const { width, height } = sizeForDifficulty(opts.difficulty ?? 3);
  const rng = createRng(seed);
  const grid = new Uint8Array(width * height).fill(1);
  const idx = (x: number, y: number) => y * width + x;

  // Recursive backtracker over odd cells
  const stack: Array<[number, number]> = [[1, 1]];
  grid[idx(1, 1)] = 0;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]] as const;

  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const options: Array<[number, number, number, number]> = [];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && grid[idx(nx, ny)] === 1) {
        options.push([nx, ny, cx + dx / 2, cy + dy / 2]);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [nx, ny, wx, wy] = options[Math.floor(rng() * options.length)];
    grid[idx(wx, wy)] = 0;
    grid[idx(nx, ny)] = 0;
    stack.push([nx, ny]);
  }

  const start = { x: 1, y: 1 };
  const end = { x: width - 2, y: height - 2 };
  grid[idx(start.x, start.y)] = 0;
  grid[idx(end.x, end.y)] = 0;

  return { width, height, grid, start, end, seed };
}

export function isOpen(maze: Maze, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= maze.width || y >= maze.height) return false;
  return maze.grid[y * maze.width + x] === 0;
}

/** BFS path from start to end; returns list of cells or null if unreachable. */
export function mazePath(maze: Maze): Array<{ x: number; y: number }> | null {
  const { width, height } = maze;
  const prev = new Int32Array(width * height).fill(-1);
  const seen = new Uint8Array(width * height);
  const queue: number[] = [maze.start.y * width + maze.start.x];
  seen[queue[0]] = 1;
  const idx = (x: number, y: number) => y * width + x;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === idx(maze.end.x, maze.end.y)) break;
    const cx = cur % width;
    const cy = Math.floor(cur / width);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const ni = idx(nx, ny);
      if (seen[ni] || maze.grid[ni] !== 0) continue;
      seen[ni] = 1;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  const endIdx = idx(maze.end.x, maze.end.y);
  if (!seen[endIdx]) return null;
  const path: Array<{ x: number; y: number }> = [];
  let cur = endIdx;
  while (cur !== -1) {
    path.push({ x: cur % width, y: Math.floor(cur / width) });
    if (cur === idx(maze.start.x, maze.start.y)) break;
    cur = prev[cur];
  }
  return path.reverse();
}
