import { parseMap, parseTileset, generateMaze, renderManifest } from './core';
import { drawMaze, loadTilesetImage } from './ui/render';

const app = document.querySelector<HTMLDivElement>('#app')!;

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
  const path = generateMaze(map, 1);
  const manifest = renderManifest();

  app.innerHTML = `
    <main>
      <h1>DecompMaze</h1>
      <p>Map: ${map.name} — ${map.width}x${map.height} — ${manifest.exports.length} core exports</p>
      <canvas id="maze" role="img" aria-label="Decompiled maze ${map.name}"></canvas>
      <p>Reference path length: ${path.length}</p>
    </main>`;
  const canvas = document.querySelector<HTMLCanvasElement>('#maze')!;
  drawMaze(canvas, map, tileset, image, { showPath: true, path });
}

main().catch(err => {
  app.innerHTML = `<main><h1>DecompMaze</h1><p>Error: ${err.message}</p></main>`;
});
