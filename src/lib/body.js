// The person the name builds, in one place: where the body is, how to scatter points over its skin, and which part of
// it each stroke of 林恩力 turns into. No DOM or renderer here; Name3D.jsx draws it.
//
// The parts are read from the characters themselves:
//   林 is two trees (木木): the two legs, with roots running from the feet.
//   恩 is 因 over a heart (心): its box 囗 is the head, the 大 inside it (a person, arms out) the shoulders and flanks,
//      and 心 is the heart.
//   力 (strength) is two strokes: the two arms.
//
// Written in head-heights with the ground at y 0 (the figure is about 7.7 tall), then moved to glyph units by toStage.
import * as THREE from 'three';

const UNIT = 150, MIDDLE = 3.6;                // glyph units per head-height; the height that sits at the stage's centre
export const toStage = (x, y, z = 0) => new THREE.Vector3(x * UNIT, (y - MIDDLE) * UNIT, z * UNIT);
export const HALF = { w: 3.95 * UNIT, h: 4.6 * UNIT };       // half the space the figure needs, roots and sparks included
export const HEART = toStage(0, 5.55, 0.3);
export const HANDS = [-1, 1].map(s => toStage(s * 3.5, 7.4, 0.25));
// Where each character's word goes once it is part of the body: by the shin, the ribs and under the arm (the edge of the
// word that faces the body).
export const LABELS = [toStage(-1.15, 1.7), toStage(0.95, 4.9), toStage(-1.1, 5.6)];

// ---- The skin: rounded cones and ellipsoids melted together. ci is the character each part comes from.
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
function solids() {
  const out = [];
  const cone = (ci, a, b, ra, rb) => out.push({ ci, a, ab: b.clone().sub(a), ra, rb, area: Math.PI * (ra + rb) * a.distanceTo(b) });
  const egg = (ci, c, r) => out.push({ ci, c, r, area: 4 * Math.PI * ((r.x * r.y) ** 1.6 / 3 + (r.x * r.z) ** 1.6 / 3 + (r.y * r.z) ** 1.6 / 3) ** (1 / 1.6) });
  egg(1, V(0, 7.22, 0.03), V(0.35, 0.44, 0.41));                  // skull
  egg(1, V(0, 6.98, 0.1), V(0.25, 0.3, 0.3));                     // jaw
  cone(1, V(0, 6.2, -0.05), V(0, 6.85, 0), 0.2, 0.17);            // neck
  egg(1, V(0, 5.62, 0), V(0.72, 0.72, 0.4));                      // ribs
  egg(1, V(0, 4.8, 0), V(0.5, 0.62, 0.31));                       // waist
  egg(0, V(0, 4.12, -0.02), V(0.58, 0.42, 0.37));                 // hips
  for (const s of [-1, 1]) {
    egg(1, V(s * 0.31, 5.83, 0.23), V(0.33, 0.25, 0.19));         // chest
    cone(1, V(s * 0.12, 6.45, -0.06), V(s * 0.75, 6.2, -0.03), 0.16, 0.18);
    egg(2, V(s * 0.86, 6.14), V(0.27, 0.28, 0.26));               // shoulder
    cone(2, V(s * 0.86, 6.14), V(s * 1.9, 6.4, -0.04), 0.21, 0.14);
    egg(2, V(s * 1.35, 6.32, 0.03), V(0.36, 0.19, 0.18));         // upper arm
    cone(2, V(s * 1.9, 6.4, -0.04), V(s * 2.85, 6.98, 0.12), 0.155, 0.085);
    egg(2, V(s * 2.2, 6.58, 0.02), V(0.34, 0.17, 0.16));          // forearm
    const palm = V(s * 3.03, 7.1, 0.15);
    egg(2, palm, V(0.17, 0.15, 0.075));
    [[0.1, 0.42], [0.38, 0.47], [0.66, 0.45], [0.94, 0.38], [1.75, 0.3]].forEach(([a, l]) =>      // fingers, then the thumb
      cone(2, palm.clone().add(V(s * Math.cos(a) * 0.1, Math.sin(a) * 0.1)), palm.clone().add(V(s * Math.cos(a) * l, Math.sin(a) * l, 0.05)), 0.045, 0.03));
    cone(0, V(s * 0.34, 4.0), V(s * 0.6, 2.12, 0.05), 0.36, 0.2);                                 // thigh
    cone(0, V(s * 0.6, 2.12, 0.05), V(s * 0.8, 0.32, -0.05), 0.19, 0.1);                          // shin
    egg(0, V(s * 0.67, 1.5, -0.08), V(0.2, 0.5, 0.21));                                           // calf
    egg(0, V(s * 0.87, 0.13, 0.2), V(0.16, 0.12, 0.4));                                           // foot
  }
  return out;
}

