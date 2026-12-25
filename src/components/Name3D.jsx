// 林恩力 in 3D: the name is written, then each character turns into what it means.
//
// Writing. The printed outlines are not used. Each stroke is redrawn as a ribbon of tinted glass along a smooth curve
// through its median: heavy where the brush lands, thinning as it lifts, corners rounded off. Between strokes the brush
// lifts off the page for a moment (longer between characters); nothing joins one stroke to the next.
//
// Meaning. Once written, each character breaks into soft particles that drift into a picture of its meaning:
// 林 a forest of conifers in the wind, 恩 (grace) a lotus breathing on the water, 力 (force) a burst of energy pulsing outwards, each
// with its word underneath.
//
// Fusing. The three pictures are swept into one whirl and build a person from the waist up: a bust in points
// (src/lib/portrait.js), facing the viewer under a gentle light in the photo's own colors, standing in the forest, with the lotus at the heart and the burst of energy shining behind.
//
// Signing. The portrait and everything round it then whirl together and settle as the name again, as an orange seal filling
// the screen, the way a signed piece of calligraphy ends. The seal lifts away and the writing restarts. The name and the
// pictures sway, the portrait stands still, and each loop ends as it began, so the loop has no seam.
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  CELL,
  CHARS,
  STROKES,
  medianLengths,
  readAccent,
  readPalette,
} from "../lib/name.js";
import {
  GROUND,
  HALF,
  HALO,
  HEART,
  LABELS,
  loadPortrait,
} from "../lib/portrait.js";

const MEANINGS = ["forest", "grace", "force"];
const GAP = 60,
  MID_Y = 388; // glyph units; the glyph box runs from y -124 to 900
const TILT = [4, -2, 3]; // degrees per character, the same loose hand as the 2D name
const SPEED = 0.6; // writing speed (smaller is faster)
const HOLD = 1200,
  STAGGER = 450,
  MORPH = 1800,
  SHOW = 3600,
  FUSE = 5600,
  LIVE = 13000,
  SIGN = 2800,
  STAMP = 2600,
  LEAVE = 1300,
  REST = 400; // ms
const FOV = 30;
const RING = 16,
  FLAT = 0.72; // points around a ribbon; how much it is pressed flat against the page
const LIFT = 350; // ms the brush is off the page between characters
const PER_CHAR = 1700; // particles per character
const FILL = 0.9; // how much of the screen's height (or width) the seal fills
const JOIN = 0.15,
  FLIGHT = 0.5; // fusing: how far apart the characters set off, and how long each takes (of FUSE)
const SWAY = 0.5,
  CALM = 0.2; // how far the name, and then the pictures, turn to each side (radians)
const BEAT = 1.5; // seconds between heartbeats

// Glass: light passes through the ribbon (tinted by the stroke's color) and a soft studio room is reflected in its
// clear-coated surface, strongest at the edges. thickness is in glyph units, so thick strokes bend the light more.
const glass = () =>
  new THREE.MeshPhysicalMaterial({
    metalness: 0,
    roughness: 0.1,
    transmission: 1,
    thickness: 120,
    ior: 1.5,
    dispersion: 2,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    specularIntensity: 1,
    envMapIntensity: 1.3,
    emissiveIntensity: 0.32,
    iridescence: 0.6,
    iridescenceIOR: 1.3,
    transparent: true,
  });

function shapeFrom(d) {
  const shape = new THREE.Shape(),
    tok = d.match(/[MLQCZ]|-?\d+(?:\.\d+)?/g);
  let i = 0;
  const n = () => +tok[i++];
  while (i < tok.length) {
    const c = tok[i++];
    if (c === "M") shape.moveTo(n(), n());
    else if (c === "L") shape.lineTo(n(), n());
    else if (c === "Q") shape.quadraticCurveTo(n(), n(), n(), n());
    else if (c === "C") shape.bezierCurveTo(n(), n(), n(), n(), n(), n());
    else if (c === "Z") shape.closePath();
    else throw new Error("stroke data: unexpected path token " + c);
  }
  return shape;
}

// How heavy each stroke is: the area of its printed outline over its length, so the ribbons keep the weight of the type.
const weights = () =>
  STROKES.map((s) => {
    const area = Math.abs(THREE.ShapeUtils.area(shapeFrom(s.d).getPoints(8))),
      cum = medianLengths(s.median);
    return THREE.MathUtils.clamp(area / cum[cum.length - 1], 45, 120);
  });

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const mix = (a, b, t) => a + (b - a) * t;
// Rounds a ribbon's end off: 1 away from the end, falling to 0 over one radius.
const cap = (d, r) => (d >= r ? 1 : Math.sqrt(1 - (1 - d / r) ** 2));
// Repeatable random numbers, so the forest, the lotus and the burst look the same on every visit.
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A ribbon along `curve` whose radius follows radiusAt(0..1). Rings are laid in order, so drawing a range of the index
// shows any stretch of it.
function ribbon(curve, len, radiusAt, rings = Math.max(8, Math.ceil(len / 7))) {
  const pts = curve.getSpacedPoints(rings);
  const pos = new Float32Array((rings + 1) * RING * 3),
    index = [];
  const t = new THREE.Vector3(),
    side = new THREE.Vector3(),
    up = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) {
    curve.getTangentAt(i / rings, t);
    side.set(-t.y, t.x, 0).normalize(); // across the stroke, in the page
    up.crossVectors(t, side); // off the page
    const r = radiusAt(i / rings);
    for (let j = 0; j < RING; j++) {
      const a = (j / RING) * Math.PI * 2,
        c = r * Math.cos(a),
        s = r * FLAT * Math.sin(a),
        o = (i * RING + j) * 3;
      pos[o] = pts[i].x + side.x * c + up.x * s;
      pos[o + 1] = pts[i].y + side.y * c + up.y * s;
      pos[o + 2] = pts[i].z + side.z * c + up.z * s;
    }
    if (i < rings)
      for (let j = 0; j < RING; j++) {
        const a = i * RING + j,
          b = i * RING + ((j + 1) % RING);
        index.push(a, b, a + RING, b, b + RING, a + RING);
      }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return { geo, rings, pts };
}

