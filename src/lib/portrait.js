// The person the name builds: a waist-up portrait as a cloud of points. No three.js here; Name3D.jsx draws it.
//
// src/portrait.webp is three pictures side by side, made from one photo: its colors, how near each pixel is (white is
// nearest) and which pixels are the person. Every point takes its place, depth and color from them.
import url from '../portrait.webp';

const W = 512, H = 684, SCALE = 1.78, TOP = 575, DEPTH = 290;      // pixels per picture; glyph units per pixel, of the top edge, and front to back
const HEAD = { x: 245, y: 108, rx: 95, ry: 118 };                  // where the face is, in pixels: it gets the finest points
const at = (px, py, z) => [(px - W / 2) * SCALE, TOP - py * SCALE, (z - 0.5) * DEPTH];

// Where the three meanings settle around the portrait, and the space it all needs (half, glyph units).
export const HEART = at(318, 318, 1.15), HALO = at(HEAD.x, HEAD.y, -0.35), GROUND = TOP - H * SCALE - 20;
export const HALF = { w: 590, h: 735 };
export const LABELS = [-400, 0, 400].map(x => [x, GROUND - 50, 0]);

// Resolves to { count, pos, col (sRGB 0..1), size }. Points are laid out by error diffusion, which spaces them evenly.
export async function loadPortrait(rnd) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 3 * W; canvas.height = H;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, 3 * W, H).data, pos = [], col = [], size = [];
  let carry = new Float32Array(W + 2);
  for (let y = 0; y < H; y++) {
    const next = new Float32Array(W + 2);
    for (let i = 0; i < W; i++) {
      const x = y % 2 ? W - 1 - i : i, dir = y % 2 ? -1 : 1, o = (y * 3 * W + x) * 4;
      if (px[o + 8 * W] < 128) continue;
      const face = Math.min(1, Math.max(0, 2.2 - 1.6 * Math.hypot((x - HEAD.x) / HEAD.rx, (y - HEAD.y) / HEAD.ry)));
      const want = (0.2 + 0.75 * face) * Math.min(1, (H - y) / 70);   // points per pixel; thinning out at the waist
      const v = want + carry[x + 1] + (rnd() - 0.5) * 0.12, put = v > 0.5 ? 1 : 0, e = v - put;
      carry[x + 1 + dir] += e * 7 / 16; next[x + 1 - dir] += e * 3 / 16; next[x + 1] += e * 5 / 16; next[x + 1 + dir] += e / 16;
      if (!put) continue;
      pos.push(...at(x + rnd() * 0.6, y + rnd() * 0.6, px[o + 4 * W] / 255));
      col.push(px[o] / 255, px[o + 1] / 255, px[o + 2] / 255);
      size.push(2.35 * SCALE / Math.sqrt(0.2 + 0.75 * face));
    }
    carry = next;
  }
  return { count: size.length, pos: new Float32Array(pos), col, size: new Float32Array(size) };
}
