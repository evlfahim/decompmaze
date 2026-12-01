# Changelog

## 0.1.0

Initial release.

- Import decompiled map JSON/CSV plus tileset manifest (palette, tile size, columns, tile IDs)
- Deterministic seeded maze generation constrained by source tiles
- Movement rules derived from port metadata: grid lock, diagonals, wrap, solid/blocked tiles, corner-cutting
- Accuracy scoring against a reference port trace (`scoreRun`, `scoreRunDetailed`)
- Canvas rendering with sprite-sheet fidelity, palette, and tile IDs
- Map picker, seeded replay, and run export (JSON)
- Keyboard, touch, focus, reduced-motion, and ARIA support
- Pure core API (`parseMap`, `parseTileset`, `generateMaze`, `step`, `scoreRun`, `scoreRunDetailed`, `renderManifest`, `tileIndexFor`, `exportRun`, `parseRun`, `resolveAssetUrl`) separated from UI
- Plugin wrapper (`init(container, options)` / `destroy()`) with base-aware asset URLs and optional event hooks
