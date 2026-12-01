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