const q = new THREE.Vector3();
function distance(o, p) {
  if (o.c) {
    q.copy(p).sub(o.c).divide(o.r);
    const k0 = q.length();
    return k0 * (k0 - 1) / (q.divide(o.r).length() || 1);
  }
  q.copy(p).sub(o.a);
  const h = Math.min(1, Math.max(0, q.dot(o.ab) / o.ab.lengthSq()));
  return q.addScaledVector(o.ab, -h).length() - (o.ra + (o.rb - o.ra) * h);
}
function field(all, p) {
  const K = 0.09;                                // how softly neighbouring parts melt into each other
  let d = 1e9;
  for (const o of all) { const e = distance(o, p), h = Math.max(K - Math.abs(d - e), 0) / K; d = Math.min(d, e) - h * h * K / 4; }
  return d;
}

// `count` points spread evenly over the skin: { p, normal, ci }, in glyph units.
export function skin(count, rnd) {
  const all = solids(), sum = all.reduce((a, o) => a + o.area, 0), out = [], p = V(0, 0), n = V(0, 0), u = V(0, 0), w = V(0, 0), E = 0.004;
  while (out.length < count) {
    let pick = rnd() * sum, o = all[0];
    for (const c of all) { o = c; pick -= c.area; if (pick <= 0) break; }
    const a = rnd() * Math.PI * 2;
    if (o.c) {
      const z = rnd() * 2 - 1, r = Math.sqrt(1 - z * z);
      p.set(r * Math.cos(a), r * Math.sin(a), z).multiply(o.r).add(o.c);
    } else {
      const h = rnd(), r = o.ra + (o.rb - o.ra) * h;
      u.set(0, 0, 1).cross(o.ab).normalize(); w.copy(o.ab).cross(u).normalize();
      p.copy(o.a).addScaledVector(o.ab, h).addScaledVector(u, r * Math.cos(a)).addScaledVector(w, r * Math.sin(a));
    }
    if (field(all, p) < -0.05) continue;         // inside another part
    for (let k = 0; k < 3; k++) {                // slide onto the melted surface
      const d = field(all, p);
      n.set(field(all, w.copy(p).setX(p.x + E)) - d, field(all, w.copy(p).setY(p.y + E)) - d, field(all, w.copy(p).setZ(p.z + E)) - d).normalize();
      p.addScaledVector(n, -d);
    }
    out.push({ p: toStage(p.x, p.y, p.z), normal: n.clone(), ci: o.ci });
  }
  return out;
}