// ---- The three meanings. Each returns one particle's place in the picture (glyph units around the character's
// centre), its color and size, and `at(sec, out)`, which writes where it is `sec` seconds in and returns its opacity.

const FOREST = {
  greens: ["#1f6b45", "#2f8f5b", "#58b676", "#8fd08a"],
  trunk: "#8a5a3c",
};
function forest(rnd) {
  const trees = [-410, -275, -140, -5, 135, 270, 405].map((x) => {
    const h = 470 + rnd() * 400;
    return {
      x: x + (rnd() - 0.5) * 50,
      z: (rnd() - 0.5) * 320,
      h,
      r: h * 0.25,
    };
  });
  return () => {
    const t = trees[Math.floor(rnd() * trees.length)],
      trunk = rnd() < 0.1;
    // Canopy: a cone in three tiers, denser low down. up = how far up the tree (the top sways most).
    const k = trunk ? 0 : 1 - Math.cbrt(rnd()),
      up = trunk ? rnd() * 0.2 : 0.16 + 0.84 * k;
    const rad = trunk
        ? 9 * rnd()
        : t.r * (1 - k) * (0.7 + 0.45 * (1 - ((k * 3) % 1))) * Math.sqrt(rnd()),
      a = rnd() * Math.PI * 2;
    const x = t.x + rad * Math.cos(a),
      y = -430 + up * t.h,
      z = t.z + rad * Math.sin(a),
      ph = t.x * 0.004 + rnd() * 0.6;
    return {
      color: trunk ? FOREST.trunk : FOREST.greens[Math.floor(rnd() * 4)],
      size: trunk ? 13 : 12 + rnd() * 10,
      at(sec, out) {
        out.set(x + Math.sin(sec * 1.4 + ph) * 16 * up * up, y, z);
        return 1;
      }, // wind
    };
  };
}

const GRACE = {
  petals: ["#f0628a", "#ff8fab", "#ffb3c6", "#ffc8d6"],
  heart: "#ffc971",
  water: "#9fd3e6",
};
function grace(rnd) {
  // A lotus seen from the side, the way it is usually drawn: pointed petals fanned upwards, tallest in the middle, a
  // second row showing between them from behind, a golden heart, and two ripples on the water under it.
  const fan = (n, spread, len, z) =>
    Array.from({ length: n }, (_, i) => {
      const a = n === 1 ? 0 : ((i / (n - 1)) * 2 - 1) * spread;
      return { a, len: len * (1 - (0.28 * Math.abs(a)) / spread), z };
    });
  const petals = [...fan(5, 1.05, 520, 40), ...fan(6, 1.3, 440, -50)];
  return () => {
    const kind = rnd(),
      u = rnd() ** 0.8,
      edge = rnd() < 0.4 ? (rnd() < 0.5 ? -1 : 1) : rnd() * 2 - 1; // many particles sit on the petal's edge, to draw its outline
    const pt = petals[Math.floor(rnd() * petals.length)],
      ra = rnd() * Math.PI * 2,
      rr = 55 * Math.cbrt(rnd()),
      ring = rnd() < 0.5 ? 300 : 430;
    return {
      color:
        kind < 0.07
          ? GRACE.heart
          : kind < 0.2
            ? GRACE.water
            : GRACE.petals[Math.min(3, Math.floor(u * 4))],
      size: kind < 0.2 ? 11 : 10 + rnd() * 8,
      at(sec, out) {
        if (kind < 0.07)
          out.set(rr * Math.cos(ra), -250 + rr * 0.7 * Math.sin(ra), 30); // heart
        else if (kind < 0.2) {
          const g = ring + 18 * Math.sin(sec * 1.2 + ring);
          out.set(
            g * Math.cos(ra),
            -330 + 0.16 * g * Math.sin(ra),
            g * 0.5 * Math.sin(ra),
          );
        } // ripples
        else {
          const ang = pt.a * (1 + 0.08 * Math.sin(sec * 1.1)),
            half =
              0.19 * pt.len * Math.sin(Math.PI * u) ** 0.9 * (1 - 0.35 * u); // the bloom breathes
          const along = pt.len * u,
            across = half * edge;
          out.set(
            Math.sin(ang) * along + Math.cos(ang) * across,
            -290 + Math.cos(ang) * along - Math.sin(ang) * across,
            pt.z + 70 * Math.sin(Math.PI * u) * Math.sign(pt.z),
          );
        }
        return 1;
      },
    };
  };
}

