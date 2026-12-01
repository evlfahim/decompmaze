// Plugin wrapper around the pure decompmaze core.
// The core (src/core) stays DOM-free; this file is the only DOM-touching entry.
import {
  parseMap, parseTileset, generateMaze, step, scoreRun, scoreRunDetailed,
  renderManifest, resolveAssetUrl,
} from './core';
import type { ParsedMap, Point, RunRecord, TilesetManifest } from './core';
import { drawMaze, loadTilesetImage } from './ui/render';

export interface PluginMapEntry { id: string; name: string; file: string }

export interface PluginEvents {
  onMove?: (pos: Point, path: Point[]) => void;
  onReset?: () => void;
  onReplay?: () => void;
  onExport?: (run: RunRecord) => void;
  onError?: (err: unknown) => void;
}

export interface PluginOptions {
  maps?: PluginMapEntry[];
  mapId?: string;
  seed?: number;
  events?: PluginEvents;
  fetchImpl?: (url: string) => Promise<{ text(): Promise<string>; json(): Promise<unknown> }>;
  baseUrl?: string;
}

export interface PluginState {
  mapId: string;
  seed: number;
  player: Point;
  path: Point[];
  reference: Point[];
  score: number;
  finalMatch: boolean;
}

export interface PluginInstance {
  ready: Promise<void>;
  destroy(): void;
  move(dir: string): void;
  reset(): void;
  replay(): void;
  exportRun(): RunRecord;
  getState(): PluginState;
}

const DEFAULT_MAPS: PluginMapEntry[] = [{ id: 'sample', name: 'Sample Decompiled', file: 'sample.json' }];

function findStart(map: ParsedMap): Point {
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (map.tiles[y]?.[x] === 'S') return { x, y };
  }
  return { x: 0, y: 0 };
}