// ---- The bones: for each stroke of the name, in writing order, the points it bends through in the body. Each runs the
// way its stroke is written as far as it can, so strokes swing into place rather than turning inside out.
const heart = pts => pts.map(([x, y]) => [x * 0.46, 5.55 + y * 0.46, 0.2]);
export const BONES = [
  // 林, left tree then right: crossbar to hip, trunk to leg, the two sweeping strokes to a root and a foot.
  [[-0.62, 4.3], [-0.3, 4.08, 0.1], [0, 4.0, 0.12]],
  [[-0.36, 3.85], [-0.6, 2.12, 0.05], [-0.8, 0.3]],
  [[-0.85, 0.2], [-1.35, 0.02, 0.05], [-2.1, -0.22, 0.1]],
  [[-0.8, 0.25], [-0.68, 0.05, 0.3], [-0.35, -0.2, 0.4]],
  [[0, 4.0, 0.12], [0.3, 4.08, 0.1], [0.62, 4.3]],
  [[0.36, 3.85], [0.6, 2.12, 0.05], [0.8, 0.3]],
  [[0.8, 0.25], [0.68, 0.05, 0.3], [0.35, -0.2, 0.4]],
  [[0.85, 0.2], [1.35, 0.02, 0.05], [2.1, -0.22, 0.1]],
  // 恩: 囗 (two strokes, and the closing one after 大) draws the head; 大 the shoulders and flanks; 心 the heart.
  [[-0.22, 7.52], [-0.33, 7.2], [-0.2, 6.8]],
  [[-0.16, 7.58], [0.08, 7.64], [0.29, 7.45], [0.32, 7.15], [0.2, 6.8]],
  [[-0.8, 6.2], [-0.35, 6.27, 0.1], [0, 6.2, 0.14], [0.35, 6.27, 0.1], [0.8, 6.2]],
  [[-0.62, 5.95], [-0.6, 5.35], [-0.42, 4.75], [-0.48, 4.35]],
  [[0.62, 5.95], [0.6, 5.35], [0.42, 4.75], [0.48, 4.35]],
  [[-0.17, 6.75], [0, 6.67, 0.05], [0.17, 6.75]],
  heart([[-0.62, 0.62], [-0.86, 0.3], [-0.7, -0.1]]),
  heart([[-0.5, -0.36], [0, -0.86], [0.55, -0.32], [0.84, 0.16]]),
  heart([[-0.4, 0.74], [-0.16, 0.64], [0, 0.4]]),
  heart([[0.1, 0.52], [0.4, 0.76], [0.74, 0.5]]),
  // 力: the hooked stroke is the right-hand arm, the sweep the left.
  [[0.85, 6.14], [1.38, 6.3], [1.9, 6.4], [2.4, 6.7, 0.05], [2.95, 7.05, 0.12]],
  [[-0.85, 6.14], [-1.38, 6.3], [-1.9, 6.4], [-2.4, 6.7, 0.05], [-2.95, 7.05, 0.12]],
].map(pts => new THREE.CatmullRomCurve3(pts.map(p => toStage(...p)), false, 'centripetal'));
// How thick each becomes, in glyph units: limbs heavy, head and flanks lighter, the heart finest.
export const BONE_WEIGHT = [15, 24, 13, 13, 15, 24, 13, 13, 11, 11, 15, 12, 12, 10, 12, 13, 12, 12, 20, 20];

// ---- The roots: each winds outwards from a foot over the ground and forks. Returns curves running from foot to tip.
export function roots(rnd) {
  const out = [];
  const grow = (from, dir, len, depth) => {
    const pts = [from.clone()], p = from.clone();
    let a = dir;
    for (let i = 0; i < 6; i++) {
      a += (rnd() - 0.5) * 0.8;
      p.add(V(Math.cos(a) * len / 6, -(0.02 + 0.05 * rnd()), Math.sin(a) * len / 6 * 0.75));
      pts.push(p.clone());
      if (depth < 2 && i > 0 && rnd() < 0.5) grow(p, a + (rnd() < 0.5 ? -0.8 : 0.8), len * 0.55, depth + 1);
    }
    out.push(new THREE.CatmullRomCurve3(pts.map(v => toStage(v.x, v.y, v.z))));
  };
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) grow(V(s * 0.86, 0.1, 0.1), (s < 0 ? Math.PI : 0) + (i / 5 - 0.5) * 2.7, 1.5 + rnd() * 1.1, 0);
  return out;
}
