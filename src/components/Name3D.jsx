// 林恩力 in 3D: every stroke is a soft, matte, round-edged solid in its theme color, written in stroke order by a moving light, held,
// then wiped away, while the name sways. One sway takes exactly one loop, so the loop has no seam.
//
// A stroke is revealed in the fragment shader: each fragment finds how far along the stroke's median it sits and is
// dropped until the pen has passed it (uP), or once the eraser has (uE).
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CELL, CHARS, STROKES, medianLengths, readPalette, strokePlan } from '../lib/name.js';

const DEPTH = 80, GAP = 60, MID_Y = 388;      // glyph units; the glyph box runs from y -124 to 900
const TILT = [4, -2, 3];                        // degrees per character, the same loose hand as the home page
const SPEED = 0.6, HOLD = 2200, ERASE_SPAN = 900, ERASE_EACH = 650, REST = 500;   // ms
const MAX_PTS = 16;                             // median points the shader can take (the data has at most 12)
const FOV = 30;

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

const GLSL_HEAD = `
uniform vec2 uMed[${MAX_PTS}]; uniform float uCum[${MAX_PTS}]; uniform int uN;
uniform float uP; uniform float uE; uniform float uGlow; uniform vec3 uGlowColor;
varying vec2 vObj;
// Distance along the median (glyph units) of the median point nearest to p.
float strokeT(vec2 p) {
  float best = 1e12, t = 0.0;
  for (int i = 0; i < ${MAX_PTS - 1}; i++) {
    if (i >= uN - 1) break;
    vec2 a = uMed[i], ab = uMed[i + 1] - a;
    float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    vec2 d = p - (a + ab * h);
    float dd = dot(d, d);
    if (dd < best) { best = dd; t = mix(uCum[i], uCum[i + 1], h); }
  }
  return t;
}`;

function strokeMaterial(median) {
  const cum = medianLengths(median);
  const uniforms = {
    uMed: { value: Array.from({ length: MAX_PTS }, (_, i) => new THREE.Vector2(...(median[Math.min(i, median.length - 1)]))) },
    uCum: { value: Array.from({ length: MAX_PTS }, (_, i) => cum[Math.min(i, cum.length - 1)]) },
    uN: { value: median.length },
    uP: { value: 0 }, uE: { value: -1 }, uGlow: { value: 0 }, uGlowColor: { value: new THREE.Color() }
  };
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 })   // matte: no highlights;
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position.xy;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL_HEAD)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat sT = strokeT(vObj);\nif (sT > uP || sT < uE) discard;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlowColor * uGlow * smoothstep(110.0, 0.0, uP - sT);');
  };
  return { mat, uniforms, total: cum[cum.length - 1], cum };
}

const ease = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

