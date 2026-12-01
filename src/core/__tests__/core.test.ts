import { describe, it, expect } from 'vitest';
import { parseMap, generateMaze, step, scoreRun, renderManifest } from '../index';

describe('parseMap', () => {
  it('parses a valid map', () => {
    const m = parseMap(JSON.stringify({ name: 'test', width: 8, height: 6, gridLock: true, diagonals: false, wrap: true }));
    expect(m).toEqual({ name: 'test', width: 8, height: 6, gridLock: true, diagonals: false, wrap: true, tileset: undefined, tiles: [] });
  });
  it('rejects invalid dimensions', () => {
    expect(() => parseMap(JSON.stringify({ width: 0, height: 6 }))).toThrow();
  });
});

describe('generateMaze', () => {
  it('is deterministic for a seed', () => {
    const m = parseMap(JSON.stringify({ width: 5, height: 5 }));
    expect(generateMaze(m, 42)).toEqual(generateMaze(m, 42));
  });
});

describe('step', () => {
  it('moves and clamps', () => {
    const m = parseMap(JSON.stringify({ width: 4, height: 4 }));
    expect(step(m, { x: 0, y: 0 }, 'left')).toEqual({ x: 0, y: 0 });
    expect(step(m, { x: 0, y: 0 }, 'right')).toEqual({ x: 1, y: 0 });
  });
  it('wraps when enabled', () => {
    const m = parseMap(JSON.stringify({ width: 4, height: 4, wrap: true }));
    expect(step(m, { x: 0, y: 0 }, 'left')).toEqual({ x: 3, y: 0 });
  });
  it('rejects diagonals when disabled', () => {
    const m = parseMap(JSON.stringify({ width: 4, height: 4 }));
    expect(step(m, { x: 1, y: 1 }, 'up-right')).toEqual({ x: 1, y: 1 });
  });
});

describe('scoreRun', () => {
  it('scores perfect match as 1', () => {
    const ref = [{ x: 0, y: 0 }, { x: 1, y: 0 }];
    expect(scoreRun(ref, ref)).toBe(1);
  });
});

describe('renderManifest', () => {
  it('lists exports', () => {
    expect(renderManifest().exports).toContain('parseMap');
  });
});

import { parseTileset } from '../index';

describe('parseMap with tiles', () => {
  it('parses tile rows and tileset ref', () => {
    const m = parseMap(JSON.stringify({ name: 't', width: 3, height: 2, tileset: 'sample', tiles: ['###', '#.#'] }));
    expect(m.tileset).toBe('sample');
    expect(m.tiles).toEqual(['###', '#.#']);
  });
  it('rejects mismatched tile rows', () => {
    expect(() => parseMap(JSON.stringify({ width: 3, height: 2, tiles: ['###'] }))).toThrow();
    expect(() => parseMap(JSON.stringify({ width: 3, height: 2, tiles: ['###', '##'] }))).toThrow();
  });
});

describe('parseTileset', () => {
  it('parses a valid manifest', () => {
    const t = parseTileset(JSON.stringify({ name: 'sample', image: '/x.png', tileSize: 16, columns: 8, palette: ['#000'], tiles: [{ id: 0, name: 'empty' }] }));
    expect(t.name).toBe('sample');
    expect(t.tiles[0]).toEqual({ id: 0, name: 'empty' });
  });
  it('rejects missing name and bad tileSize', () => {
    expect(() => parseTileset(JSON.stringify({ tileSize: 16, columns: 8, palette: [], tiles: [] }))).toThrow();
    expect(() => parseTileset(JSON.stringify({ name: 'x', tileSize: 0, columns: 8, palette: [], tiles: [] }))).toThrow();
  });
});

