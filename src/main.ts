import { parseMap, parseTileset, generateMaze, step, scoreRun, scoreRunDetailed, renderManifest, exportRun, resolveAssetUrl } from './core';
import type { ParsedMap, Point, RunRecord } from './core';
import { drawMaze, loadTilesetImage } from './ui/render';

interface MapEntry { id: string; name: string; file: string }

interface GameState {
  mapId: string;
  map: ParsedMap;
  seed: number;
  reference: Point[];
  player: Point;
  path: Point[];
  tileset: import('./core').TilesetManifest | null;
  image: HTMLImageElement | null;
}

const BASE = (import.meta.env?.BASE_URL as string | undefined) ?? '/';

let state: GameState | null = null;
let maps: MapEntry[] = [];

function findStart(map: ParsedMap): Point {
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (map.tiles[y]?.[x] === 'S') return { x, y };
  }
  return { x: 0, y: 0 };
}

function render() {
  if (!state) return;
  const canvasEl = document.querySelector<HTMLCanvasElement>('#maze')!;
  drawMaze(canvasEl, state.map, state.tileset, state.image, {
    showPath: true, path: state.reference, showPlayer: true, player: state.player,
  });
  const breakdown = scoreRunDetailed(state.path, state.reference);
  const accuracy = scoreRun(state.path, state.reference);
  const hud = document.querySelector<HTMLElement>('#hud')!;
  hud.innerHTML = `
    <dl class="hud-grid">
      <div><dt>Accuracy</dt><dd>${(accuracy * 100).toFixed(1)}%</dd></div>
      <div><dt>Match</dt><dd>${breakdown.match}/${breakdown.referenceLength}</dd></div>
      <div><dt>Efficiency</dt><dd>${(breakdown.efficiency * 100).toFixed(1)}%</dd></div>
      <div><dt>Steps</dt><dd>${state.path.length - 1}</dd></div>
      <div><dt>Final</dt><dd>${breakdown.finalMatch ? '✓ reached' : '—'}</dd></div>
    </dl>`;
  const meta = document.querySelector<HTMLElement>('#meta')!;
  meta.innerHTML = `
    <span>Map: <strong>${state.map.name}</strong></span>
    <span>${state.map.width}×${state.map.height}</span>
    <span>gridLock: ${state.map.gridLock ? 'on' : 'off'}</span>
    <span>diagonals: ${state.map.diagonals ? 'on' : 'off'}</span>
    <span>wrap: ${state.map.wrap ? 'on' : 'off'}</span>
    <span>tileset: ${state.map.tileset ?? 'none'}</span>
    <span>seed: ${state.seed}</span>`;
  const status = document.querySelector<HTMLElement>('#status')!;
  const msg = breakdown.finalMatch ? 'Reached the end tile!' : 'Use arrow keys / WASD or the D-pad to move.';
  status.textContent = msg;
  const canvasEl2 = document.querySelector<HTMLCanvasElement>('#maze')!;
  canvasEl2.setAttribute('aria-label', `Decompiled maze: ${state.map.name}, ${state.map.width} by ${state.map.height}. Player at column ${state.player.x + 1}, row ${state.player.y + 1}.`);
  const sr = document.querySelector<HTMLElement>('#sr-status')!;
  sr.textContent = `Moved to column ${state.player.x + 1}, row ${state.player.y + 1}. ${msg}`;
}

function move(dir: Parameters<typeof step>[2]) {
  if (!state) return;
  const next = step(state.map, state.player, dir);
  if (next.x !== state.player.x || next.y !== state.player.y) {
    state.player = next;
    state.path.push({ ...next });
    render();
  }
}

function reset() {
  if (!state) return;
  state.player = findStart(state.map);
  state.path = [{ ...state.player }];
  render();
}

function replay() {
  if (!state) return;
  // seeded replay: re-run the reference path deterministically from the start
  state.player = findStart(state.map);
  state.path = [{ ...state.player }];
  for (const p of state.reference.slice(1)) {
    state.player = { ...p };
    state.path.push({ ...p });
  }
  render();
}

