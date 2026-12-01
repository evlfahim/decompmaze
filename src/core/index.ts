export interface Point { x: number; y: number }

export interface MapMeta {
  name: string;
  width: number;
  height: number;
  gridLock: boolean;
  diagonals: boolean;
  wrap: boolean;
}

export function parseMap(json: string): ParsedMap {
  const data = JSON.parse(json);
  if (!data || typeof data !== 'object') throw new Error('map must be an object');
  const width = Number(data.width), height = Number(data.height);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1)
    throw new Error('map width/height must be positive integers');
  const tiles: string[] = Array.isArray(data.tiles) ? data.tiles.map(String) : [];
  if (tiles.length > 0) {
    if (tiles.length !== height) throw new Error('tiles row count must equal height');
    for (const row of tiles) if (row.length !== width) throw new Error('each tile row must equal width');
  }
  return {
    name: typeof data.name === 'string' ? data.name : 'untitled',
    width, height,
    gridLock: data.gridLock !== false,
    diagonals: data.diagonals === true,
    wrap: data.wrap === true,
    tileset: typeof data.tileset === 'string' ? data.tileset : undefined,
    tiles,
  };
}

export function generateMaze(meta: MapMeta & { tiles?: string[] }, seed: number): Point[] {
  const rng = mulberry32(seed);
  const tiles = meta.tiles && meta.tiles.length ? meta.tiles : null;
  const W = meta.width, H = meta.height;
  const isOpen = (x: number, y: number) => {
    if (!tiles) return true;
    const ch = tiles[y]?.[x];
    return ch !== undefined && ch !== '#';
  };
  let start: Point | null = null, end: Point | null = null;
  if (tiles) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = tiles[y][x];
      if (ch === 'S') start = { x, y };
      if (ch === 'E') end = { x, y };
    }
  }
  if (!start) { for (let y = 0; y < H && !start; y++) for (let x = 0; x < W && !start; x++) if (isOpen(x, y)) start = { x, y }; }
  if (!end) { for (let y = H - 1; y >= 0 && !end; y--) for (let x = W - 1; x >= 0 && !end; x--) if (isOpen(x, y)) end = { x, y }; }
  if (!start || !end) return start ? [start] : [];

  // neighbors come from step() itself, so the reference path obeys exactly the same
  // grid-lock, diagonal, wrap, solid-tile and corner-cutting rules as the player
  const key = (x: number, y: number) => x + ',' + y;
  const neighbors = (p: Point): Point[] => {
    const out: Point[] = [];
    const found = new Set<string>();
    for (const dir of DIRECTIONS) {
      const np = step(meta, p, dir);
      if (np.x === p.x && np.y === p.y) continue;
      const k = key(np.x, np.y);
      if (found.has(k)) continue;
      found.add(k);
      out.push(np);
    }
    return out;
  };

  // seeded randomized BFS: shortest path under the movement rules, seeded shuffle of neighbor order
  const prev = new Map<string, string>();
  const seen = new Set([key(start.x, start.y)]);
  const queue: Point[] = [start];
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur.x === end.x && cur.y === end.y) break;
    const options = neighbors(cur).filter(p => !seen.has(key(p.x, p.y)));
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    for (const next of options) {
      seen.add(key(next.x, next.y));
      prev.set(key(next.x, next.y), key(cur.x, cur.y));
      queue.push(next);
    }
  }
  // unreachable end: return only the start rather than an invalid [start, end] jump
  if (!seen.has(key(end.x, end.y))) return [start];
  const path: Point[] = [];
  let cur: string | undefined = key(end.x, end.y);
  while (cur) {
    const [x, y] = cur.split(',').map(Number);
    path.push({ x, y });
    cur = prev.get(cur);
  }
  path.reverse();
  return path;
}

function mulberry32(a: number) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Direction = 'up'|'down'|'left'|'right'|'up-left'|'up-right'|'down-left'|'down-right';

export const DIRECTIONS: readonly Direction[] = [
  'right', 'left', 'down', 'up', 'down-right', 'up-right', 'down-left', 'up-left',
];

export function step(meta: MapMeta & { tiles?: string[] }, pos: Point, dir: Direction): Point {
  const d: Record<string, Point> = {
    up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
    'up-left': { x: -1, y: -1 }, 'up-right': { x: 1, y: -1 }, 'down-left': { x: -1, y: 1 }, 'down-right': { x: 1, y: 1 },
  };
  const delta = d[dir];
  if (!delta) throw new Error('unknown direction');
  const diag = delta.x !== 0 && delta.y !== 0;
  // grid lock: movement locked to grid axes; diagonals only when unlocked and enabled
  if (diag && (meta.gridLock || !meta.diagonals)) return { ...pos };
  let nx = pos.x + delta.x, ny = pos.y + delta.y;
  if (meta.wrap) {
    nx = (nx + meta.width) % meta.width;
    ny = (ny + meta.height) % meta.height;
  } else {
    nx = Math.max(0, Math.min(meta.width - 1, nx));
    ny = Math.max(0, Math.min(meta.height - 1, ny));
  }
  const tiles = meta.tiles;
  if (tiles && tiles.length) {
    const solid = (x: number, y: number) => {
      const ch = tiles[y]?.[x];
      return ch === undefined || ch === '#';
    };
    if (solid(nx, ny)) return { ...pos };
    if (diag) {
      // no corner cutting: block only when both orthogonal neighbors are solid
      if (solid(nx, pos.y) && solid(pos.x, ny)) return { ...pos };
    }
  }
  return { x: nx, y: ny };
}

