// 林恩力 in 3D: the name is written, then each character turns into what it means.
//
// Writing. The printed outlines are not used. Each stroke is redrawn as a ribbon of tinted glass along a smooth curve
// through its median: heavy where the brush lands, thinning as it lifts, corners rounded off. Between strokes the brush
// lifts off the page for a moment (longer between characters); nothing joins one stroke to the next. Behind the name is a
// painted landscape of what it means (src/lib/backdrop.js: a misty forest, a lotus pond, a mountain under the sun), so
// each glass character bends the light of its own meaning; it is veiled while the particle pictures and the seal play.
//
// Meaning. Once written, each character breaks into soft particles that drift into a picture of its meaning:
// 林 a forest of conifers in the wind, 恩 (grace) a lotus breathing on the water, 力 (force) a burst of energy pulsing outwards, each
// with its word underneath.
//
// Fusing. The three pictures are then drawn into the middle, spiral through each other and settle as one thing: the
// name again, as a red seal filling the screen, the way a signed piece of calligraphy ends. The seal lifts away and the writing restarts. The name sways throughout; one sway takes
// exactly one loop, so the loop has no seam.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CELL, CHARS, STROKES, medianLengths, readAccent, readPalette } from '../lib/name.js';
import { paintBackdrop } from '../lib/backdrop.js';

const MEANINGS = ['forest', 'grace', 'force'];
const GAP = 60, MID_Y = 388;                    // glyph units; the glyph box runs from y -124 to 900
const TILT = [4, -2, 3];                        // degrees per character, the same loose hand as the 2D name
const SPEED = 0.6;                              // writing speed (smaller is faster)
const HOLD = 1200, STAGGER = 450, MORPH = 1800, SHOW = 3600, FUSE = 2400, STAMP = 2200, LEAVE = 1300, REST = 400;   // ms
const FOV = 30;
const RING = 16, FLAT = 0.72;                   // points around a ribbon; how much it is pressed flat against the page
const LIFT = 350;                               // ms the brush is off the page between characters
const FILL = 0.9;                               // how much of the screen's height (or width) the seal fills
const PER_CHAR = 1700;                          // particles per character
const BACK_Z = 1.6;                             // how far behind the name the landscape hangs (world units: one character is 1)
const VEIL_PIC = 0.6, VEIL_SEAL = 0.88;         // how much the landscape fades into the page under the pictures, and the seal

// Glass: clear, polished and thick, so the landscape behind is bent (and split into its colors at the edges) as it
// passes through. The stroke's color tints the glass from inside, deeper where it is thicker (attenuation), rather than
// painting its surface; the landscape and three softboxes are reflected in its clear coat. thickness is in glyph units,
// attenuationDistance in world units (one character).
const glass = () => new THREE.MeshPhysicalMaterial({
  metalness: 0, roughness: 0.02, transmission: 1, thickness: 170, ior: 1.52, dispersion: 5, attenuationDistance: 0.35,
  clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, envMapIntensity: 1.5, emissiveIntensity: 0.06, iridescence: 0.2, iridescenceIOR: 1.3, transparent: true,
});

// The landscape, as an opaque plane filling the view: glass only shows what is drawn behind it. Towards the edges of the
// stage, and by uVeil, it fades into the page's own background.
const BACK_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const BACK_FRAG = `
uniform sampler2D map; uniform float uVeil; uniform vec3 uBg; varying vec2 vUv;
void main() {
  float edge = smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.93, vUv.x) * smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
  gl_FragColor = vec4(mix(uBg, texture2D(map, vUv).rgb, edge * (1.0 - uVeil)), 1.0);
  #include <colorspace_fragment>
}`;

