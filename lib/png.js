/* 把像素帧写成 PNG，不依赖画布。 */
const zlib = require('zlib'), C = require('../web/engine.js');
const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (t, d) => { const b = Buffer.alloc(d.length + 12); b.writeUInt32BE(d.length); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, -4)), d.length + 8); return b; };
const hex = h => { h = h.slice(1); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); };

/* frames 排成 cols 列；scale 是一格放大几倍；back 为空则透明；gap 是分隔线宽度 */
function png(R, frames, { cols = 1, scale = 20, back = null, gap = 0 } = {}) {
  const rows = Math.ceil(frames.length / cols), w = R.W * scale + gap, h = R.H * scale + gap, W = w * cols, H = h * rows, px = Buffer.alloc((W * 4 + 1) * H), bg = back ? [...hex(back), 255] : [0, 0, 0, 0], pal = {};
  for (const k in R.pal) pal[k] = [...hex(R.pal[k]), 255];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const g = frames[Math.floor(y / h) * cols + Math.floor(x / w)], ix = x % w, iy = y % h, edge = ix >= R.W * scale || iy >= R.H * scale;
    const c = edge ? [255, 255, 255, 255] : g ? pal[g[Math.floor(iy / scale) * R.W + Math.floor(ix / scale)]] || bg : bg, o = y * (W * 4 + 1) + 1 + x * 4;
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = c[3];
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(W); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(px)), chunk('IEND', Buffer.alloc(0))]);
}
const drawings = R => { const out = []; let i = 0; for (const m of C.merge(R.frames)) { out.push(R.frames[i]); i += m.n; } return out; };
/* 给人或模型看的分镜图：最多 n 张画，从左到右、从上到下 */
function contact(R, n = 16) { const d = drawings(R), pick = d.length <= n ? d : Array.from({ length: n }, (_, i) => d[Math.floor(i * d.length / n)]); return png(R, pick, { cols: 4, scale: 6, back: R.bg || '#bcd1ca', gap: 2 }); }
const strip = (R, back) => png(R, drawings(R), { cols: 12, scale: 4, back });
module.exports = { png, contact, strip };
