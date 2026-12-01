import { parseMap, generateMaze, renderManifest } from './core';

const app = document.querySelector<HTMLDivElement>('#app')!;
const meta = parseMap(JSON.stringify({ name: 'demo', width: 10, height: 10 }));
const path = generateMaze(meta, 1);
const manifest = renderManifest();
app.innerHTML = `<main><h1>DecompMaze</h1><p>Core ready — ${manifest.exports.length} exports.</p><p>Demo path length: ${path.length}</p></main>`;
