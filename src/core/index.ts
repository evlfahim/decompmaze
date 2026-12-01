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

export function generateMaze(meta: MapMeta, seed: number): Point[] {
  // deterministic stub: returns a straight path from (0,0) to (w-1,h-1)
  void seed;
  const path: Point[] = [];
  let x = 0, y = 0;
  path.push({ x, y });
  while (x < meta.width - 1 || y < meta.height - 1) {
    if (x < meta.width - 1) x++;
    else y++;
    path.push({ x, y });
  }
  return path;
}

export function step(meta: MapMeta, pos: Point, dir: 'up'|'down'|'left'|'right'|'up-left'|'up-right'|'down-left'|'down-right'): Point {
  const d: Record<string, Point> = {
    up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
    'up-left': { x: -1, y: -1 }, 'up-right': { x: 1, y: -1 }, 'down-left': { x: -1, y: 1 }, 'down-right': { x: 1, y: 1 },
  };
  const delta = d[dir];
  if (!delta) throw new Error('unknown direction');
  const diag = delta.x !== 0 && delta.y !== 0;
  if (diag && !meta.diagonals) return { ...pos };
  let nx = pos.x + delta.x, ny = pos.y + delta.y;
  if (meta.wrap) {
    nx = (nx + meta.width) % meta.width;
    ny = (ny + meta.height) % meta.height;
  } else {
    nx = Math.max(0, Math.min(meta.width - 1, nx));
    ny = Math.max(0, Math.min(meta.height - 1, ny));
  }
  return { x: nx, y: ny };
}

export function scoreRun(path: Point[], reference: Point[]): number {
  if (reference.length === 0) return 0;
  let match = 0;
  const n = Math.min(path.length, reference.length);
  for (let i = 0; i < n; i++) if (path[i].x === reference[i].x && path[i].y === reference[i].y) match++;
  return match / reference.length;
}

export function renderManifest(): { name: string; version: string; exports: string[] } {
  return { name: 'decompmaze-core', version: '0.1.0', exports: ['parseMap', 'parseTileset', 'generateMaze', 'step', 'scoreRun', 'renderManifest'] };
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
  const tiles = data.tiles.map((t: any) => {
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