const FORCE = {
  colors: ["#ffe14d", "#ffb020", "#ff7f27", "#ff3d1a"],
  reach: 520,
  speed: 230,
};
function force(rnd) {
  // Energy leaving a centre: particles run out along 28 rays, and shock rings expand between them, over and over.
  return () => {
    const ring = rnd() < 0.3,
      a = ring
        ? rnd() * Math.PI * 2
        : (Math.floor(rnd() * 28) / 28) * Math.PI * 2 + (rnd() - 0.5) * 0.035;
    const r0 = ring
        ? (Math.floor(rnd() * 3) / 3) * FORCE.reach + rnd() * 10
        : rnd() * FORCE.reach,
      dz = (rnd() - 0.5) * 0.25,
      base = 10 + rnd() * 10;
    const p = {
      color: FORCE.colors[0],
      size: base,
      at(sec, out) {
        const r = (r0 + sec * FORCE.speed) % FORCE.reach,
          k = r / FORCE.reach;
        out.set(Math.cos(a) * r, -20 + Math.sin(a) * r, dz * r);
        p.color = FORCE.colors[Math.min(3, Math.floor(k * 4))]; // hot at the centre, red at the edge
        p.size = base * (1.5 - 0.8 * k);
        return Math.sin(Math.PI * Math.min(1, k * 1.15)) ** 0.5; // born at the centre, gone at the edge
      },
    };
    return p;
  };
}
const PICTURES = [forest, grace, force];

// ---- The seal everything settles into: the name in a column inside a frame, in the theme's orange. Returns one
// point per particle (glyph units around the middle of the stage), shuffled so every part of the scene feeds every part of the seal.
// Laid out at this size, then scaled at run time to fill the screen (see resize()).
const SEAL_FALLBACK = "#ffa500",
  SEAL = { size: 330, pitch: 350, w: 440, h: 1150 };
function sealPoints(count, rnd) {
  const k = SEAL.size / CELL,
    pts = [],
    frame = Math.round(count * 0.17);
  for (let i = 0; i < frame; i++) {
    // A point on the frame's outline, a few units thick.
    const d = rnd() * 2 * (SEAL.w + SEAL.h),
      t = (rnd() - 0.5) * 14,
      hw = SEAL.w / 2 + t,
      hh = SEAL.h / 2 + t;
    pts.push(
      d < SEAL.w
        ? [d - SEAL.w / 2, hh]
        : d < 2 * SEAL.w
          ? [d - 1.5 * SEAL.w, -hh]
          : d < 2 * SEAL.w + SEAL.h
            ? [hw, d - 2 * SEAL.w - SEAL.h / 2]
            : [-hw, d - 2 * SEAL.w - 1.5 * SEAL.h],
    );
  }
  // The rest fill the printed strokes of the three characters, evenly by area.
  const tris = [];
  let area = 0;
  STROKES.forEach((s) => {
    const c = shapeFrom(s.d).getPoints(6);
    if (c.length > 1 && c[0].equals(c[c.length - 1])) c.pop();
    for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(c, [])) {
      const A = c[a],
        B = c[b],
        C = c[d],
        ar =
          Math.abs((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y)) / 2;
      tris.push({ A, B, C, ar, row: (1 - s.ci) * SEAL.pitch });
      area += ar;
    }
  });
  while (pts.length < count) {
    let pick = rnd() * area,
      t = tris[0];
    for (const c of tris) {
      t = c;
      pick -= c.ar;
      if (pick <= 0) break;
    }
    let u = rnd(),
      v = rnd();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const x = t.A.x + (t.B.x - t.A.x) * u + (t.C.x - t.A.x) * v,
      y = t.A.y + (t.B.y - t.A.y) * u + (t.C.y - t.A.y) * v;
    pts.push([(x - CELL / 2) * k, (y - MID_Y) * k + t.row]);
  }
  for (let i = pts.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pts[i], pts[j]] = [pts[j], pts[i]];
  }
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