describe('generateMaze with tiles', () => {
  const map = parseMap(JSON.stringify({
    width: 5, height: 5, tiles: ['S...#', '###.#', '#...#', '#.#.#', '#..E#'],
  }));
  it('is deterministic and respects walls', () => {
    const a = generateMaze(map, 7), b = generateMaze(map, 7);
    expect(a).toEqual(b);
    for (const p of a) expect(map.tiles[p.y][p.x]).not.toBe('#');
  });
  it('starts at S and ends at E', () => {
    const path = generateMaze(map, 7);
    expect(path[0]).toEqual({ x: 0, y: 0 });
    expect(path[path.length - 1]).toEqual({ x: 3, y: 4 });
  });
  it('produces a connected path', () => {
    const path = generateMaze(map, 7);
    for (let i = 1; i < path.length; i++) {
      const d = Math.abs(path[i].x - path[i-1].x) + Math.abs(path[i].y - path[i-1].y);
      expect(d).toBe(1);
    }
  });
});

describe('step with solid tiles', () => {
  const m = parseMap(JSON.stringify({ width: 4, height: 4, gridLock: false, diagonals: true, tiles: ['....', '...#', '..#.', '....'] }));
  it('blocks movement into solid tiles', () => {
    expect(step(m, { x: 3, y: 0 }, 'down')).toEqual({ x: 3, y: 0 });
  });
  it('blocks diagonal corner-cutting', () => {
    // from (0,0) to (1,1): orthogonal neighbors (1,0) open, (0,1) open -> allowed
    expect(step(m, { x: 0, y: 0 }, 'down-right')).toEqual({ x: 1, y: 1 });
    // from (2,0) to (3,1): destination (3,1) is '#' -> blocked
    expect(step(m, { x: 2, y: 0 }, 'down-right')).toEqual({ x: 2, y: 0 });
  });
  it('blocks diagonal when an orthogonal neighbor is solid', () => {
    const m2 = parseMap(JSON.stringify({ width: 3, height: 3, diagonals: true, tiles: ['.#.', '#..', '...'] }));
    // from (0,0) to (1,1): neighbor (1,0) is '#' -> blocked
    expect(step(m2, { x: 0, y: 0 }, 'down-right')).toEqual({ x: 0, y: 0 });
  });
  it('gridLock rejects diagonals even when diagonals enabled', () => {
    const m3 = parseMap(JSON.stringify({ width: 4, height: 4, gridLock: true, diagonals: true }));
    expect(step(m3, { x: 1, y: 1 }, 'up-right')).toEqual({ x: 1, y: 1 });
  });
  it('wraps around solid-free map', () => {
    const m4 = parseMap(JSON.stringify({ width: 3, height: 3, wrap: true, tiles: ['...', '...', '...'] }));
    expect(step(m4, { x: 0, y: 0 }, 'left')).toEqual({ x: 2, y: 0 });
  });
});

import { scoreRunDetailed } from '../index';
describe('scoreRunDetailed', () => {
  const ref = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }];
  it('perfect match', () => {
    const d = scoreRunDetailed(ref, ref);
    expect(d.accuracy).toBe(1); expect(d.efficiency).toBe(1); expect(d.finalMatch).toBe(true);
  });
  it('partial match and efficiency', () => {
    const path = [{ x: 0, y: 0 }, { x: 9, y: 9 }, { x: 2, y: 0 }, { x: 3, y: 0 }];
    const d = scoreRunDetailed(path, ref);
    expect(d.match).toBe(2);
    expect(d.accuracy).toBeCloseTo(2 / 3);
    expect(d.efficiency).toBeCloseTo(3 / 4);
    expect(d.finalMatch).toBe(false);
  });
  it('empty reference', () => {
    expect(scoreRunDetailed([{ x: 0, y: 0 }], []).accuracy).toBe(0);
  });
  it('scoreRun is bounded 0..1 and rewards final match', () => {
    const perfect = scoreRun(ref, ref);
    expect(perfect).toBeGreaterThan(0.8);
    expect(perfect).toBeLessThanOrEqual(1);
    const bad = scoreRun([{ x: 9, y: 9 }], ref);
    expect(bad).toBeLessThan(perfect);
  });
});

import { tileIndexFor } from '../index';

describe('tileIndexFor', () => {
  it('maps source characters to tileset tile IDs', () => {
    expect(tileIndexFor('#')).toBe(1);
    expect(tileIndexFor('S')).toBe(3);
    expect(tileIndexFor('E')).toBe(4);
    expect(tileIndexFor('.')).toBe(2);
    expect(tileIndexFor(' ')).toBe(2);
  });
});

import { exportRun, parseRun } from '../index';