export function init(container: HTMLElement, options: PluginOptions = {}): PluginInstance {
  const events = options.events ?? {};
  const maps = options.maps ?? DEFAULT_MAPS;
  const fetchImpl = options.fetchImpl ?? ((url: string) => fetch(url));
  const baseUrl = options.baseUrl ?? '';
  const seed = options.seed ?? 1;
  const mapId = options.mapId ?? maps[0]?.id ?? 'sample';

  let state: {
    map: ParsedMap;
    reference: Point[];
    player: Point;
    path: Point[];
    tileset: TilesetManifest | null;
    image: HTMLImageElement | null;
  } | null = null;
  let destroyed = false;

  container.innerHTML = `
    <div class="decompmaze">
      <h2 class="decompmaze-title">DecompMaze</h2>
      <div class="decompmaze-meta" aria-label="Source-port metadata"></div>
      <canvas class="decompmaze-canvas" role="img" aria-label="Decompiled maze"></canvas>
      <div class="decompmaze-hud" aria-live="polite" aria-label="Accuracy HUD"></div>
      <p class="decompmaze-status" role="status"></p>
      <div class="decompmaze-controls" role="group" aria-label="Movement controls">
        <button data-dir="up" aria-label="Move up">▲</button>
        <button data-dir="left" aria-label="Move left">◀</button>
        <button data-dir="down" aria-label="Move down">▼</button>
        <button data-dir="right" aria-label="Move right">▶</button>
        <button class="decompmaze-reset" aria-label="Reset run">Reset</button>
        <button class="decompmaze-replay" aria-label="Replay reference path">Replay</button>
        <button class="decompmaze-export" aria-label="Export run as JSON">Export</button>
      </div>
    </div>`;

  const canvas = container.querySelector<HTMLCanvasElement>('.decompmaze-canvas');
  const hud = container.querySelector<HTMLElement>('.decompmaze-hud');
  const meta = container.querySelector<HTMLElement>('.decompmaze-meta');
  const status = container.querySelector<HTMLElement>('.decompmaze-status');

  const keyMap: Record<string, string> = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right',
    W: 'up', S: 'down', A: 'left', D: 'right',
    q: 'up-left', e: 'up-right', z: 'down-left', c: 'down-right',
    Q: 'up-left', E: 'up-right', Z: 'down-left', C: 'down-right',
  };

  function render() {
    if (!state || !canvas || !hud || !meta || !status) return;
    drawMaze(canvas, state.map, state.tileset, state.image, {
      showPath: true, path: state.reference, showPlayer: true, player: state.player,
    });
    const breakdown = scoreRunDetailed(state.path, state.reference);
    const accuracy = scoreRun(state.path, state.reference);
    hud.innerHTML = `
      <dl class="decompmaze-hud-grid">
        <div><dt>Accuracy</dt><dd>${(accuracy * 100).toFixed(1)}%</dd></div>
        <div><dt>Match</dt><dd>${breakdown.match}/${breakdown.referenceLength}</dd></div>
        <div><dt>Efficiency</dt><dd>${(breakdown.efficiency * 100).toFixed(1)}%</dd></div>
        <div><dt>Steps</dt><dd>${state.path.length - 1}</dd></div>
        <div><dt>Final</dt><dd>${breakdown.finalMatch ? '✓ reached' : '—'}</dd></div>
      </dl>`;
    meta.innerHTML = `
      <span>Map: <strong>${state.map.name}</strong></span>
      <span>${state.map.width}×${state.map.height}</span>
      <span>gridLock: ${state.map.gridLock ? 'on' : 'off'}</span>
      <span>diagonals: ${state.map.diagonals ? 'on' : 'off'}</span>
      <span>wrap: ${state.map.wrap ? 'on' : 'off'}</span>
      <span>seed: ${seed}</span>`;
    status.textContent = breakdown.finalMatch ? 'Reached the end tile!' : 'Use arrow keys / WASD or the D-pad to move.';
  }

  function move(dir: string) {
    if (!state || destroyed) return;
    const next = step(state.map, state.player, dir as Parameters<typeof step>[2]);
    if (next.x !== state.player.x || next.y !== state.player.y) {
      state.player = next;
      state.path.push({ ...next });
      render();
      events.onMove?.({ ...next }, state.path.map(p => ({ ...p })));
    }
  }

  function reset() {
    if (!state || destroyed) return;
    state.player = findStart(state.map);
    state.path = [{ ...state.player }];
    render();
    events.onReset?.();
  }

  function replay() {
    if (!state || destroyed) return;
    state.player = findStart(state.map);
    state.path = [{ ...state.player }];
    for (const p of state.reference.slice(1)) {
      state.player = { ...p };
      state.path.push({ ...p });
    }
    render();
    events.onReplay?.();
  }

  function exportRunNow(): RunRecord {
    if (!state) throw new Error('plugin not initialized');
    const breakdown = scoreRunDetailed(state.path, state.reference);
    const run: RunRecord = {
      mapId,
      seed,
      path: state.path.map(p => ({ ...p })),
      score: scoreRun(state.path, state.reference),
      finalMatch: breakdown.finalMatch,
      steps: state.path.length - 1,
      timestamp: new Date().toISOString(),
    };
    events.onExport?.(run);
    return run;
  }

  const onKey = (e: KeyboardEvent) => {
    const dir = keyMap[e.key];
    if (dir) { e.preventDefault(); move(dir); return; }
    if (e.key === 'r' || e.key === 'R') { e.preventDefault(); reset(); }
    if (e.key === 'p' || e.key === 'P') { e.preventDefault(); replay(); }
  };
  const onClick = (e: MouseEvent) => {
    const btn = (e.target as HTMLElement).closest?.('button');
    if (!btn) return;
    if (btn.dataset.dir) move(btn.dataset.dir);
    else if (btn.classList.contains('decompmaze-reset')) reset();
    else if (btn.classList.contains('decompmaze-replay')) replay();
    else if (btn.classList.contains('decompmaze-export')) exportRunNow();
  };

  container.addEventListener('keydown', onKey);
  container.addEventListener('click', onClick);

  const ready = (async () => {
    try {
      const entry = maps.find(m => m.id === mapId) ?? maps[0];
      if (!entry) throw new Error('no maps provided');
      const res = await fetchImpl(resolveAssetUrl(baseUrl, `maps/${entry.file}`));
      const map = parseMap(await res.text());
      let tileset: TilesetManifest | null = null;
      let image: HTMLImageElement | null = null;
      if (map.tileset) {
        try {
          const tsRes = await fetchImpl(resolveAssetUrl(baseUrl, `tilesets/${map.tileset}.json`));
          tileset = parseTileset(await tsRes.text());
          if (tileset.image && typeof Image !== 'undefined') {
            image = await loadTilesetImage(resolveAssetUrl(baseUrl, tileset.image)).catch(() => null);
          }
        } catch (e) {
          console.warn('tileset load failed, using palette fallback', e);
        }
      }
      if (destroyed) return;
      const reference = generateMaze(map, seed);
      const start = findStart(map);
      state = { map, reference, player: start, path: [{ ...start }], tileset, image };
      render();
    } catch (err) {
      if (!destroyed) events.onError?.(err);
    }
  })();

  return {
    ready,
    destroy() {
      destroyed = true;
      container.removeEventListener('keydown', onKey);
      container.removeEventListener('click', onClick);
      container.innerHTML = '';
    },
    move,
    reset,
    replay,
    exportRun: exportRunNow,
    getState() {
      if (!state) throw new Error('plugin not initialized');
      const breakdown = scoreRunDetailed(state.path, state.reference);
      return {
        mapId, seed,
        player: { ...state.player },
        path: state.path.map(p => ({ ...p })),
        reference: state.reference.map(p => ({ ...p })),
        score: scoreRun(state.path, state.reference),
        finalMatch: breakdown.finalMatch,
      };
    },
  };
}

export const pluginManifest = {
  name: 'decompmaze',
  version: '0.1.0',
  description: 'Browser maze built from decompiled game maps — tileset fidelity and source-port accuracy as the playable mechanic',
  core: renderManifest(),
  init,
  destroy: (instance: PluginInstance) => instance.destroy(),
};

export default pluginManifest;
