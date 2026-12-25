// The person the name builds: a waist-up bust as a cloud of points, closed all the way round so it can turn. No three.js
// here; Name3D.jsx draws and lights it.
//
// src/portrait.webp is six pictures side by side: the colors of the front, which way it faces (x, y, z as red, green, blue),
// how near it is, how near the back is (white is nearest), which pixels are the person, and the colors of the back.
// The colors of the front are one photo's. The shape of the face was measured from about a hundred photos taken from every side
// up to a full profile; the outline of the skull, the nose and the hair, and the colors of the back, are from a profile photo.
// The glasses were painted out of the picture and are src/glasses.json, lines of [x, y, depth] in pixels, so that they stand
// clear of the face.
import GLASSES from "../glasses.json";
import url from "../portrait.webp";

const W = 512,
  H = 684,
  PANELS = 6,
  SCALE = 1.78,
  TOP = 575; // pixels per picture; glyph units per pixel, and of the top edge
const NEAR = 60,
  FAR = -175,
  AXIS = -52; // depths of white and of black, and of the axis it turns on (pixels)
const HEAD = { x: 245, y: 108, rx: 95, ry: 118 }; // where the face is, in pixels: it gets the finest points
const FRAME = [0.78, 0.76, 0.77]; // the glasses: clear plastic with light edges
const at = (px, py, z) => [
  (px - W / 2) * SCALE,
  TOP - py * SCALE,
  (z - AXIS) * SCALE,
];

// Where the three meanings settle around the bust, and the space it all needs (half, glyph units).
export const HEART = at(318, 318, 12),
  HALO = at(HEAD.x, HEAD.y, -215),
  GROUND = TOP - H * SCALE - 20;
export const HALF = { w: 590, h: 735 };
export const LABELS = [-400, 0, 400].map((x) => [x, GROUND - 50, 0]);