describe('exportRun / parseRun', () => {
  it('round-trips a run record', () => {
    const run = { mapId: 'sample', seed: 1, path: [{ x: 1, y: 1 }, { x: 2, y: 1 }], score: 0.5, finalMatch: false, steps: 1, timestamp: '2026-12-01T00:00:00Z' };
    const parsed = parseRun(exportRun(run));
    expect(parsed).toEqual(run);
  });
  it('rejects invalid run JSON', () => {
    expect(() => parseRun('{}')).toThrow();
    expect(() => parseRun('{"mapId":"m","seed":"x","path":[]}')).toThrow();
  });
});

import { pluginManifest, init } from '../../plugin';

describe('plugin manifest', () => {
  it('exposes init/destroy and core exports', () => {
    expect(pluginManifest.name).toBe('decompmaze');
    expect(pluginManifest.core.exports).toContain('parseMap');
    expect(typeof pluginManifest.init).toBe('function');
    expect(typeof pluginManifest.destroy).toBe('function');
  });
});

describe('plugin init', () => {
  it('initializes with a stub fetch and moves', async () => {
    const mapJson = JSON.stringify({ name: 't', width: 4, height: 4, gridLock: true, diagonals: false, wrap: false, tiles: ['####','#S.#','#..#','####'] });
    const tsJson = JSON.stringify({ name: 't', image: '', tileSize: 16, columns: 8, palette: ['#000'], tiles: [{ id: 0, name: 'empty' }] });
    const fakeFetch = async (url: string) => ({
      text: async () => url.includes('maps/') ? mapJson : tsJson,
      json: async () => JSON.parse(url.includes('maps/') ? mapJson : tsJson),
    });
    const container = {
      innerHTML: '',
      addEventListener() {}, removeEventListener() {},
      querySelector: () => null,
    } as unknown as HTMLElement;
    const events: string[] = [];
    const instance = init(container, {
      maps: [{ id: 't', name: 'T', file: 't.json' }],
      seed: 1,
      fetchImpl: fakeFetch,
      events: { onMove: () => events.push('move') },
    });
    await instance.ready;
    instance.move('right');
    expect(events).toContain('move');
    const state = instance.getState();
    expect(state.mapId).toBe('t');
    expect(state.path.length).toBeGreaterThan(1);
    instance.destroy();
  });
});

import { DIRECTIONS } from '../index';
import type { Point, ParsedMap } from '../index';

// every consecutive pair must be reachable by one player step() under the map's rules
function replayable(map: ParsedMap, path: Point[]): boolean {
  for (let i = 1; i < path.length; i++) {
    const ok = DIRECTIONS.some(dir => {
      const p = step(map, path[i - 1], dir);
      return p.x === path[i].x && p.y === path[i].y;
    });
    if (!ok) return false;
  }
  return true;
}

