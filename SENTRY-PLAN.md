# DecompMaze

> A browser maze where every tile, collision, and turn rule comes from a decompiled game map, so source-port accuracy is the playable mechanic rather than a cosmetic theme.

Task: DecompMaze: browser maze built from decompiled game maps where tileset fidelity and source-port accuracy shape movement, better than generic mazes by making source-port accuracy the mechanic #game #web _(idea from Jarvis)_

## Why it is better than what exists
- generic procedural mazes that ignore game-specific tile rules
- tileset viewers that show pixels but do not move like the source port
- source-port demos that are faithful but not playable

## Features
- Import decompiled map JSON/CSV plus tileset manifest
- Deterministic seeded maze generation constrained by source tiles
- Movement rules derived from port metadata: grid lock, diagonals, wrap, blocked/solid tiles
- Accuracy score comparing player path and tile interactions to a reference port trace
- Canvas rendering with sprite-sheet fidelity, palette, and tile IDs
- Map picker, replay, and export of runs
- Keyboard, touch, focus, reduced-motion, and ARIA support
- Pure core logic separated from UI for plugin wrapping

## Stack
Plain web app: TypeScript + Vite + Vitest, no paid services; core in src/core, UI in src/ui, static assets in public/maps

## Becoming a plugin
Keep src/core free of DOM/canvas imports and export a pure API (parseMap, generateMaze, step, scoreRun, renderManifest); wrap it as a plugin by shipping the core package plus a manifest with init(container), destroy(), and optional events, then mount the same core inside any host page or game shell.

## Steps
- [x] 1. Scaffold Vite TypeScript app with Vitest and a src/core module; run npm test
- [x] 2. Add sample decompiled map JSON and tileset manifest; add parser tests
- [x] 3. Implement deterministic seeded maze generation from map bounds and tile rules
- [x] 4. Implement movement rules from source-port metadata: grid, diagonals, wrap, solid tiles
- [x] 5. Implement accuracy scoring against a reference port trace
- [x] 6. Render maze in canvas using tileset sprites, palette, and tile IDs
- [x] 7. Add keyboard/touch controls and HUD showing accuracy and source-port metadata
- [x] 8. Add map picker, seeded replay, and run export
- [x] 9. Add plugin API: pure core exports and a plugin manifest
- [x] 10. Add accessibility: focus order, contrast, reduced motion, ARIA labels
- [x] 11. Add local checks: npm test, npm run build, npm run lint
- [x] 12. Write README with how to run it and how to turn it into a plugin
- [x] 13. Make generateMaze and the reference path honor diagonals, wrap, and solid/blocked tiles, with tests for the diagonal-wrap map
- [x] 14. Add regression tests asserting the reference path is valid and non-degenerate for diagonal and wrap maps
- [x] 15. Make plugin asset URLs base-aware (relative to container/host or configurable baseUrl) instead of hard-coded absolute paths
- [ ] 16. Re-run npm test/build/lint and verify the diagonal-wrap reference path and plugin embed from a sub-path