export interface ScoreBreakdown {
  accuracy: number;      // positional match ratio vs reference (0..1)
  match: number;         // number of positions matching reference
  pathLength: number;
  referenceLength: number;
  efficiency: number;    // referenceLength / pathLength (0..1), 1 = no extra steps
  finalMatch: boolean;   // whether the final position matches the reference end
}

export function scoreRunDetailed(path: Point[], reference: Point[]): ScoreBreakdown {
  if (reference.length === 0) return { accuracy: 0, match: 0, pathLength: path.length, referenceLength: 0, efficiency: 0, finalMatch: false };
  let match = 0;
  const n = Math.min(path.length, reference.length);
  for (let i = 0; i < n; i++) if (path[i].x === reference[i].x && path[i].y === reference[i].y) match++;
  const accuracy = match / reference.length;
  const efficiency = path.length === 0 ? 0 : Math.min(1, reference.length / path.length);
  const finalMatch = path.length > 0 && reference.length > 0 &&
    path[path.length - 1].x === reference[reference.length - 1].x &&
    path[path.length - 1].y === reference[reference.length - 1].y;
  return { accuracy, match, pathLength: path.length, referenceLength: reference.length, efficiency, finalMatch };
}

export function scoreRun(path: Point[], reference: Point[]): number {
  const d = scoreRunDetailed(path, reference);
  if (d.referenceLength === 0) return 0;
  // weighted: positional accuracy dominates, efficiency and final match add up to 0.2
  const finalBonus = d.finalMatch ? 0.1 : 0;
  const effBonus = 0.1 * d.efficiency;
  return Math.min(1, d.accuracy * 0.8 + effBonus + finalBonus);
}

export function renderManifest(): { name: string; version: string; exports: string[] } {
  return { name: 'decompmaze-core', version: '0.1.0', exports: ['parseMap', 'parseTileset', 'generateMaze', 'step', 'scoreRun', 'scoreRunDetailed', 'renderManifest', 'tileIndexFor', 'exportRun', 'parseRun', 'resolveAssetUrl'] };
}

export interface TilesetManifest {
  name: string;
  image: string;
  tileSize: number;
  columns: number;
  palette: string[];
  tiles: { id: number; name: string }[];
}

export interface ParsedMap extends MapMeta {
  tileset?: string;
  tiles: string[];
}

export function parseTileset(json: string): TilesetManifest {
  const data = JSON.parse(json);
  if (!data || typeof data !== 'object') throw new Error('tileset must be an object');
  if (typeof data.name !== 'string' || !data.name) throw new Error('tileset name required');
  const tileSize = Number(data.tileSize);
  if (!Number.isInteger(tileSize) || tileSize < 1) throw new Error('tileSize must be a positive integer');
  const columns = Number(data.columns);
  if (!Number.isInteger(columns) || columns < 1) throw new Error('columns must be a positive integer');
  if (!Array.isArray(data.palette)) throw new Error('palette must be an array');
  if (!Array.isArray(data.tiles)) throw new Error('tiles must be an array');
  const tiles = data.tiles.map((t: { id?: unknown; name?: unknown }) => {
    const id = Number(t.id);
    if (!Number.isInteger(id)) throw new Error('tile id must be an integer');
    if (typeof t.name !== 'string') throw new Error('tile name required');
    return { id, name: t.name };
  });
  return {
    name: data.name,
    image: typeof data.image === 'string' ? data.image : '',
    tileSize, columns,
    palette: data.palette.map(String),
    tiles,
  };
}

// Pure tile-index mapping (tileset tile IDs): '#'->1 wall, 'S'->3 start, 'E'->4 end, else floor->2
export function tileIndexFor(ch: string): number {
  if (ch === '#') return 1;
  if (ch === 'S') return 3;
  if (ch === 'E') return 4;
  return 2;
}

export interface RunRecord {
  mapId: string;
  seed: number;
  path: Point[];
  score: number;
  finalMatch: boolean;
  steps: number;
  timestamp: string;
}

export function exportRun(run: RunRecord): string {
  return JSON.stringify(run, null, 2);
}

export function parseRun(json: string): RunRecord {
  const data = JSON.parse(json);
  if (!data || typeof data !== 'object') throw new Error('run must be an object');
  if (typeof data.mapId !== 'string' || !data.mapId) throw new Error('run mapId required');
  if (!Number.isInteger(data.seed)) throw new Error('run seed must be an integer');
  if (!Array.isArray(data.path)) throw new Error('run path must be an array');
  const path = data.path.map((p: { x?: unknown; y?: unknown } | null) => {
    const x = Number(p?.x), y = Number(p?.y);
    if (!Number.isInteger(x) || !Number.isInteger(y)) throw new Error('run path point must have integer x/y');
    return { x, y };
  });
  return {
    mapId: data.mapId,
    seed: data.seed,
    path,
    score: Number(data.score) || 0,
    finalMatch: data.finalMatch === true,
    steps: Number.isInteger(data.steps) ? data.steps : Math.max(0, path.length - 1),
    timestamp: typeof data.timestamp === 'string' ? data.timestamp : '',
  };
}

// Resolve an asset path (map/tileset/image) against a base URL.
// Absolute paths ("/x") are rebased onto baseUrl; relative paths are joined.
export function resolveAssetUrl(baseUrl: string, path: string): string {
  const raw = (baseUrl ?? '').trim();
  const base = raw.replace(/\/+$/, '');
  const p = (path ?? '').replace(/^\/+/, '');
  if (!p) return raw || './';
  if (raw === '/') return '/' + p;
  if (/^(https?:)?\/\//.test(path) || /^data:/.test(path) || /^blob:/.test(path)) return path;
  return base ? `${base}/${p}` : p;
}