// The portrait. Every point leaves one of the pictures, goes round the whirl and takes its place and its color in the
// portrait, from the waist up; later it goes round once more into the seal.
//
// It keeps the photo's own colors in every mode, shirt included. The photo already has its shadows, and those give the nose
// and the cheeks their shape, so the light on top is gentle.
// The burst behind adds an orange rim to the hair, the shirt and the back (aRim), never to the face. Drawn a second time as BACKING, a little larger, a little further away and a shade
// darker, the same dots close the gaps between them, so that the far side does not show through.
const FACE_VERT = `
attribute vec3 aFrom; attribute vec3 aFromColor; attribute vec3 aNormal; attribute vec3 aColor; attribute float aRim; attribute vec3 aRand; attribute vec2 aSeal; attribute float aStart; attribute float aSize;
uniform float uScale, uFuse, uSign, uGone, uWave, uGrow; uniform vec2 uSquash; uniform vec3 uHeart, uSealColor, uWarm;
varying float vAlpha; varying vec3 vColor;
vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c) * p; }
void main() {
  float f = smoothstep(0.0, 1.0, (uFuse - aStart) / ${FLIGHT.toFixed(2)}), arc = sin(3.14159 * f);
  vec3 p = mix(aFrom, position, f);
  p.xy = turn(p.xy, 7.0 * f * (1.0 - f)) * (1.0 - 0.65 * arc) * (1.0 - uSquash * arc);
  p += (aRand - 0.5) * 260.0 * arc;
  float g = smoothstep(0.0, 1.0, uSign * 1.35 - aRand.y * 0.35), swirl = sin(3.14159 * g);
  p.xy = turn(mix(p.xy, aSeal * uGrow, g), 5.0 * g * (1.0 - g)) * (1.0 - 0.6 * swirl);
  p.z = mix(p.z, 0.0, g) + 90.0 * swirl * sin(aRand.x * 6.28);
  p.y += 160.0 * uGrow * uGone * uGone * (0.4 + aRand.y);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vec3 n = normalize(normalMatrix * aNormal);
  float key = max(0.0, dot(n, normalize(vec3(-0.6, 0.45, 0.66)))), rim = pow(1.0 - min(1.0, abs(n.z)), 3.0);
  float ring = distance(position, uHeart) - uWave, pulse = exp(-ring * ring / 2600.0) * exp(-uWave / 260.0);   // the heartbeat
  float shade = (0.7 + 0.62 * key + 0.25 * max(0.0, -n.z) * max(0.0, 0.4 + n.y)) * (1.0 + 0.4 * pulse);
  vec3 lit = mix(aColor * shade * 1.3 * mix(vec3(1.0), uWarm / max(uWarm.r, 0.01), 0.06), uWarm, rim * aRim);
  float wide = aSize;
#ifdef BACKING
  wide = aSize * 1.6; gl_Position.z += 0.0016 * gl_Position.w;
#endif
  gl_PointSize = mix(mix(9.0, wide, f), (3.5 + 2.0 * aRand.z) * uGrow, g) * uScale / -mv.z;
  vAlpha = smoothstep(0.0, 0.2, f) * (1.0 - uGone);
  vColor = mix(mix(aFromColor, lit, smoothstep(0.45, 1.0, f)), uSealColor, g * g * g);
#ifdef BACKING
  vAlpha = f > 0.995 && g < 0.005 ? 1.0 : 0.0; vColor = lit * 0.93;
#endif
}`;
const FACE_FRAG = `
varying float vAlpha; varying vec3 vColor;
void main() {
  if (vAlpha < 0.02 || length(gl_PointCoord - 0.5) > 0.5) discard;   // a hard edge: a soft one would leave seams between dots
  gl_FragColor = vec4(vColor, vAlpha);
  #include <colorspace_fragment>
}`;