describe('generateMaze diagonal-wrap map', () => {
  // mirrors public/maps/diagonal.json: the right half is only reachable through the
  // row-3 wrap tunnel, and the two diagonal squeezes between walls are corner-cut blocked
  const map = parseMap(JSON.stringify({
    name: 'diagonal-wrap', width: 10, height: 8, gridLock: false, diagonals: true, wrap: true,
    tiles: [
      '##########',
      '#S....#..#',
      '#.##..#..#',
      '.....#....',
      '#.##.#.#.#',
      '#....#...#',
      '#.#...#.E#',
      '##########',
    ],
  }));
  const seeds = [1, 2, 7, 42, 1234];

  it('produces a non-degenerate path from S to E', () => {
    for (const seed of seeds) {
      const path = generateMaze(map, seed);
      expect(path.length).toBeGreaterThan(2);
      expect(path[0]).toEqual({ x: 1, y: 1 });
      expect(path[path.length - 1]).toEqual({ x: 8, y: 6 });
    }
  });
  it('never enters solid tiles', () => {
    for (const seed of seeds) {
      for (const p of generateMaze(map, seed)) expect(map.tiles[p.y][p.x]).not.toBe('#');
    }
  });
  it('is replayable step-by-step with the player movement rules', () => {
    for (const seed of seeds) expect(replayable(map, generateMaze(map, seed))).toBe(true);
  });
  it('is a shortest path that uses diagonals and wraps', () => {
    for (const seed of seeds) {
      const path = generateMaze(map, seed);
      // 6 moves: (1,1)->(1,2)->(0,3)~wrap~(9,3)->...->(8,6); orthogonal-only would need 8
      expect(path.length).toBe(7);
      let diagonal = false, wrapped = false;
      for (let i = 1; i < path.length; i++) {
        const dx = Math.abs(path[i].x - path[i - 1].x), dy = Math.abs(path[i].y - path[i - 1].y);
        if (dx > 1 || dy > 1) wrapped = true;
        else if (dx === 1 && dy === 1) diagonal = true;
      }
      expect(diagonal).toBe(true);
      expect(wrapped).toBe(true);
    }
  });
  it('is deterministic', () => {
    expect(generateMaze(map, 7)).toEqual(generateMaze(map, 7));
  });
  it('does not cut corners between two solid tiles', () => {
    // (5,2)->(6,3) has both orthogonal neighbors solid
    expect(step(map, { x: 5, y: 2 }, 'down-right')).toEqual({ x: 5, y: 2 });
    for (const seed of seeds) {
      const path = generateMaze(map, seed);
      const cut = path.some((p, i) => i > 0 && path[i - 1].x === 5 && path[i - 1].y === 2 && p.x === 6 && p.y === 3);
      expect(cut).toBe(false);
    }
  });
});

describe('generateMaze movement rules', () => {
  it('stays orthogonal when gridLock is on even if diagonals are enabled', () => {
    const map = parseMap(JSON.stringify({ width: 4, height: 4, gridLock: true, diagonals: true, tiles: ['S...', '....', '....', '...E'] }));
    const path = generateMaze(map, 3);
    expect(path.length).toBe(7);
    for (let i = 1; i < path.length; i++) {
      expect(Math.abs(path[i].x - path[i - 1].x) + Math.abs(path[i].y - path[i - 1].y)).toBe(1);
    }
  });
  it('uses wrap to take the short way round', () => {
    const map = parseMap(JSON.stringify({ width: 6, height: 1, wrap: true, tiles: ['S.#..E'] }));
    const path = generateMaze(map, 1);
    expect(path).toEqual([{ x: 0, y: 0 }, { x: 5, y: 0 }]);
    expect(replayable(map, path)).toBe(true);
  });
  it('does not wrap when wrap is off', () => {
    const map = parseMap(JSON.stringify({ width: 6, height: 1, tiles: ['S.#..E'] }));
    expect(generateMaze(map, 1)).toEqual([{ x: 0, y: 0 }]);
  });
});