// Resolves to { count, pos, normal, col (sRGB 0..1), rim (how much of the orange light behind it takes, 0..1), size }. The front's points are laid out by error diffusion,
// which spaces them evenly; the back gets fewer, and steps in depth (chin to neck, arm to shirt) are filled in.
export async function loadPortrait(rnd) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const canvas = document.createElement("canvas"),
    row = PANELS * W;
  canvas.width = row;
  canvas.height = H;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, row, H).data,
    pos = [],
    normal = [],
    col = [],
    rims = [],
    size = [];
  const read = (panel, x, y, c = 0) =>
    px[(y * row + panel * W + x) * 4 + c] / 255;
  const inside = (x, y) => x >= 0 && x < W && y < H && read(4, x, y) > 0.5,
    depth = (panel, x, y) => FAR + (NEAR - FAR) * read(panel, x, y);
  const add = (x, y, z, n, rgb, rim, s) => {
    pos.push(...at(x, y, z));
    normal.push(...n);
    col.push(...rgb);
    rims.push(rim);
    size.push(s * SCALE);
  };
  // Which way the back faces, from how its depth changes across a few pixels.
  const behind = (x, y) => {
    const d = (dx, dy) =>
        inside(x + dx, y + dy) ? depth(3, x + dx, y + dy) : -45,
      n = [(d(4, 0) - d(-4, 0)) / 8, (d(0, -4) - d(0, 4)) / 8, -1],
      l = Math.hypot(...n);
    return n.map((v) => v / l);
  };
  let carry = new Float32Array(W + 2);
  for (let y = 0; y < H; y++) {
    const next = new Float32Array(W + 2),
      thin = Math.min(1, (H - y) / 70); // thinning out at the waist
    for (let i = 0; i < W; i++) {
      const x = y % 2 ? W - 1 - i : i,
        dir = y % 2 ? -1 : 1;
      if (!inside(x, y)) continue;
      const n = [0, 1, 2].map((c) => read(1, x, y, c) * 2 - 1),
        z = depth(2, x, y);
      const face = Math.min(
          1,
          Math.max(
            0,
            2.2 -
              1.6 * Math.hypot((x - HEAD.x) / HEAD.rx, (y - HEAD.y) / HEAD.ry),
          ),
        ),
        density = 0.2 + 0.75 * face; // points per pixel
      const r = read(0, x, y, 0),
        gr = read(0, x, y, 1),
        b = read(0, x, y, 2);
      const rim = b > r ? 0.6 : r + gr + b < 0.75 && y < 130 ? 0.1 : 0; // shirt, hair; none on skin, where it looks like a beard or a painted nose
      const zb = depth(3, x, y),
        nb = behind(x, y);
      const ear = z - zb < 9,
        rear = ear ? [r, gr, b] : [0, 1, 2].map((c) => read(5, x, y, c));
      for (
        let k = ((ear ? 0.7 : 0.2) * thin) / Math.max(0.12, -nb[2]) + rnd();
        k >= 1;
        k--
      )
        add(
          x + rnd(),
          y + rnd(),
          zb,
          nb,
          rear,
          ear ? 0 : y < 178 ? 0.04 : 0.12,
          ear ? 1.6 : 3.2,
        );
      // Round the outline, close the space between the front and the back.
      const out = inside(x + 1, y) ? (inside(x - 1, y) ? 0 : -1) : 1;
      if (out && !ear)
        for (let k = rnd(); k < (z - zb) * 0.9 * thin; k++) {
          const t = rnd(),
            c = Math.min(1, Math.max(0, t * 1.6 - 0.3));
          add(
            x,
            y + rnd(),
            z + (zb - z) * t,
            [out * 0.95, 0, 0.6 - 1.2 * t],
            [r, gr, b].map((v, i) => v + (rear[i] - v) * c),
            0,
            2.2,
          );
        }
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ]) {
        if (!inside(x + dx, y + dy)) continue;
        const step = depth(2, x + dx, y + dy) - z,
          s = Math.sign(step),
          dim = y < 205 ? 1 : 0.8;
        if (Math.abs(step) > 4)
          for (let k = rnd(); k < Math.abs(step) * density; k++)
            add(
              x,
              y,
              z + step * rnd(),
              y < 205 ? n : [-s * dx, s * dy, 0.3],
              [r * dim, gr * dim, b * dim],
              0,
              1.7 / Math.sqrt(density),
            );
      }
      // A surface seen edge-on needs more points, or it shows gaps once it turns to face the viewer.
      const v =
          (density * thin) / Math.max(0.35, n[2]) +
          carry[x + 1] +
          (rnd() - 0.5) * 0.12,
        put = Math.max(0, Math.round(v)),
        e = v - put;
      carry[x + 1 + dir] += (e * 7) / 16;
      next[x + 1 - dir] += (e * 3) / 16;
      next[x + 1] += (e * 5) / 16;
      next[x + 1 + dir] += e / 16;
      for (let k = 0; k < put; k++)
        add(
          x + rnd() * 0.6,
          y + rnd() * 0.6,
          z + (k ? rnd() - 0.5 : 0) * 2,
          n,
          [r, gr, b],
          rim,
          (1.5 + 0.5 * face) / Math.sqrt(density),
        );
    }
    carry = next;
  }
  for (const line of GLASSES)
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        d = line[i].map((v, k) => v - a[k]),
        len = Math.hypot(...d);
      for (let k = 0; k < len * 7; k++) {
        const t = rnd(),
          turn = rnd() * 2 * Math.PI,
          u = Math.cos(turn),
          v = Math.sin(turn); // round a thin tube
        add(
          a[0] + d[0] * t + u * 0.5,
          a[1] + d[1] * t - v * 0.5,
          a[2] + d[2] * t + rnd() * 1.4,
          [u * 0.7, v * 0.7, 0.7],
          FRAME,
          0,
          0.8,
        );
      }
    }
  return {
    count: size.length,
    pos: new Float32Array(pos),
    normal: new Float32Array(normal),
    col,
    rim: new Float32Array(rims),
    size: new Float32Array(size),
  };
}