function start(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  // Soft light: mostly even sky light, a gentle key from the upper left and a faint fill, so the sides shade without glare.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xa9b0c4, 2.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(-2, 3, 5); scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.35); fill.position.set(4, -1, 3); scene.add(fill);
  const pen = new THREE.PointLight(0xffffff, 0, 3, 2); scene.add(pen);

  // pivot sways; content is the name in glyph units, scaled so one character is one world unit.
  const pivot = new THREE.Group(), content = new THREE.Group();
  content.scale.setScalar(1 / CELL);
  pivot.add(content); scene.add(pivot);

  const ghostMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.09, depthWrite: false });
  const chars = CHARS.map((_, ci) => {
    const g = new THREE.Group();
    g.rotation.z = THREE.MathUtils.degToRad(TILT[ci]);
    content.add(g);
    return g;
  });
  const strokes = STROKES.map(s => {
    const shape = shapeFrom(s.d), m = strokeMaterial(s.median);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: true, bevelThickness: 24, bevelSize: 12, bevelOffset: -12, bevelSegments: 8, curveSegments: 12 });
    const mesh = new THREE.Mesh(geo, m.mat);
    const ghost = new THREE.Mesh(new THREE.ShapeGeometry(shape, 10), ghostMat);
    for (const o of [mesh, ghost]) { o.position.set(-CELL / 2, -MID_Y, 0); chars[s.ci].add(o); }
    ghost.position.z = -30;
    mesh.position.z = s.si * 3;   // later strokes sit a hair proud, as ink would, so crossing faces never share a depth
    return { ...s, ...m, mesh, ghost };
  });

  const { plan, end } = strokePlan(strokes.map(s => s.total), SPEED);
  const eraseAt = end + HOLD, total = eraseAt + ERASE_SPAN + ERASE_EACH + REST;

  function recolor() {
    const p = readPalette();
    strokes.forEach(s => {
      s.mat.color.set(p[s.n % 6]);
      s.uniforms.uGlowColor.value.set(p[s.n % 6]).lerp(new THREE.Color(0xffffff), 0.35);
    });
    ghostMat.color.set(p[4]);
    pen.color.set(p[0]).lerp(new THREE.Color(0xffffff), 0.5);
  }

  let w = 0, h = 0;
  function resize() {
    w = host.clientWidth; h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    // Narrow screens: the name runs downwards, like traditional writing.
    const vertical = camera.aspect < 0.8, span = 3 * CELL + 2 * GAP;
    chars.forEach((g, ci) => {
      const off = ci * (CELL + GAP) + CELL / 2 - span / 2;
      g.position.set(vertical ? 0 : off, vertical ? -off : 0, 0);
    });
    const long = span / CELL / 2 + 0.12, short = 0.62, tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const hw = vertical ? short : long, hh = vertical ? long : short;
    camera.position.set(0, 0, Math.max(hh / tan, hw / (tan * camera.aspect)) * 1.08);
    camera.updateProjectionMatrix();
  }

  const tip = new THREE.Vector3();
  function frame(ms, still) {
    const phase = still ? 0.9 : (ms / total) * Math.PI * 2;
    pivot.rotation.y = 0.5 * Math.sin(phase);
    pivot.rotation.x = -0.08 + 0.07 * Math.sin(2 * phase + 1);
    pivot.updateMatrixWorld(true);
    let lit = 0;
    strokes.forEach((s, i) => {
      const e = ease((ms - plan[i].start) / plan[i].dur);
      const x = ease((ms - eraseAt - (i / strokes.length) * ERASE_SPAN) / ERASE_EACH);
      s.uniforms.uP.value = (e * 1.04 - 0.02) * s.total;
      s.uniforms.uE.value = (x * 1.04 - 0.02) * s.total;
      const glow = Math.min(1, 8 * e, 8 * (1 - e));
      s.uniforms.uGlow.value = 0.7 * glow;
      s.mesh.visible = e > 0 && x < 1;
      s.mesh.scale.z = 0.45 + 0.55 * e;       // the stroke rises as it is written
      if (glow > 0) {
        // The pen light rides the tip of the stroke being written.
        const at = e * s.total, k = Math.max(1, s.cum.findIndex(c => c >= at)), f = (at - s.cum[k - 1]) / ((s.cum[k] - s.cum[k - 1]) || 1);
        const a = s.median[k - 1], b = s.median[k];
        tip.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, DEPTH + 260);
        pen.position.copy(s.mesh.localToWorld(tip));
        lit = glow;
      }
    });
    pen.intensity = 0.05 * lit;
    renderer.render(scene, camera);
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();
  const tick = () => frame(still ? eraseAt - 1 : (performance.now() - t0) % total, still);
  let raf = 0;
  const loop = () => { tick(); raf = requestAnimationFrame(loop); };

  recolor(); resize();
  const ro = new ResizeObserver(() => { resize(); tick(); });
  ro.observe(host);
  const onTheme = () => { recolor(); tick(); };
  window.addEventListener('yl-themechange', onTheme);
  if (still) tick(); else loop();

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener('yl-themechange', onTheme);
    strokes.forEach(s => { s.mesh.geometry.dispose(); s.ghost.geometry.dispose(); s.mat.dispose(); });
    ghostMat.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}

// fallback: what to show where WebGL is not available (the flat name).
export default function Name3D({ fallback = null }) {
  const host = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    try { return start(host.current); } catch (e) { console.error(e); setFailed(true); }
  }, []);
  if (failed) return fallback;
  return <div className="stage3d" ref={host} role="img" aria-label="林恩力, written stroke by stroke in 3D" />;
}