describe('reference path regression: diagonal and wrap maps', () => {
  const wrapMap = parseMap(JSON.stringify({
    name: 'wrap-only', width: 8, height: 4, gridLock: true, diagonals: false, wrap: true,
    tiles: [
      '########',
      '#S..#..#',
      '#.#..#E#',
      '....#...',
    ],
  }));
  // wrap map with diagonals enabled
  const diagWrapMap = parseMap(JSON.stringify({
    name: 'diag-wrap-regression', width: 8, height: 6, gridLock: false, diagonals: true, wrap: true,
    tiles: [
      '########',
      '#S..#..#',
      '#.#..#.#',
      '....#...',
      '#.#..#.#',
      '########',
    ],
  }));
  const seeds = [1, 2, 3, 7, 42, 99, 1234, 9999];

  function assertValidPath(map: ParsedMap, path: Point[]) {
    expect(path.length).toBeGreaterThan(1);
    expect(path[0]).toEqual({ x: 1, y: 1 });
    // end must be the E tile if present, else last point must be open
    const endTile = map.tiles.flatMap((row, y) => row.split('').map((ch, x) => ch === 'E' ? { x, y } : null)).find(Boolean) as Point | undefined;
    if (endTile) expect(path[path.length - 1]).toEqual(endTile);
    for (const p of path) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThan(map.width);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThan(map.height);
      expect(map.tiles[p.y][p.x]).not.toBe('#');
    }
    expect(replayable(map, path)).toBe(true);
  }

  it('wrap-only map: reference path is valid and non-degenerate', () => {
    for (const seed of seeds) {
      const path = generateMaze(wrapMap, seed);
      assertValidPath(wrapMap, path);
      expect(path.length).toBeGreaterThan(2);
    }
  });

  it('wrap-only map: path uses wrap (edge-crossing step) and stays orthogonal', () => {
    let sawWrap = false;
    for (const seed of seeds) {
      const path = generateMaze(wrapMap, seed);
      for (let i = 1; i < path.length; i++) {
        const dx = Math.abs(path[i].x - path[i - 1].x), dy = Math.abs(path[i].y - path[i - 1].y);
        const wrapped = dx > 1 || dy > 1;
        if (wrapped) {
          expect(dx === 0 || dy === 0).toBe(true); // wrap step is still orthogonal
          sawWrap = true;
        } else {
          expect(dx + dy).toBe(1); // gridLock: orthogonal only
        }
      }
    }
    expect(sawWrap).toBe(true);
  });

  it('diagonal+wrap map: reference path is valid and non-degenerate', () => {
    for (const seed of seeds) {
      const path = generateMaze(diagWrapMap, seed);
      assertValidPath(diagWrapMap, path);
      expect(path.length).toBeGreaterThan(2);
    }
  });

  it('diagonal+wrap map: path uses at least one diagonal or wrap across seeds', () => {
    let sawDiag = false, sawWrap = false;
    for (const seed of seeds) {
      const path = generateMaze(diagWrapMap, seed);
      for (let i = 1; i < path.length; i++) {
        const dx = Math.abs(path[i].x - path[i - 1].x), dy = Math.abs(path[i].y - path[i - 1].y);
        if (dx > 1 || dy > 1) sawWrap = true;
        else if (dx === 1 && dy === 1) sawDiag = true;
      }
    }
    expect(sawDiag).toBe(true);
    expect(sawWrap).toBe(true);
  });

  it('diagonal+wrap map: deterministic across seeds', () => {
    for (const seed of seeds) expect(generateMaze(diagWrapMap, seed)).toEqual(generateMaze(diagWrapMap, seed));
  });
});

import { resolveAssetUrl } from '../index';

describe('resolveAssetUrl', () => {
  it('joins relative paths with baseUrl', () => {
    expect(resolveAssetUrl('/sub/', 'maps/a.json')).toBe('/sub/maps/a.json');
    expect(resolveAssetUrl('/sub', '/maps/a.json')).toBe('/sub/maps/a.json');
    expect(resolveAssetUrl('', 'maps/a.json')).toBe('maps/a.json');
  });
  it('leaves absolute URLs and data URIs untouched', () => {
    expect(resolveAssetUrl('/sub/', 'https://cdn.example.com/x.png')).toBe('https://cdn.example.com/x.png');
    expect(resolveAssetUrl('/sub/', 'data:image/png;base64,AA')).toBe('data:image/png;base64,AA');
  });
});

describe('plugin baseUrl', () => {
  it('fetches maps/tilesets relative to baseUrl', async () => {
    const mapJson = JSON.stringify({ name: 't', width: 2, height: 2, gridLock: true, diagonals: false, wrap: false, tileset: 't', tiles: ['##','#S'] });
    const tsJson = JSON.stringify({ name: 't', image: 'tilesets/t.png', tileSize: 16, columns: 8, palette: ['#000'], tiles: [{ id: 0, name: 'empty' }] });
    const urls: string[] = [];
    const fakeFetch = async (url: string) => {
      urls.push(url);
      return { text: async () => url.includes('maps/') ? mapJson : tsJson, json: async () => JSON.parse(url.includes('maps/') ? mapJson : tsJson) };
    };
    const container = { innerHTML: '', addEventListener() {}, removeEventListener() {}, querySelector: () => null } as unknown as HTMLElement;
    const instance = init(container, { maps: [{ id: 't', name: 'T', file: 't.json' }], baseUrl: '/host/sub/', fetchImpl: fakeFetch });
    await instance.ready;
    expect(urls[0]).toBe('/host/sub/maps/t.json');
    expect(urls[1]).toBe('/host/sub/tilesets/t.json');
    instance.destroy();
  });
});