function shapeFrom(d) {
  const shape = new THREE.Shape(), tok = d.match(/[MLQCZ]|-?\d+(?:\.\d+)?/g);
  let i = 0;
  const n = () => +tok[i++];
  while (i < tok.length) {
    const c = tok[i++];
    if (c === 'M') shape.moveTo(n(), n());
    else if (c === 'L') shape.lineTo(n(), n());
    else if (c === 'Q') shape.quadraticCurveTo(n(), n(), n(), n());
    else if (c === 'C') shape.bezierCurveTo(n(), n(), n(), n(), n(), n());
    else if (c === 'Z') shape.closePath();
    else throw new Error('stroke data: unexpected path token ' + c);
  }
  return shape;
}

// How heavy each stroke is: the area of its printed outline over its length, so the ribbons keep the weight of the type.
const weights = () => STROKES.map(s => {
  const area = Math.abs(THREE.ShapeUtils.area(shapeFrom(s.d).getPoints(8))), cum = medianLengths(s.median);
  return THREE.MathUtils.clamp(area / cum[cum.length - 1], 45, 120);
});

const ease = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clamp01 = x => Math.min(1, Math.max(0, x));
const mix = (a, b, t) => a + (b - a) * t;
// Rounds a ribbon's end off: 1 away from the end, falling to 0 over one radius.
const cap = (d, r) => (d >= r ? 1 : Math.sqrt(1 - (1 - d / r) ** 2));
// Repeatable random numbers, so the forest, the lotus and the burst look the same on every visit.
function seeded(seed) {
  let a = seed;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// A ribbon along `curve` whose radius follows radiusAt(0..1). Rings are laid in order, so drawing a range of the index
// shows any stretch of it.
function ribbon(curve, len, radiusAt) {
  const rings = Math.max(8, Math.ceil(len / 7)), pts = curve.getSpacedPoints(rings);
  const pos = new Float32Array((rings + 1) * RING * 3), index = [];
  const t = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) {
    curve.getTangentAt(i / rings, t);
    side.set(-t.y, t.x, 0).normalize();           // across the stroke, in the page
    up.crossVectors(t, side);                     // off the page
    const r = radiusAt(i / rings);
    for (let j = 0; j < RING; j++) {
      const a = (j / RING) * Math.PI * 2, c = r * Math.cos(a), s = r * FLAT * Math.sin(a), o = (i * RING + j) * 3;
      pos[o] = pts[i].x + side.x * c + up.x * s;
      pos[o + 1] = pts[i].y + side.y * c + up.y * s;
      pos[o + 2] = pts[i].z + side.z * c + up.z * s;
    }
    if (i < rings) for (let j = 0; j < RING; j++) {
      const a = i * RING + j, b = i * RING + (j + 1) % RING;
      index.push(a, b, a + RING, b, b + RING, a + RING);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return { geo, rings, pts };
}

// ---- The three meanings. Each returns one particle's place in the picture (glyph units around the character's
// centre), its color and size, and `at(sec, out)`, which writes where it is `sec` seconds in and returns its opacity.

const FOREST = { greens: ['#1f6b45', '#2f8f5b', '#58b676', '#8fd08a'], trunk: '#8a5a3c' };
function forest(rnd) {
  const trees = [-410, -275, -140, -5, 135, 270, 405].map(x => { const h = 470 + rnd() * 400; return { x: x + (rnd() - 0.5) * 50, z: (rnd() - 0.5) * 320, h, r: h * 0.25 }; });
  return () => {
    const t = trees[Math.floor(rnd() * trees.length)], trunk = rnd() < 0.1;
    // Canopy: a cone in three tiers, denser low down. up = how far up the tree (the top sways most).
    const k = trunk ? 0 : 1 - Math.cbrt(rnd()), up = trunk ? rnd() * 0.2 : 0.16 + 0.84 * k;
    const rad = trunk ? 9 * rnd() : t.r * (1 - k) * (0.7 + 0.45 * (1 - (k * 3) % 1)) * Math.sqrt(rnd()), a = rnd() * Math.PI * 2;
    const x = t.x + rad * Math.cos(a), y = -430 + up * t.h, z = t.z + rad * Math.sin(a), ph = t.x * 0.004 + rnd() * 0.6;
    return {
      color: trunk ? FOREST.trunk : FOREST.greens[Math.floor(rnd() * 4)], size: trunk ? 13 : 12 + rnd() * 10,
      at(sec, out) { out.set(x + Math.sin(sec * 1.4 + ph) * 16 * up * up, y, z); return 1; }      // wind
    };
  };
}

const GRACE = { petals: ['#f0628a', '#ff8fab', '#ffb3c6', '#ffc8d6'], heart: '#ffc971', water: '#9fd3e6' };
function grace(rnd) {
  // A lotus seen from the side, the way it is usually drawn: pointed petals fanned upwards, tallest in the middle, a
  // second row showing between them from behind, a golden heart, and two ripples on the water under it.
  const fan = (n, spread, len, z) => Array.from({ length: n }, (_, i) => { const a = n === 1 ? 0 : (i / (n - 1) * 2 - 1) * spread; return { a, len: len * (1 - 0.28 * Math.abs(a) / spread), z }; });
  const petals = [...fan(5, 1.05, 520, 40), ...fan(6, 1.3, 440, -50)];
  return () => {
    const kind = rnd(), u = rnd() ** 0.8, edge = rnd() < 0.4 ? (rnd() < 0.5 ? -1 : 1) : rnd() * 2 - 1;   // many particles sit on the petal's edge, to draw its outline
    const pt = petals[Math.floor(rnd() * petals.length)], ra = rnd() * Math.PI * 2, rr = 55 * Math.cbrt(rnd()), ring = rnd() < 0.5 ? 300 : 430;
    return {
      color: kind < 0.07 ? GRACE.heart : kind < 0.2 ? GRACE.water : GRACE.petals[Math.min(3, Math.floor(u * 4))],
      size: kind < 0.2 ? 11 : 10 + rnd() * 8,
      at(sec, out) {
        if (kind < 0.07) out.set(rr * Math.cos(ra), -250 + rr * 0.7 * Math.sin(ra), 30);                                          // heart
        else if (kind < 0.2) { const g = ring + 18 * Math.sin(sec * 1.2 + ring); out.set(g * Math.cos(ra), -330 + 0.16 * g * Math.sin(ra), g * 0.5 * Math.sin(ra)); }   // ripples
        else {
          const ang = pt.a * (1 + 0.08 * Math.sin(sec * 1.1)), half = 0.19 * pt.len * Math.sin(Math.PI * u) ** 0.9 * (1 - 0.35 * u);    // the bloom breathes
          const along = pt.len * u, across = half * edge;
          out.set(Math.sin(ang) * along + Math.cos(ang) * across, -290 + Math.cos(ang) * along - Math.sin(ang) * across, pt.z + 70 * Math.sin(Math.PI * u) * Math.sign(pt.z));
        }
        return 1;
      }
    };
  };
}

const FORCE = { colors: ['#ffe14d', '#ffb020', '#ff7f27', '#ff3d1a'], reach: 520, speed: 230 };
function force(rnd) {
  // Energy leaving a centre: particles run out along 28 rays, and shock rings expand between them, over and over.
  return () => {
    const ring = rnd() < 0.3, a = ring ? rnd() * Math.PI * 2 : (Math.floor(rnd() * 28) / 28) * Math.PI * 2 + (rnd() - 0.5) * 0.035;
    const r0 = ring ? Math.floor(rnd() * 3) / 3 * FORCE.reach + rnd() * 10 : rnd() * FORCE.reach, dz = (rnd() - 0.5) * 0.25, base = 10 + rnd() * 10;
    const p = {
      color: FORCE.colors[0], size: base,
      at(sec, out) {
        const r = (r0 + sec * FORCE.speed) % FORCE.reach, k = r / FORCE.reach;
        out.set(Math.cos(a) * r, -20 + Math.sin(a) * r, dz * r);
        p.color = FORCE.colors[Math.min(3, Math.floor(k * 4))];                    // hot at the centre, red at the edge
        p.size = base * (1.5 - 0.8 * k);
        return Math.sin(Math.PI * Math.min(1, k * 1.15)) ** 0.5;                   // born at the centre, gone at the edge
      }
    };
    return p;
  };
}
const PICTURES = [forest, grace, force];

// ---- The seal the three pictures fuse into: the name in a column inside a frame, in the theme's orange. Returns one
// point per particle (glyph units around the middle of the stage), shuffled so every picture feeds every part of the seal.
// Laid out at this size, then scaled at run time to fill the screen (see resize()).
const SEAL_FALLBACK = '#ffa500', SEAL = { size: 330, pitch: 350, w: 440, h: 1150 };
function sealPoints(count, rnd) {
  const k = SEAL.size / CELL, pts = [], frame = Math.round(count * 0.17);
  for (let i = 0; i < frame; i++) {
    // A point on the frame's outline, a few units thick.
    const d = rnd() * 2 * (SEAL.w + SEAL.h), t = (rnd() - 0.5) * 14, hw = SEAL.w / 2 + t, hh = SEAL.h / 2 + t;
    pts.push(d < SEAL.w ? [d - SEAL.w / 2, hh] : d < 2 * SEAL.w ? [d - 1.5 * SEAL.w, -hh] : d < 2 * SEAL.w + SEAL.h ? [hw, d - 2 * SEAL.w - SEAL.h / 2] : [-hw, d - 2 * SEAL.w - 1.5 * SEAL.h]);
  }
  // The rest fill the printed strokes of the three characters, evenly by area.
  const tris = [];
  let area = 0;
  STROKES.forEach(s => {
    const c = shapeFrom(s.d).getPoints(6);
    if (c.length > 1 && c[0].equals(c[c.length - 1])) c.pop();
    for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(c, [])) {
      const A = c[a], B = c[b], C = c[d], ar = Math.abs((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y)) / 2;
      tris.push({ A, B, C, ar, row: (1 - s.ci) * SEAL.pitch }); area += ar;
    }
  });
  while (pts.length < count) {
    let pick = rnd() * area, t = tris[0];
    for (const c of tris) { t = c; pick -= c.ar; if (pick <= 0) break; }
    let u = rnd(), v = rnd();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const x = t.A.x + (t.B.x - t.A.x) * u + (t.C.x - t.A.x) * v, y = t.A.y + (t.B.y - t.A.y) * u + (t.C.y - t.A.y) * v;
    pts.push([(x - CELL / 2) * k, (y - MID_Y) * k + t.row]);
  }
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
  return pts;
}

const POINT_VERT = `
attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
uniform float uScale; varying float vAlpha; varying vec3 vColor;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uScale / -mv.z;
  vAlpha = aAlpha; vColor = aColor;
}`;
const POINT_FRAG = `
varying float vAlpha; varying vec3 vColor;
void main() {
  float a = smoothstep(0.5, 0.2, length(gl_PointCoord - 0.5)) * vAlpha;   // a soft round dot
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor, a);
  #include <colorspace_fragment>
}`;

function start(host, labels, paused) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.prepend(renderer.domElement);
  const scene = new THREE.Scene(), pmrem = new THREE.PMREMGenerator(renderer);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  const backMat = new THREE.ShaderMaterial({ vertexShader: BACK_VERT, fragmentShader: BACK_FRAG, depthWrite: false,
    uniforms: { map: { value: null }, uVeil: { value: 0 }, uBg: { value: new THREE.Color() } } });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), backMat);
  back.position.z = -BACK_Z; back.renderOrder = -1; scene.add(back);
  const canvasTexture = canvas => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };

  // What the glass reflects: the same three panels wrapped round a sphere, and three bright softboxes for highlights.
  function environment(night) {
    const pano = document.createElement('canvas'); pano.width = 1024; pano.height = 512;
    paintBackdrop(pano, { dark: night });
    const env = new THREE.Scene(), tex = canvasTexture(pano), made = [];
    const add = (geo, mat, at) => { const m = new THREE.Mesh(geo, mat); if (at) { m.position.set(...at); m.lookAt(0, 0, 0); } env.add(m); made.push(m); };
    add(new THREE.SphereGeometry(10, 48, 24), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }));
    for (const [at, sw, sh, i] of [[[-4, 5, 5], 4, 2, 7], [[6, 1, 3], 1.4, 4, 3.5], [[0, -3, 6], 7, 0.5, 1.6]])
      add(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }), at);
    const out = pmrem.fromScene(env, 0.02).texture;
    made.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); tex.dispose();
    return out;
  }

  // The page's background (re-read when the theme toggles): the clear color, what the landscape fades into, and
  // whether to paint it by day or by night.
  let dark = null, paintedFor = '';
  function backdrop() {
    const bg = new THREE.Color(getComputedStyle(document.body).backgroundColor), hsl = {};
    renderer.setClearColor(bg, 1); backMat.uniforms.uBg.value.copy(bg);
    const night = bg.getHSL(hsl).l < 0.5;
    if (night !== dark) { dark = night; scene.environment?.dispose(); scene.environment = environment(night); }
  }
  // Paints the landscape at the stage's size (a new texture each time: the canvas changes size).
  function paint(stacked) {
    const k = Math.min(devicePixelRatio, 1.5), pw = Math.min(2048, Math.round(w * k)), ph = Math.min(2048, Math.round(h * k)), key = [pw, ph, stacked, dark].join();
    if (key === paintedFor) return;
    paintedFor = key;
    const c = document.createElement('canvas'); c.width = pw; c.height = ph;
    paintBackdrop(c, { stacked, dark });
    backMat.uniforms.map.value?.dispose(); backMat.uniforms.map.value = canvasTexture(c);
  }
  // Soft light: mostly even sky light, a gentle key from the upper left and a faint fill, so the ribbons shade without glare.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xa9b0c4, 2.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(-2, 3, 5); scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.35); fill.position.set(4, -1, 3); scene.add(fill);

  // pivot sways; content is the name in glyph units, scaled so one character is one world unit.
  const pivot = new THREE.Group(), content = new THREE.Group();
  content.scale.setScalar(1 / CELL);
  pivot.add(content); scene.add(pivot);

  // The brush tip while writing: a bead that closes the open end of the ribbon.
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), glass());
  head.visible = false; content.add(head);

  // The particles of all three characters, in one draw.
  const COUNT = PER_CHAR * CHARS.length;
  const pPos = new Float32Array(COUNT * 3), pCol = new Float32Array(COUNT * 3), pSize = new Float32Array(COUNT), pAlpha = new Float32Array(COUNT);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('aColor', new THREE.BufferAttribute(pCol, 3));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
  pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlpha, 1));
  const pMat = new THREE.ShaderMaterial({ vertexShader: POINT_VERT, fragmentShader: POINT_FRAG, uniforms: { uScale: { value: 1 } }, transparent: true, depthWrite: false });
  const points = new THREE.Points(pGeo, pMat);
  points.frustumCulled = false; points.visible = false; content.add(points);

  const weight = weights(), span = 3 * CELL + 2 * GAP;
  const seal = sealPoints(COUNT, seeded(11)), sealColor = new THREE.Color();
  let segs = [], parts = [], centres = [], end = 0, morphAt = 0, fuseAt = 0, leaveAt = 0, total = 1, grow = 1;

  // Lays the strokes of the name out in writing order, and gives
  // every particle a place on a stroke to start from and a place in its character's picture to go to.
  function build(vertical) {
    segs.forEach(s => { content.remove(s.mesh); s.mesh.geometry.dispose(); s.mat.dispose(); });
    segs = []; parts = [];
    const offset = ci => ci * (CELL + GAP) + CELL / 2 - span / 2;
    centres = CHARS.map((_, ci) => new THREE.Vector3(vertical ? 0 : offset(ci), vertical ? -offset(ci) : 0, 0));
    const place = (ci, [x, y], z) => {
      const a = THREE.MathUtils.degToRad(TILT[ci]), dx = x - CELL / 2, dy = y - MID_Y;
      return new THREE.Vector3(centres[ci].x + dx * Math.cos(a) - dy * Math.sin(a), centres[ci].y + dx * Math.sin(a) + dy * Math.cos(a), z);
    };
    const add = (curve, len, radiusAt, dur, pause, n, ci) => {
      const mat = glass();
      const r = ribbon(curve, len, radiusAt), mesh = new THREE.Mesh(r.geo, mat);
      content.add(mesh);
      segs.push({ ...r, mesh, mat, curve, len, radiusAt, dur, pause, n, ci });
    };
    let prev = null;
    STROKES.forEach((s, i) => {
      const m = s.median, last = m.length - 1;
      // Each stroke bows a little off the page and sits a hair above the one before, so crossings layer like ink.
      const curve = new THREE.CatmullRomCurve3(m.map((p, k) => place(s.ci, p, s.si * 6 + 28 * Math.sin(Math.PI * k / last))), false, 'centripetal');
      const len = curve.getLength();
      // The brush lifts between strokes for as long as it takes to travel to the next one, longer between characters.
      const pause = !prev ? 0 : prev.ci !== s.ci ? LIFT : 110 + prev.curve.getPoint(1).distanceTo(curve.getPoint(0)) * 0.22;
      // The brush: lands heavy, swells slightly, thins as it lifts; both ends rounded.
      const r0 = weight[i] * 0.56;
      const body = t => r0 * Math.max(0.42, 1 + 0.18 * Math.sin(Math.PI * t) - 0.55 * t ** 2.5);
      add(curve, len, t => { const r = body(t); return r * cap(t * len, r) * cap((1 - t) * len, r); }, (350 + len * 0.8) * SPEED, pause, s.n, s.ci);
      prev = { curve, ci: s.ci };
    });
    let t = 300;
    segs.forEach(s => { t += s.pause; s.start = t; t += s.dur; });
    end = t; morphAt = end + HOLD; fuseAt = morphAt + (CHARS.length - 1) * STAGGER + MORPH + SHOW; leaveAt = fuseAt + FUSE + STAMP; total = leaveAt + LEAVE + REST;

    const rnd = seeded(7), tan = new THREE.Vector3();
    CHARS.forEach((_, ci) => {
      const strokes = segs.filter(s => s.ci === ci), sum = strokes.reduce((a, s) => a + s.len, 0), next = PICTURES[ci](rnd);
      for (let k = 0; k < PER_CHAR; k++) {
        // Start: a random spot on one of this character's strokes (longer strokes get more).
        let pick = rnd() * sum, s = strokes[0];
        for (const c of strokes) { s = c; pick -= c.len; if (pick <= 0) break; }
        const u = rnd(), src = s.curve.getPointAt(u), r = s.radiusAt(u) * 0.85 * (rnd() * 2 - 1);
        s.curve.getTangentAt(u, tan);
        src.x += -tan.y * r; src.y += tan.x * r; src.z += s.radiusAt(u) * FLAT * 0.6;
        parts.push({ ci, seg: s, src, delay: rnd(), swirl: rnd() * Math.PI * 2, pic: next(), seal: seal[parts.length], sealSize: 9 + rnd() * 5 });
      }
    });
  }

  const cStroke = new THREE.Color(), cPic = new THREE.Color(), spot = new THREE.Vector3();
  const white = new THREE.Color(1, 1, 1), hsl = {};
  function recolor() {
    const p = readPalette();
    // The stroke's color is the tint inside the glass, lifted to a light shade of its hue (the theme's inks are nearly
    // black, which would make opaque glass); the surface only takes a little of it, and a faint glow.
    segs.forEach(s => {
      s.mat.attenuationColor.set(p[s.n % 6]).getHSL(hsl);
      s.mat.attenuationColor.setHSL(hsl.h, Math.min(1, hsl.s * 1.2), THREE.MathUtils.clamp(hsl.l, 0.6, 0.78));
      s.mat.color.copy(white).lerp(s.mat.attenuationColor, 0.25); s.mat.emissive.set(p[s.n % 6]);
    });
    sealColor.set(readAccent() || SEAL_FALLBACK);                                              // the seal, in the theme's orange
  }

  let w = 0, h = 0, vertical = null;
  function resize() {
    w = host.clientWidth; h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    // Narrow screens: the name runs downwards, like traditional writing.
    const v = camera.aspect < 0.8;
    if (v !== vertical) { vertical = v; build(v); recolor(); }
    const long = span / CELL / 2 + 0.12, short = 0.66, tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const hw = v ? short : long, hh = v ? long : short;
    camera.position.set(0, 0, Math.max(hh / tan, hw / (tan * camera.aspect)) * 1.08);
    camera.updateProjectionMatrix();
    // The landscape fills the view at its depth, a little over, and is painted for this size and layout.
    const backH = 2 * (camera.position.z + BACK_Z) * tan * 1.02;
    back.scale.set(backH * camera.aspect, backH, 1);
    paint(v);
    // The seal fills the screen: as big as the visible height (or width, if that is tighter) allows.
    const viewH = camera.position.z * tan, edge = 10;
    grow = FILL * Math.min(viewH / ((SEAL.h / 2 + edge) / CELL), viewH * camera.aspect / ((SEAL.w / 2 + edge) / CELL));
    pMat.uniforms.uScale.value = h * renderer.getPixelRatio() / (2 * tan) / CELL;   // particle sizes are in glyph units
  }

  function frame(ms, still) {
    const phase = still ? 0.9 : (ms / total) * Math.PI * 2;
    pivot.rotation.y = 0.5 * Math.sin(phase);
    pivot.rotation.x = -0.08 + 0.07 * Math.sin(2 * phase + 1);
    pivot.updateMatrixWorld(true);

    // How far each character has turned into its picture (0..1), and how far the pictures have lifted away.
    const turn = CHARS.map((_, ci) => clamp01((ms - morphAt - ci * STAGGER) / MORPH)), gone = clamp01((ms - leaveAt) / LEAVE);
    const sec = (ms - morphAt) / 1000, fusing = clamp01((ms - fuseAt) / FUSE);
    // The landscape is clear while the glass is written, half-veiled under the pictures, nearly gone behind the seal.
    backMat.uniforms.uVeil.value = still ? 0 : mix(VEIL_PIC * ease(clamp01((ms - morphAt) / MORPH)), VEIL_SEAL, ease(fusing)) * (1 - ease(gone));

    head.visible = false;
    for (const s of segs) {
      const lin = clamp01((ms - s.start) / s.dur);
      const p = 0.5 * lin + 0.5 * ease(lin);                         // strokes ease a little
      const last = Math.floor(p * s.rings), ink = 1 - ease(turn[s.ci] * 2.6);
      s.mesh.visible = last > 0 && ink > 0;
      s.mat.opacity = ink;
      s.mesh.geometry.setDrawRange(0, last * RING * 6);
      if (p > 0 && p < 1) {
        const x = p * s.rings, i = Math.min(s.rings - 1, Math.floor(x)), r = s.radiusAt(p);
        head.position.lerpVectors(s.pts[i], s.pts[i + 1], x - i);
        head.scale.set(r, r, r * FLAT);
        head.material.color.copy(s.mat.color); head.material.attenuationColor.copy(s.mat.attenuationColor); head.material.emissive.copy(s.mat.emissive);
        head.visible = true;
      }
    }

    points.visible = ms > morphAt && gone < 1;
    if (points.visible) {
      parts.forEach((q, k) => {
        const m = turn[q.ci], fly = ease(clamp01(m * 1.3 - q.delay * 0.3)), o = k * 3;
        const alpha = q.pic.at(sec, spot);
        spot.add(centres[q.ci]);
        const wob = 70 * Math.sin(Math.PI * fly), rise = 160 * grow * gone * gone * (0.4 + q.delay);
        let x = mix(q.src.x, spot.x, fly) + Math.cos(q.swirl) * wob, y = mix(q.src.y, spot.y, fly) + Math.sin(q.swirl) * wob, z = mix(q.src.z, spot.z, fly) + wob * 0.6;
        cStroke.copy(q.seg.mat.color).lerp(cPic.set(q.pic.color), fly);
        // Fusing: on the way to its place in the seal, each particle is pulled towards the middle and swept round it, so
        // the three pictures pass through each other; it takes the seal's orange only as it settles.
        const fu = fusing > 0 ? ease(clamp01(fusing * 1.35 - q.delay * 0.35)) : 0;
        if (fu > 0) {
          const pull = 1 - 0.6 * Math.sin(Math.PI * fu), ang = 5 * fu * (1 - fu), c = Math.cos(ang), sn = Math.sin(ang);
          const fx = mix(x, q.seal[0] * grow, fu) * pull, fy = mix(y, q.seal[1] * grow, fu) * pull;
          x = fx * c - fy * sn; y = fx * sn + fy * c; z = mix(z, 0, fu) + 90 * Math.sin(Math.PI * fu) * Math.sin(q.swirl);
          cStroke.lerp(sealColor, fu ** 3);
        }
        pPos[o] = x; pPos[o + 1] = y + rise; pPos[o + 2] = z;
        pCol[o] = cStroke.r; pCol[o + 1] = cStroke.g; pCol[o + 2] = cStroke.b;
        pSize[k] = mix(mix(13, q.pic.size, fly), q.sealSize * grow, fu);
        pAlpha[k] = Math.min(1, m * 5) * mix(mix(1, alpha, fly), 1, fu) * (1 - ease(gone));
      });
      for (const a of ['position', 'aColor', 'aSize', 'aAlpha']) pGeo.attributes[a].needsUpdate = true;
    }

    // The words sit under their pictures (beside nothing: just below each character's cell).
    labels.forEach((el, ci) => {
      spot.copy(centres[ci]).setY(centres[ci].y - 500);
      content.localToWorld(spot).project(camera);
      el.style.transform = `translate(${((spot.x + 1) / 2 * w).toFixed(1)}px, ${((1 - spot.y) / 2 * h).toFixed(1)}px) translate(-50%, 0)`;
      el.style.opacity = still ? 1 : (ease(clamp01(turn[ci] * 1.6 - 0.5)) * (1 - ease(fusing * 3))).toFixed(3);
    });
    renderer.render(scene, camera);
  }

  // Reduced motion: the finished name with its three words, no movement.
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let elapsed = 0, last = performance.now();                    // time played: it stands still while paused
  const tick = () => frame(still ? morphAt - 1 : elapsed % total, still);
  let raf = 0;
  const loop = () => {
    const now = performance.now();
    if (!paused.current) elapsed += now - last;
    last = now;
    tick();
    raf = requestAnimationFrame(loop);
  };

  backdrop();
  resize();
  const ro = new ResizeObserver(() => { resize(); tick(); });
  ro.observe(host);
  const onTheme = () => { backdrop(); paint(vertical); recolor(); tick(); };
  window.addEventListener('yl-themechange', onTheme);
  if (still) tick(); else loop();

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener('yl-themechange', onTheme);
    segs.forEach(s => { s.mesh.geometry.dispose(); s.mat.dispose(); });
    head.geometry.dispose(); head.material.dispose(); pGeo.dispose(); pMat.dispose(); scene.environment.dispose();
    back.geometry.dispose(); backMat.uniforms.map.value?.dispose(); backMat.dispose(); pmrem.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}

// fallback: what to show where WebGL is not available (the flat name).
export default function Name3D({ fallback = null, paused = false }) {
  const host = useRef(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    try { return start(host.current, [...host.current.querySelectorAll('.meaning')], pausedRef); } catch (e) { console.error(e); setFailed(true); }
  }, []);
  if (failed) return fallback;
  return (
    <div className="stage3d" ref={host} role="img" aria-label="林恩力 written stroke by stroke, then each character becoming its meaning (forest, grace, force), which fuse into a red seal of the name">
      {MEANINGS.map(word => <span key={word} className="meaning" aria-hidden="true">{word}</span>)}
    </div>
  );
}