function start(host, labels, paused) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.prepend(renderer.domElement);
  // Opaque, in the page's own background color: glass needs something solid behind it to let through.
  const backdrop = () =>
    renderer.setClearColor(
      new THREE.Color(getComputedStyle(document.body).backgroundColor),
      1,
    );
  backdrop();

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer),
    room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture; // what the glass reflects
  room.dispose();
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  // Soft light: mostly even sky light, a gentle key from the upper left and a faint fill, so the ribbons shade without glare.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xa9b0c4, 2.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(-2, 3, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.35);
  fill.position.set(4, -1, 3);
  scene.add(fill);

  // pivot sways; content is the name in glyph units, scaled so one character is one world unit.
  const pivot = new THREE.Group(),
    content = new THREE.Group();
  content.scale.setScalar(1 / CELL);
  pivot.add(content);
  scene.add(pivot);

  // The brush tip while writing: a bead that closes the open end of the ribbon.
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), glass());
  head.visible = false;
  content.add(head);

  // The particles of all three characters, in one draw.
  const COUNT = PER_CHAR * CHARS.length;
  const pPos = new Float32Array(COUNT * 3),
    pCol = new Float32Array(COUNT * 3),
    pSize = new Float32Array(COUNT),
    pAlpha = new Float32Array(COUNT);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute("aColor", new THREE.BufferAttribute(pCol, 3));
  pGeo.setAttribute("aSize", new THREE.BufferAttribute(pSize, 1));
  pGeo.setAttribute("aAlpha", new THREE.BufferAttribute(pAlpha, 1));
  const pMat = new THREE.ShaderMaterial({
    vertexShader: POINT_VERT,
    fragmentShader: POINT_FRAG,
    uniforms: { uScale: { value: 1 } },
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(pGeo, pMat);
  points.frustumCulled = false;
  points.visible = false;
  content.add(points);

  const fGeo = new THREE.BufferGeometry(),
    heart = new THREE.Vector3(...HEART),
    halo = new THREE.Vector3(...HALO);
  const fMat = new THREE.ShaderMaterial({
    vertexShader: FACE_VERT,
    fragmentShader: FACE_FRAG,
    transparent: true,
    uniforms: {
      uScale: pMat.uniforms.uScale,
      uFuse: { value: 0 },
      uSign: { value: 0 },
      uGone: { value: 0 },
      uWave: { value: 0 },
      uGrow: { value: 1 },
      uHeart: { value: heart },
      uSealColor: { value: new THREE.Color() },
      uSquash: { value: new THREE.Vector2() },
      uWarm: { value: new THREE.Color() },
    },
  });
  const face = new THREE.Points(fGeo, fMat);
  const backMat = fMat.clone();
  backMat.uniforms = fMat.uniforms;
  backMat.defines = { BACKING: "" };
  const backing = new THREE.Points(fGeo, backMat);
  [backing, face].forEach((o, i) => {
    o.frustumCulled = false;
    o.visible = false;
    o.renderOrder = i - 2;
    content.add(o);
  }); // first, so they hide what is behind them
  let portrait = null,
    disposed = false;

  const weight = weights(),
    span = 3 * CELL + 2 * GAP;
  const seal = sealPoints(COUNT, seeded(11)),
    sealColor = fMat.uniforms.uSealColor.value;
  let segs = [],
    parts = [],
    centres = [],
    end = 0,
    morphAt = 0,
    fuseAt = 0,
    signAt = 0,
    leaveAt = 0,
    total = 1,
    grow = 1,
    nameZ = 1,
    picZ = 1,
    bodyZ = 1;

  // Lays the strokes of the name out in writing order, and gives
  // every particle a place on a stroke to start from and a place in its character's picture to go to.
  function build(vertical) {
    segs.forEach((s) => {
      content.remove(s.mesh);
      s.mesh.geometry.dispose();
      s.mat.dispose();
    });
    segs = [];
    parts = [];
    const offset = (ci) => ci * (CELL + GAP) + CELL / 2 - span / 2;
    centres = CHARS.map(
      (_, ci) =>
        new THREE.Vector3(
          vertical ? 0 : offset(ci),
          vertical ? -offset(ci) : 0,
          0,
        ),
    );
    const place = (ci, [x, y], z) => {
      const a = THREE.MathUtils.degToRad(TILT[ci]),
        dx = x - CELL / 2,
        dy = y - MID_Y;
      return new THREE.Vector3(
        centres[ci].x + dx * Math.cos(a) - dy * Math.sin(a),
        centres[ci].y + dx * Math.sin(a) + dy * Math.cos(a),
        z,
      );
    };
    const add = (curve, len, radiusAt, dur, pause, n, ci) => {
      const mat = glass();
      const r = ribbon(curve, len, radiusAt);
      const mesh = new THREE.Mesh(r.geo, mat);
      mesh.frustumCulled = false;
      content.add(mesh);
      segs.push({ ...r, mesh, mat, curve, len, radiusAt, dur, pause, n, ci });
    };
    let prev = null;
    STROKES.forEach((s, i) => {
      const m = s.median,
        last = m.length - 1;
      // Each stroke bows a little off the page and sits a hair above the one before, so crossings layer like ink.
      const curve = new THREE.CatmullRomCurve3(
        m.map((p, k) =>
          place(s.ci, p, s.si * 6 + 28 * Math.sin((Math.PI * k) / last)),
        ),
        false,
        "centripetal",
      );
      const len = curve.getLength();
      // The brush lifts between strokes for as long as it takes to travel to the next one, longer between characters.
      const pause = !prev
        ? 0
        : prev.ci !== s.ci
          ? LIFT
          : 110 + prev.curve.getPoint(1).distanceTo(curve.getPoint(0)) * 0.22;
      // The brush: lands heavy, swells slightly, thins as it lifts; both ends rounded.
      const r0 = weight[i] * 0.56;
      const body = (t) =>
        r0 * Math.max(0.42, 1 + 0.18 * Math.sin(Math.PI * t) - 0.55 * t ** 2.5);
      add(
        curve,
        len,
        (t) => {
          const r = body(t);
          return r * cap(t * len, r) * cap((1 - t) * len, r);
        },
        (350 + len * 0.8) * SPEED,
        pause,
        s.n,
        s.ci,
      );
      prev = { curve, ci: s.ci };
    });
    let t = 300;
    segs.forEach((s) => {
      t += s.pause;
      s.start = t;
      t += s.dur;
    });
    end = t;
    morphAt = end + HOLD;
    fuseAt = morphAt + (CHARS.length - 1) * STAGGER + MORPH + SHOW;
    signAt = fuseAt + FUSE + LIVE;
    leaveAt = signAt + SIGN + STAMP;
    total = leaveAt + LEAVE + REST;

    const rnd = seeded(7),
      tan = new THREE.Vector3(),
      src = new THREE.Vector3();
    CHARS.forEach((_, ci) => {
      const strokes = segs.filter((s) => s.ci === ci),
        sum = strokes.reduce((a, s) => a + s.len, 0),
        next = PICTURES[ci](rnd);
      for (let k = 0; k < PER_CHAR; k++) {
        // Start: a random spot on one of this character's strokes (longer strokes get more).
        let pick = rnd() * sum,
          s = strokes[0];
        for (const c of strokes) {
          s = c;
          pick -= c.len;
          if (pick <= 0) break;
        }
        const u = rnd(),
          src = s.curve.getPointAt(u),
          r = s.radiusAt(u) * 0.85 * (rnd() * 2 - 1);
        s.curve.getTangentAt(u, tan);
        src.x += -tan.y * r;
        src.y += tan.x * r;
        src.z += s.radiusAt(u) * FLAT * 0.6;
        parts.push({
          ci,
          seg: s,
          src,
          delay: rnd(),
          swirl: rnd() * Math.PI * 2,
          pic: next(),
          seal: seal[parts.length],
          sealSize: 9 + rnd() * 5,
        });
      }
    });
    gather();
  }

  // Gives every point of the portrait the picture it comes from (where that is when the fusing begins) and its place in the
  // seal. Runs once the portrait has loaded, and again when the layout changes.
  function gather() {
    if (!portrait) return;
    const { count, pos, normal, col, rim, size, ends } = portrait,
      rnd = seeded(5),
      src = new THREE.Vector3(),
      c = new THREE.Color();
    const from = new Float32Array(count * 3),
      was = new Float32Array(count * 3),
      is = new Float32Array(count * 3),
      ran = new Float32Array(count * 3),
      start = new Float32Array(count);
    const makers = PICTURES.map((f) => f(rnd));
    for (let k = 0; k < count; k++) {
      // The forest builds the lowest third, the lotus the chest and the burst the head, with soft borders between them.
      const up = clamp01((pos[k * 3 + 1] - GROUND) / (HALF.h + 500)),
        ci = Math.min(
          2,
          Math.floor(clamp01(up * 1.05 + (rnd() - 0.5) * 0.25) * 3),
        ),
        pic = makers[ci]();
      pic.at((fuseAt - morphAt) / 1000, src);
      src.add(centres[ci]).toArray(from, k * 3);
      c.set(pic.color).toArray(was, k * 3);
      c.setRGB(
        col[k * 3],
        col[k * 3 + 1],
        col[k * 3 + 2],
        THREE.SRGBColorSpace,
      ).toArray(is, k * 3);
      ran.set([rnd(), rnd(), rnd()], k * 3);
      start[k] = JOIN * ci + 0.16 * rnd();
    }
    for (const [name, arr, n] of [
      ["position", pos, 3],
      ["aFrom", from, 3],
      ["aFromColor", was, 3],
      ["aNormal", normal, 3],
      ["aColor", is, 3],
      ["aRim", rim, 1],
      ["aRand", ran, 3],
      ["aSeal", ends, 2],
      ["aStart", start, 1],
      ["aSize", size, 1],
    ])
      fGeo.setAttribute(name, new THREE.BufferAttribute(arr, n));
  }
  // Without the portrait (it failed to load) the pictures still gather and sign the name.
  loadPortrait(seeded(3))
    .then((p) => {
      if (disposed) return;
      portrait = {
        ...p,
        ends: new Float32Array(sealPoints(p.count, seeded(13)).flat()),
      };
      gather();
    })
    .catch((e) => console.error(e));

  const cStroke = new THREE.Color(),
    cPic = new THREE.Color(),
    spot = new THREE.Vector3();
  function recolor() {
    const p = readPalette();
    segs.forEach((s) => {
      s.mat.color.set(p[s.n % 6]);
      s.mat.emissive.copy(s.mat.color);
    }); // a faint glow of its own color
    sealColor.set(readAccent() || SEAL_FALLBACK); // the seal, in the theme's orange
    fMat.uniforms.uWarm.value.copy(sealColor); // and the light behind the portrait
  }

  let w = 0,
    h = 0,
    vertical = null;
  function resize() {
    w = host.clientWidth;
    h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    // Narrow screens: the name runs downwards, like traditional writing.
    const v = camera.aspect < 0.8;
    if (v !== vertical) {
      vertical = v;
      build(v);
      recolor();
    }
    const long = span / CELL / 2 + 0.12,
      short = 0.66,
      tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const hw = v ? short : long,
      hh = v ? long : short;
    // Far enough back to see the whole name, or the whole portrait; frame() moves between the two.
    const back = (x, y) => Math.max(y / tan, x / (tan * camera.aspect)) * 1.08;
    nameZ = back(hw, hh);
    bodyZ = back(HALF.w / CELL, HALF.h / CELL);
    // The pictures are wider than their characters, and the sway brings one end of the row close to the camera: go back far
    // enough for every particle at every angle of the sway, with some room at the edges for the wind and the words.
    picZ = nameZ;
    const at = new THREE.Vector3(),
      roomX = tan * camera.aspect * 0.94,
      roomY = tan * 0.94;
    for (const q of parts) {
      q.pic.at(0, at);
      at.add(centres[q.ci]).divideScalar(CELL);
      const low = Math.max(
        Math.abs(at.y),
        Math.abs(centres[q.ci].y / CELL - 0.56),
      ); // the word under it
      for (let a = -CALM; a <= CALM + 0.01; a += CALM / 2) {
        const x = at.x * Math.cos(a) + at.z * Math.sin(a),
          z = at.z * Math.cos(a) - at.x * Math.sin(a);
        picZ = Math.max(picZ, z + Math.abs(x) / roomX, z + low / roomY);
      }
    }
    camera.updateProjectionMatrix();
    // The seal fills the screen: as big as the visible height (or width, if that is tighter) allows.
    const viewH = bodyZ * tan,
      edge = 10;
    grow =
      FILL *
      Math.min(
        viewH / ((SEAL.h / 2 + edge) / CELL),
        (viewH * camera.aspect) / ((SEAL.w / 2 + edge) / CELL),
      );
    fMat.uniforms.uGrow.value = grow;
    fMat.uniforms.uSquash.value.set(v ? 0.35 : 0, v ? 0 : 0.62); // the whirl is as wide as the row is long: flatten it to stay on the screen
    pMat.uniforms.uScale.value =
      (h * renderer.getPixelRatio()) / (2 * tan) / CELL; // particle sizes are in glyph units
  }

  function frame(ms, still) {
    const phase = still ? 0.9 : (ms / total) * Math.PI * 2;

    // How far each character has turned into its picture (0..1), and how far the pictures have lifted away.
    const turn = CHARS.map((_, ci) =>
        clamp01((ms - morphAt - ci * STAGGER) / MORPH),
      ),
      gone = clamp01((ms - leaveAt) / LEAVE);
    const sec = (ms - morphAt) / 1000,
      fusing = clamp01((ms - fuseAt) / FUSE);
    const signing = clamp01((ms - signAt) / SIGN),
      live = sec - (fuseAt - morphAt + FUSE * 0.85) / 1000; // live: seconds since the portrait came together
    const beat = live > 0 ? live % BEAT : 0,
      thump =
        live > 0
          ? Math.exp(-beat * 7) + 0.6 * Math.exp(-(((beat - 0.28) * 9) ** 2))
          : 0;
    const posed = ease(fusing) * (1 - ease(signing)),
      pictured = ease((ms - morphAt) / MORPH);
    // The name sways with the loop; the portrait faces the viewer and stays still.
    pivot.rotation.x = (-0.08 + 0.07 * Math.sin(2 * phase + 1)) * (1 - posed);
    pivot.rotation.y =
      mix(SWAY, CALM, pictured) * Math.sin(phase) * (1 - posed);
    pivot.updateMatrixWorld(true);
    // On the way in, everything goes round one whirl: the turn and the pull towards the middle at `f` of the way.
    const whirl = (f) => {
      const a = 7 * f * (1 - f),
        arc = Math.sin(Math.PI * f),
        k = 1 - 0.65 * arc,
        { x, y } = fMat.uniforms.uSquash.value;
      return [k * Math.cos(a), k * Math.sin(a), 1 - x * arc, 1 - y * arc];
    };
    camera.position.set(
      0,
      0,
      mix(
        mix(nameZ, picZ, pictured),
        bodyZ,
        ease(fusing * 1.2) * (gone < 1 ? 1 : 0),
      ),
    );
    camera.updateMatrixWorld();

    head.visible = false;
    for (const s of segs) {
      const lin = clamp01((ms - s.start) / s.dur);
      const p = 0.5 * lin + 0.5 * ease(lin); // strokes ease a little
      const last = Math.floor(p * s.rings),
        ink = 1 - ease(turn[s.ci] * 2.6);
      s.mesh.visible = last > 0 && ink > 0;
      s.mat.opacity = ink;
      s.mesh.geometry.setDrawRange(0, last * RING * 6);
      if (p > 0 && p < 1) {
        const x = p * s.rings,
          i = Math.min(s.rings - 1, Math.floor(x)),
          r = s.radiusAt(p);
        head.position.lerpVectors(s.pts[i], s.pts[i + 1], x - i);
        head.scale.set(r, r, r * FLAT);
        head.material.color.copy(s.mat.color);
        head.material.emissive.copy(s.mat.color);
        head.visible = true;
      }
    }

    points.visible = ms > morphAt && gone < 1;
    if (points.visible) {
      parts.forEach((q, k) => {
        const m = turn[q.ci],
          fly = ease(clamp01(m * 1.3 - q.delay * 0.3)),
          o = k * 3;
        const alpha = q.pic.at(sec, spot);
        spot.add(centres[q.ci]);
        const wob = 70 * Math.sin(Math.PI * fly),
          rise = 160 * grow * gone * gone * (0.4 + q.delay);
        let x = mix(q.src.x, spot.x, fly) + Math.cos(q.swirl) * wob,
          y = mix(q.src.y, spot.y, fly) + Math.sin(q.swirl) * wob,
          z = mix(q.src.z, spot.z, fly) + wob * 0.6;
        cStroke.copy(q.seg.mat.color).lerp(cPic.set(q.pic.color), fly);
        // Fusing: the forest gathers round the waist, the lotus shrinks into the heart and the burst goes behind the head.
        // The pictures go on moving there.
        const fu =
          fusing > 0
            ? ease(clamp01((fusing - JOIN * q.ci - 0.12 * q.delay) / FLIGHT))
            : 0;
        let size = mix(13, q.pic.size, fly),
          a = mix(1, alpha, fly);
        if (fu > 0) {
          let small;
          if (q.ci === 0) {
            small = 0.7;
            spot.sub(centres[0]);
            spot.set(
              spot.x * 1.15,
              GROUND + 35 + (spot.y + 430) * 0.36,
              spot.z * 1.2 + 60,
            );
          } else if (q.ci === 1) {
            small = 0.17 * (1 + 0.16 * thump);
            spot
              .sub(centres[1])
              .setY(spot.y + 110)
              .multiplyScalar(small)
              .add(heart);
            small *= 1.8;
          } else {
            small = 0.72;
            spot.sub(centres[2]).multiplyScalar(small);
            a = mix(a, a * ease((Math.hypot(spot.x, spot.y) - 110) / 60), fu);
            spot.add(halo); // nothing right behind the face: it would glint through
          }
          const [c, sn, wide, tall] = whirl(fu),
            fx = mix(x, spot.x, fu),
            fy = mix(y, spot.y, fu);
          x = (fx * c - fy * sn) * wide;
          y = (fx * sn + fy * c) * tall;
          z =
            mix(z, spot.z, fu) +
            130 * Math.sin(Math.PI * fu) * Math.sin(q.swirl);
          size *= mix(1, small, fu);
        }
        // Signing: on the way to its place in the seal, each particle is pulled towards the middle and swept round it; it
        // takes the seal's orange only as it settles.
        const si =
          signing > 0 ? ease(clamp01(signing * 1.35 - q.delay * 0.35)) : 0;
        if (si > 0) {
          const pull = 1 - 0.6 * Math.sin(Math.PI * si),
            ang = 5 * si * (1 - si),
            c = Math.cos(ang),
            sn = Math.sin(ang);
          const fx = mix(x, q.seal[0] * grow, si) * pull,
            fy = mix(y, q.seal[1] * grow, si) * pull;
          x = fx * c - fy * sn;
          y = fx * sn + fy * c;
          z = mix(z, 0, si) + 90 * Math.sin(Math.PI * si) * Math.sin(q.swirl);
          cStroke.lerp(sealColor, si ** 3);
          size = mix(size, q.sealSize * 0.5 * grow, si);
          a = mix(a, 1, si);
        }
        pPos[o] = x;
        pPos[o + 1] = y + rise;
        pPos[o + 2] = z;
        pCol[o] = cStroke.r;
        pCol[o + 1] = cStroke.g;
        pCol[o + 2] = cStroke.b;
        pSize[k] = size;
        pAlpha[k] = Math.min(1, m * 5) * a * (1 - ease(gone));
      });
      for (const a of ["position", "aColor", "aSize", "aAlpha"])
        pGeo.attributes[a].needsUpdate = true;
    }

    face.visible = backing.visible = !!portrait && fusing > 0 && gone < 1;
    if (face.visible) {
      const u = fMat.uniforms;
      u.uFuse.value = fusing;
      u.uSign.value = signing;
      u.uGone.value = ease(gone);
      u.uWave.value = live > 0 && signing === 0 ? beat * 420 : 5000;
    }

    // The words sit under their pictures (just below each character's cell), then in a row under the portrait.
    labels.forEach((el, ci) => {
      const there = clamp01((fusing - JOIN * ci - FLIGHT) * 6);
      if (there > 0) spot.set(...LABELS[ci]);
      else spot.copy(centres[ci]).setY(centres[ci].y - 500);
      content.localToWorld(spot).project(camera);
      el.style.transform = `translate(${(((spot.x + 1) / 2) * w).toFixed(1)}px, ${(((1 - spot.y) / 2) * h).toFixed(1)}px) translate(-50%, 0)`;
      el.style.opacity = still
        ? 1
        : (
            ease(clamp01(turn[ci] * 1.6 - 0.5)) *
            Math.max(1 - ease(fusing * 6), ease(there)) *
            (1 - ease(signing * 4))
          ).toFixed(3);
    });
    renderer.render(scene, camera);
  }

  // Reduced motion: the finished name with its three words, no movement.
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let elapsed = 0,
    last = performance.now(); // time played: it stands still while paused
  const tick = () => frame(still ? morphAt - 1 : elapsed % total, still);
  let raf = 0;
  const loop = () => {
    const now = performance.now();
    if (!paused.current) elapsed += now - last;
    last = now;
    tick();
    raf = requestAnimationFrame(loop);
  };

  resize();
  const ro = new ResizeObserver(() => {
    resize();
    tick();
  });
  ro.observe(host);
  const onTheme = () => {
    backdrop();
    recolor();
    tick();
  };
  window.addEventListener("yl-themechange", onTheme);
  if (still) tick();
  else loop();

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener("yl-themechange", onTheme);
    segs.forEach((s) => {
      s.mesh.geometry.dispose();
      s.mat.dispose();
    });
    head.geometry.dispose();
    head.material.dispose();
    pGeo.dispose();
    pMat.dispose();
    fGeo.dispose();
    fMat.dispose();
    backMat.dispose();
    scene.environment.dispose();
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
    try {
      return start(
        host.current,
        [...host.current.querySelectorAll(".meaning")],
        pausedRef,
      );
    } catch (e) {
      console.error(e);
      setFailed(true);
    }
  }, []);
  if (failed) return fallback;
  return (
    <div
      className="stage3d"
      ref={host}
      role="img"
      aria-label="林恩力 written stroke by stroke, then each character becoming its meaning (forest, grace, force), which fuse into a portrait of Yannis Lam and then into an orange seal of the name"
    >
      {MEANINGS.map((word, i) => (
        <span key={word} className="meaning" aria-hidden="true">
          <span lang="zh-Hant">{CHARS[i]}</span> {word}
        </span>
      ))}
    </div>
  );
}
