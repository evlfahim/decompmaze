import { tileIndexFor } from '../core';
import type { ParsedMap, TilesetManifest, Point } from '../core';

export interface RenderOptions {
  tileSize?: number;   // canvas pixels per tile (default 32)
  showPath?: boolean;
  showPlayer?: boolean;
  player?: Point | null;
  path?: Point[];
}

export function drawMaze(
  canvas: HTMLCanvasElement,
  map: ParsedMap,
  tileset: TilesetManifest | null,
  image: HTMLImageElement | null,
  opts: RenderOptions = {},
): void {
  const tileSize = opts.tileSize ?? 32;
  const w = map.width * tileSize;
  const h = map.height * tileSize;
  canvas.width = w;
  canvas.height = h;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;

  const palette = tileset?.palette ?? ['#000000'];
  const tileSizeSrc = tileset?.tileSize ?? 16;
  const columns = tileset?.columns ?? 8;

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const ch = map.tiles[y]?.[x] ?? '.';
      const idx = tileIndexFor(ch);
      const px = x * tileSize, py = y * tileSize;
      if (image && image.complete && image.naturalWidth > 0) {
        const srcX = (idx % columns) * tileSizeSrc;
        const srcY = Math.floor(idx / columns) * tileSizeSrc;
        ctx.drawImage(image, srcX, srcY, tileSizeSrc, tileSizeSrc, px, py, tileSize, tileSize);
      } else {
        // fallback: palette-colored cell with border
        ctx.fillStyle = palette[idx] ?? '#222';
        ctx.fillRect(px, py, tileSize, tileSize);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.strokeRect(px + 0.5, py + 0.5, tileSize - 1, tileSize - 1);
      }
    }
  }

  // path overlay
  if (opts.showPath && opts.path && opts.path.length) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    for (const p of opts.path) {
      ctx.fillRect(p.x * tileSize + tileSize * 0.35, p.y * tileSize + tileSize * 0.35, tileSize * 0.3, tileSize * 0.3);
    }
  }

  // player marker
  if (opts.showPlayer && opts.player) {
    const cx = opts.player.x * tileSize + tileSize / 2;
    const cy = opts.player.y * tileSize + tileSize / 2;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, tileSize * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export function loadTilesetImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`failed to load tileset image: ${src}`));
    img.src = src;
  });
}
