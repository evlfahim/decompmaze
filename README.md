# DecompMaze

A browser maze where every tile, collision, and turn rule comes from a decompiled game map — source-port accuracy is the playable mechanic, not a cosmetic theme.

## Screenshots

No screenshots yet — drop PNGs into `docs/screenshots/` and reference them here, e.g.:

```md
![DecompMaze gameplay](docs/screenshots/gameplay.png)
```

## Why it is better than the alternatives

| Approach | What it does | What it misses |
| --- | --- | --- |
| Generic procedural mazes | Generate a maze from a seed | Ignore game-specific tile rules (grid lock, diagonals, wrap, solid tiles) |
| Tileset viewers | Show pixels from a tileset | Do not move like the source port |
| Source-port demos | Faithful recreations | Not playable |
| **DecompMaze** | Playable maze driven by decompiled map data | — |

## Features

- Import decompiled map JSON plus a tileset manifest (palette, tile size, columns, tile IDs)
- Deterministic seeded maze generation constrained by source tiles
- Movement rules derived from port metadata: grid lock, diagonals, wrap, solid/blocked tiles, corner-cutting
- Accuracy score comparing your path and tile interactions against a reference port trace
- Canvas rendering with sprite-sheet fidelity, palette, and tile IDs
- Map picker, seeded replay, and run export (JSON)
- Keyboard, touch, focus, reduced-motion, and ARIA support
- Pure core logic separated from UI for plugin wrapping

## Install and run

```sh
npm install
npm run dev      # dev server (Vite)
```

Open the dev server URL and use the arrow keys / WASD (Q/E/Z/C for diagonals) to move. `R` resets, `P` replays the reference path, `Enter`/`Space` on buttons works too.

## Tests

```sh
npm test         # Vitest unit tests (core logic)
npm run build    # type-check + production build
npm run lint     # ESLint
npm run preview  # preview the production build
```

## How it works

- **Maps** (`public/maps/*.json`) are decompiled game maps: ASCII tile grids plus port metadata (`gridLock`, `diagonals`, `wrap`, `tileset`).
- **Tilesets** (`public/tilesets/*.json` + PNG sprite sheet) define palette, tile size, columns and tile IDs.
- **Core** (`src/core/`) is pure TypeScript with no DOM/canvas imports: parsing, seeded maze generation, movement rules, accuracy scoring, run export.
- **UI** (`src/ui/render.ts`, `src/main.ts`) renders the maze on canvas with sprite-sheet fidelity and drives the HUD.

### Accuracy scoring

`scoreRun(path, reference)` compares your path against the reference port trace. `scoreRunDetailed()` returns the full breakdown: accuracy, match count, path/reference lengths, efficiency, and whether the final tile matches.

### Map picker, replay, export

Pick a map from the picker, set a seed, and play. `P` / Replay re-runs the reference path. Export downloads a JSON run record (`exportRun` / `parseRun`).

## Plugin API

The core is DOM-free and importable on its own:

```ts
import { parseMap, parseTileset, generateMaze, step, scoreRun, scoreRunDetailed, renderManifest, tileIndexFor, exportRun, parseRun, resolveAssetUrl } from './src/core';
```

To embed DecompMaze in a host page or game shell, use the plugin wrapper (`src/plugin.ts`):

```ts
import { init, pluginManifest } from './src/plugin';

const instance = init(document.getElementById('maze-host')!, {
  maps: [{ id: 'sample', name: 'Sample', file: 'sample.json' }],
  mapId: 'sample',
  seed: 42,
  events: {
    onMove: (pos, path) => console.log('moved', pos),
    onExport: (run) => console.log('run', run),
    onError: (err) => console.error(err),
  },
  fetchImpl: (url) => fetch(url), // injectable for tests/hosts
  baseUrl: '/host/sub/', // asset base for maps/tilesets/images (default '')
});

await instance.ready;
instance.move('down');
instance.replay();
const run = instance.exportRun();
const state = instance.getState();
instance.destroy();
```

`pluginManifest` (also shipped as `public/plugin.json`) exposes `name`, `version`, `description`, the core manifest, `init`, and `destroy`.

To ship as a plugin:

1. Keep `src/core` free of DOM/canvas imports (it already is).
2. Ship the core package plus `plugin.json` with `init(container, options)`, `destroy()`, and the optional event hooks.
3. Mount the same core inside any host page or game shell via `init()` — the host supplies the container element and optionally the map list, seed, `fetchImpl`, and `baseUrl`. All asset URLs (maps, tileset manifests, sprite images) are resolved against `baseUrl` via `resolveAssetUrl()`, so the plugin works from any sub-path or host origin.

## Project layout

```
src/core/        pure logic + tests (no DOM)
src/ui/          canvas rendering
src/main.ts      app entry (HUD, controls, picker)
src/plugin.ts    plugin wrapper
public/maps/     decompiled map JSON + index
public/tilesets/ tileset manifests + sprite sheet
scripts/         tileset generator
```

## Accessibility

Skip link, focus-visible outlines, 44px touch targets, ARIA labels/roles, a live region announcing moves, and reduced-motion / reduced-transparency media queries are built in.
