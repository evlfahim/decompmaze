// Generates public/tilesets/sample.png — a 8x1 sprite sheet of 16px tiles.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const W = 128, H = 16, TS = 16;
const palette = ['#000000','#1a1c2c','#5d275d','#b13e53','#ef7d57','#ffcd75','#a7f070','#38b764'];
// tile index -> base color index
const tileColors = [1, 2, 3, 5, 6, 4, 7, 0]; // empty, wall, floor, start, end, +3

function hex(c){ return [parseInt(c.slice(1,3),16), parseInt(c.slice(3,5),16), parseInt(c.slice(5,7),16)]; }

const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  const rowStart = y * (1 + W * 3);
  raw[rowStart] = 0; // filter none
  for (let x = 0; x < W; x++) {
    const tile = Math.floor(x / TS);
    const [r,g,b] = hex(palette[tileColors[tile]]);
    const lx = x % TS, ly = y % TS;
    let rr=r, gg=g, bb=b;
    if (tile === 1) { // wall: darker border + highlight
      if (lx===0||ly===0) { rr=Math.min(255,r+40); gg=Math.min(255,g+40); bb=Math.min(255,b+40); }
      if (lx===TS-1||ly===TS-1) { rr=Math.max(0,r-30); gg=Math.max(0,g-30); bb=Math.max(0,b-30); }
    } else if (tile === 2) { // floor: subtle checker
      if ((lx+ly)%4===0) { rr=Math.min(255,r+25); gg=Math.min(255,g+25); bb=Math.min(255,b+25); }
    } else if (tile === 3) { // start: bright center dot
      if (lx>=6&&lx<=9&&ly>=6&&ly<=9) { rr=255; gg=255; bb=255; }
    } else if (tile === 4) { // end: checker border
      if (lx<2||ly<2||lx>=TS-2||ly>=TS-2) { rr=255; gg=255; bb=255; }
    }
    const o = rowStart + 1 + x*3;
    raw[o]=rr; raw[o+1]=gg; raw[o+2]=bb;
  }
}

function crc32(buf){
  let table = crc32.t;
  if (!table) { table = crc32.t = new Int32Array(256); for (let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c = c&1 ? 0xEDB88320^(c>>>1) : c>>>1; table[n]=c; } }
  let c = 0xFFFFFFFF;
  for (let i=0;i<buf.length;i++) c = table[(c^buf[i])&0xFF] ^ (c>>>8);
  return (c^0xFFFFFFFF)>>>0;
}
function chunk(type, data){
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t,data])));
  return Buffer.concat([len, t, data, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W,0); ihdr.writeUInt32BE(H,4);
ihdr[8]=8; ihdr[9]=2; // 8-bit RGB
const png = Buffer.concat([
  Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0)),
]);
writeFileSync('public/tilesets/sample.png', png);
console.log('wrote public/tilesets/sample.png', png.length, 'bytes');