function exportRunNow() {
  if (!state) return;
  const breakdown = scoreRunDetailed(state.path, state.reference);
  const run: RunRecord = {
    mapId: state.mapId,
    seed: state.seed,
    path: state.path.map(p => ({ ...p })),
    score: scoreRun(state.path, state.reference),
    finalMatch: breakdown.finalMatch,
    steps: state.path.length - 1,
    timestamp: new Date().toISOString(),
  };
  const blob = new Blob([exportRun(run)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `decompmaze-${state.mapId}-${state.seed}.json`;
  a.click();
  URL.revokeObjectURL(url);
  const status = document.querySelector<HTMLElement>('#status')!;
  status.textContent = 'Run exported.';
}

const keyMap: Record<string, string> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  W: 'up', S: 'down', A: 'left', D: 'right',
  q: 'up-left', e: 'up-right', z: 'down-left', c: 'down-right',
  Q: 'up-left', E: 'up-right', Z: 'down-left', C: 'down-right',
};

function bindControls() {
  document.addEventListener('keydown', (e) => {
    const dir = keyMap[e.key] as Parameters<typeof step>[2] | undefined;
    if (dir) { e.preventDefault(); move(dir); return; }
    if (e.key === 'r' || e.key === 'R') { e.preventDefault(); reset(); }
    if (e.key === 'p' || e.key === 'P') { e.preventDefault(); replay(); }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-dir]').forEach(btn => {
    btn.addEventListener('click', () => move(btn.dataset.dir as Parameters<typeof step>[2]));
  });
  document.querySelector<HTMLButtonElement>('#reset')?.addEventListener('click', reset);
  document.querySelector<HTMLButtonElement>('#replay')?.addEventListener('click', replay);
  document.querySelector<HTMLButtonElement>('#export')?.addEventListener('click', exportRunNow);
  document.querySelector<HTMLSelectElement>('#map-picker')?.addEventListener('change', (e) => {
    const id = (e.target as HTMLSelectElement).value;
    loadMap(id);
  });
  document.querySelector<HTMLInputElement>('#seed')?.addEventListener('change', (e) => {
    const seed = Number((e.target as HTMLInputElement).value);
    if (state && Number.isInteger(seed)) loadMap(state.mapId, seed);
  });
}

async function loadMap(mapId: string, seed = 1) {
  const entry = maps.find(m => m.id === mapId);
  if (!entry) return;
  const res = await fetch(resolveAssetUrl(BASE, `maps/${entry.file}`));
  const map = parseMap(await res.text());
  let tileset = null;
  let image: HTMLImageElement | null = null;
  if (map.tileset) {
    try {
      const tsRes = await fetch(resolveAssetUrl(BASE, `tilesets/${map.tileset}.json`));
      tileset = parseTileset(await tsRes.text());
      if (tileset.image) image = await loadTilesetImage(resolveAssetUrl(BASE, tileset.image));
    } catch {
      console.warn('tileset load failed, using palette fallback');
    }
  }
  const reference = generateMaze(map, seed);
  const start = findStart(map);
  state = { mapId, map, seed, reference, player: start, path: [{ ...start }], tileset, image };
  const picker = document.querySelector<HTMLSelectElement>('#map-picker');
  if (picker) picker.value = mapId;
  const seedInput = document.querySelector<HTMLInputElement>('#seed');
  if (seedInput) seedInput.value = String(seed);
  render();
}

async function main() {
  const app = document.querySelector<HTMLDivElement>('#app')!;
  try {
    const res = await fetch(resolveAssetUrl(BASE, 'maps/index.json'));
    maps = await res.json();
  } catch {
    maps = [{ id: 'sample', name: 'Sample Decompiled', file: 'sample.json' }];
  }
  const manifest = renderManifest();

  app.innerHTML = `
    <main>
      <h1>DecompMaze</h1>
      <div class="picker-row">
        <label for="map-picker">Map</label>
        <select id="map-picker" aria-label="Select map">
          ${maps.map(m => `<option value="${m.id}">${m.name}</option>`).join('')}
        </select>
        <label for="seed">Seed</label>
        <input id="seed" type="number" value="1" min="0" aria-label="Maze seed" />
      </div>
      <div id="meta" class="meta" aria-label="Source-port metadata"></div>
      <canvas id="maze" role="img" aria-label="Decompiled maze" aria-describedby="meta status" tabindex="0"></canvas>
      <p id="sr-status" class="sr-only" role="status" aria-live="polite"></p>
      <div id="hud" class="hud" aria-live="polite" aria-label="Accuracy HUD"></div>
      <p id="status" class="status" role="status"></p>
      <div class="controls" role="group" aria-label="Movement controls">
        <button data-dir="up" aria-label="Move up">▲</button>
        <button data-dir="left" aria-label="Move left">◀</button>
        <button data-dir="down" aria-label="Move down">▼</button>
        <button data-dir="right" aria-label="Move right">▶</button>
        <button id="reset" aria-label="Reset run">Reset</button>
        <button id="replay" aria-label="Replay reference path">Replay</button>
        <button id="export" aria-label="Export run as JSON">Export</button>
      </div>
      <p class="hint">Arrow keys / WASD move · Q/E/Z/C diagonals · R reset · P replay · ${manifest.exports.length} core exports</p>
    </main>`;

  bindControls();
  await loadMap(maps[0]?.id ?? 'sample', 1);
}

main().catch(err => {
  const app = document.querySelector<HTMLDivElement>('#app')!;
  app.innerHTML = `<main><h1>DecompMaze</h1><p>Error: ${err.message}</p></main>`;
});
