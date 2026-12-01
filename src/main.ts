import { parseMap, parseTileset, generateMaze, step, scoreRun, scoreRunDetailed, renderManifest } from './core';
import type { ParsedMap, Point } from './core';
import { drawMaze, loadTilesetImage } from './ui/render';

const app = document.querySelector<HTMLDivElement>('#app')!;

interface GameState {
  map: ParsedMap;
  reference: Point[];
  player: Point;
  path: Point[];
  tileset: any;
  image: HTMLImageElement | null;
}

let state: GameState | null = null;

function findStart(map: ParsedMap): Point {
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (map.tiles[y]?.[x] === 'S') return { x, y };
  }
  return { x: 0, y: 0 };
}

function render() {
  if (!state) return;
  const canvas = document.querySelector<HTMLCanvasElement>('#maze')!;
  drawMaze(canvas, state.map, state.tileset, state.image, {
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
    <span>tileset: ${state.map.tileset ?? 'none'}</span>`;
  const status = document.querySelector<HTMLElement>('#status')!;
  status.textContent = breakdown.finalMatch ? 'Reached the end tile!' : 'Use arrow keys / WASD or the D-pad to move.';
}

function move(dir: 'up'|'down'|'left'|'right'|'up-left'|'up-right'|'down-left'|'down-right') {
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

const keyMap: Record<string, string> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  W: 'up', S: 'down', A: 'left', D: 'right',
  q: 'up-left', e: 'up-right', z: 'down-left', c: 'down-right',
  Q: 'up-left', E: 'up-right', Z: 'down-left', C: 'down-right',
};

function bindControls() {
  document.addEventListener('keydown', (e) => {
    const dir = keyMap[e.key];
    if (dir) { e.preventDefault(); move(dir as any); return; }
    if (e.key === 'r' || e.key === 'R') { e.preventDefault(); reset(); }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-dir]').forEach(btn => {
    btn.addEventListener('click', () => move(btn.dataset.dir as any));
  });
  document.querySelector<HTMLButtonElement>('#reset')?.addEventListener('click', reset);
}

async function main() {
  const mapRes = await fetch('/maps/sample.json');
  const mapJson = await mapRes.json();
  const map = parseMap(JSON.stringify(mapJson));
  let tileset = null;
  let image: HTMLImageElement | null = null;
  if (map.tileset) {
    try {
      const tsRes = await fetch(`/tilesets/${map.tileset}.json`);
      tileset = parseTileset(await tsRes.text());
      if (tileset.image) image = await loadTilesetImage(tileset.image);
    } catch (e) {
      console.warn('tileset load failed, using palette fallback', e);
    }
  }
  const reference = generateMaze(map, 1);
  const manifest = renderManifest();
  const start = findStart(map);

  state = { map, reference, player: start, path: [{ ...start }], tileset, image };

  app.innerHTML = `
    <main>
      <h1>DecompMaze</h1>
      <div id="meta" class="meta" aria-label="Source-port metadata"></div>
      <canvas id="maze" role="img" aria-label="Decompiled maze ${map.name}"></canvas>
      <div id="hud" class="hud" aria-live="polite" aria-label="Accuracy HUD"></div>
      <p id="status" class="status" role="status"></p>
      <div class="controls" role="group" aria-label="Movement controls">
        <button data-dir="up" aria-label="Move up">▲</button>
        <button data-dir="left" aria-label="Move left">◀</button>
        <button data-dir="down" aria-label="Move down">▼</button>
        <button data-dir="right" aria-label="Move right">▶</button>
        <button id="reset" aria-label="Reset run">Reset</button>
      </div>
      <p class="hint">Arrow keys / WASD move · Q/E/Z/C diagonals · R reset · ${manifest.exports.length} core exports</p>
    </main>`;

  bindControls();
  render();
}

main().catch(err => {
  app.innerHTML = `<main><h1>DecompMaze</h1><p>Error: ${err.message}</p></main>`;
});
