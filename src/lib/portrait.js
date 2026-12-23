// The person the name builds: a waist-up bust as a cloud of points, closed all the way round so it can turn. No three.js
// here; Name3D.jsx draws and lights it.
//
// src/portrait.webp is five pictures side by side, made from one photo: its colors, which way the surface faces (x, y, z as
// red, green, blue), how near the front is, how near the back is (white is nearest), and which pixels are the person. Skin
// is shown in its own color; cloth only by how light it is, since Name3D.jsx gives it the theme's.
import url from '../portrait.webp';

const W = 512, H = 684, SCALE = 1.78, TOP = 575;                   // pixels per picture; glyph units per pixel, and of the top edge
const NEAR = 60, FAR = -175, AXIS = -52;                           // depths of white and of black, and of the axis it turns on (pixels)
const HEAD = { x: 245, y: 108, rx: 95, ry: 118 };                  // where the face is, in pixels: it gets the finest points
const HAIR = [0.1, 0.09, 0.1], CLOTH = [0.2, 0.35, 0.5];             // the back, which the photo does not show
const at = (px, py, z) => [(px - W / 2) * SCALE, TOP - py * SCALE, (z - AXIS) * SCALE];

// Where the three meanings settle around the bust, and the space it all needs (half, glyph units).
export const HEART = at(318, 318, 12), HALO = at(HEAD.x, HEAD.y, -215), GROUND = TOP - H * SCALE - 20;
export const HALF = { w: 590, h: 735 };
export const LABELS = [-400, 0, 400].map(x => [x, GROUND - 50, 0]);

// Resolves to { count, pos, normal, col (sRGB 0..1), warm (1 skin, 0 cloth), size }. The front's points are laid out by error diffusion,
// which spaces them evenly; the back gets fewer, and steps in depth (chin to neck, arm to shirt) are filled in.
export async function loadPortrait(rnd) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const canvas = document.createElement('canvas'), row = 5 * W;
  canvas.width = row; canvas.height = H;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, row, H).data, pos = [], normal = [], col = [], warmth = [], size = [];
  const read = (panel, x, y, c = 0) => px[(y * row + panel * W + x) * 4 + c] / 255;
  const inside = (x, y) => x >= 0 && x < W && y < H && read(4, x, y) > 0.5, depth = (panel, x, y) => FAR + (NEAR - FAR) * read(panel, x, y);
  const add = (x, y, z, n, rgb, warm, s) => { pos.push(...at(x, y, z)); normal.push(...n); col.push(...rgb); warmth.push(warm); size.push(s * SCALE); };
  // Which way the back faces, from how its depth changes across a few pixels.
  const behind = (x, y) => {
    const d = (dx, dy) => (inside(x + dx, y + dy) ? depth(3, x + dx, y + dy) : FAR / 2), n = [(d(4, 0) - d(-4, 0)) / 8, (d(0, -4) - d(0, 4)) / 8, -1], l = Math.hypot(...n);
    return n.map(v => v / l);
  };
  let carry = new Float32Array(W + 2);
  for (let y = 0; y < H; y++) {
    const next = new Float32Array(W + 2), thin = Math.min(1, (H - y) / 70);        // thinning out at the waist
    for (let i = 0; i < W; i++) {
      const x = y % 2 ? W - 1 - i : i, dir = y % 2 ? -1 : 1;
      if (!inside(x, y)) continue;
      const n = [0, 1, 2].map(c => read(1, x, y, c) * 2 - 1), z = depth(2, x, y);
      const face = Math.min(1, Math.max(0, 2.2 - 1.6 * Math.hypot((x - HEAD.x) / HEAD.rx, (y - HEAD.y) / HEAD.ry))), density = 0.2 + 0.75 * face;   // points per pixel
      const r = read(0, x, y, 0), gr = read(0, x, y, 1), b = read(0, x, y, 2), warm = y < 200 ? 1 : Math.min(1, Math.max(0, 0.5 + (r - b) * 5));
      if (rnd() < 0.14 * thin) add(x, y, depth(3, x, y), behind(x, y), y < 165 ? HAIR : CLOTH, y < 165 ? 1 : 0, 3.6);
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        if (!inside(x + dx, y + dy)) continue;
        const step = depth(2, x + dx, y + dy) - z, s = Math.sign(step);
        if (Math.abs(step) > 4) for (let k = rnd(); k < Math.abs(step) * density; k++) add(x, y, z + step * rnd(), [-s * dx, s * dy, 0.3], [r * 0.8, gr * 0.8, b * 0.8], warm, 1.7 / Math.sqrt(density));
      }
      // A surface seen edge-on needs more points, or it shows gaps once it turns to face the viewer.
      const v = density * thin / Math.max(0.35, n[2]) + carry[x + 1] + (rnd() - 0.5) * 0.12, put = Math.max(0, Math.round(v)), e = v - put;
      carry[x + 1 + dir] += e * 7 / 16; next[x + 1 - dir] += e * 3 / 16; next[x + 1] += e * 5 / 16; next[x + 1 + dir] += e / 16;
      for (let k = 0; k < put; k++) add(x + rnd() * 0.6, y + rnd() * 0.6, z + (k ? rnd() - 0.5 : 0) * 2, n, [r, gr, b], warm, (1.5 + 0.5 * face) / Math.sqrt(density));
    }
    carry = next;
  }
  return { count: size.length, pos: new Float32Array(pos), normal: new Float32Array(normal), col, warm: new Float32Array(warmth), size: new Float32Array(size) };
}
