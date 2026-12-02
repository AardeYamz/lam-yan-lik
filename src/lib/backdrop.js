// The landscape behind the 3D name, painted on a 2D canvas (no three.js or React here): one panel per character, for
// what it means, so each glass character bends the light of its own meaning.
//   林 forest:   ridges of conifers receding into mist.
//   恩 grace:    a lotus pond, lily pads and ripples on still water.
//   力 strength: a mountain under a rising sun, its rays fanned across the sky.
// Tall trunks, ripple lines and sun rays are there on purpose: straight lines are what glass visibly bends.
// Panels sit side by side (or stacked, when the name runs downwards) and cross-fade into each other.

const LIGHT = {
  forest: { sky: ['#cfe4dc', '#f1f6ee'], ridges: ['#b4d0c4', '#8db9a3', '#5f977a', '#3a7658', '#215a40'], mist: 'rgba(255,255,255,0.45)' },
  grace: { sky: ['#f7d9e1', '#fdf1ea'], hills: '#e8cbd3', water: ['#dcecf0', '#a6d0de'], ripple: 'rgba(255,255,255,0.75)', rippleDark: 'rgba(90,150,175,0.35)',
    pads: ['#6aa878', '#4c8c5c', '#3a7a4c'], petals: ['#f0628a', '#ff8fab', '#ffc0d0'], heart: '#ffc971', glow: 'rgba(255,255,255,0.8)' },
  strength: { sky: ['#ffdca0', '#fff3d8'], sun: '#ffb020', rays: 'rgba(255,190,60,0.22)', peaks: ['#e8bd94', '#c0835a', '#8a4a30', '#5e2c1c'], snow: '#fff7ec' },
};
const DARK = {
  forest: { sky: ['#0b1916', '#1c3a31'], ridges: ['#24453b', '#1c392f', '#152d25', '#0f231c', '#081812'], mist: 'rgba(170,215,200,0.10)' },
  grace: { sky: ['#1a1222', '#3a2234'], hills: '#2e1f2c', water: ['#1b2a33', '#0b161c'], ripple: 'rgba(170,215,235,0.30)', rippleDark: 'rgba(0,0,0,0.35)',
    pads: ['#2f5a3c', '#24492f', '#1b3b25'], petals: ['#d94b74', '#f07397', '#ff9fb8'], heart: '#ffc971', glow: 'rgba(255,230,200,0.35)' },
  strength: { sky: ['#2a0e07', '#6a2a10'], sun: '#ff7f27', rays: 'rgba(255,140,50,0.14)', peaks: ['#5a2616', '#401a0f', '#2a0f08', '#170704'], snow: '#ffb27a' },
};

// Repeatable random numbers, so the landscape is the same on every visit and every resize.
function seeded(seed) {
  let a = seed;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const vgrad = (g, y0, y1, [a, b]) => { const l = g.createLinearGradient(0, y0, 0, y1); l.addColorStop(0, a); l.addColorStop(1, b); return l; };

function conifer(g, x, base, h, color) {
  const w = h * 0.36;
  g.fillStyle = color;
  g.fillRect(x - h * 0.02, base - h * 0.1, h * 0.04, h * 0.12);                   // trunk
  for (let k = 0; k < 4; k++) {                                                    // four tiers, each narrower
    const top = base - h + k * h * 0.2, bot = base - h * 0.05 - (3 - k) * h * 0.06, half = w * (0.42 + k * 0.2);
    g.beginPath(); g.moveTo(x, top); g.lineTo(x + half, bot); g.lineTo(x - half, bot); g.closePath(); g.fill();
  }
}

function forest(g, w, h, P, rnd) {
  const H = h * 0.5;
  g.fillStyle = vgrad(g, 0, h, P.sky); g.fillRect(0, 0, w, h);
  P.ridges.forEach((c, L) => {
    const base = H + L * h * 0.075, step = h * (0.035 + L * 0.02), tall = h * (0.16 + L * 0.075);
    for (let x = -step * rnd(); x < w + step; x += step * (0.6 + 0.8 * rnd())) conifer(g, x, base + rnd() * h * 0.02, tall * (0.65 + 0.6 * rnd()), c);
    g.fillStyle = c; g.fillRect(0, base, w, h - base);
    // Mist settling in front of every row but the nearest.
    if (L < P.ridges.length - 1) { const m = g.createLinearGradient(0, base - h * 0.08, 0, base + h * 0.03); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, P.mist); g.fillStyle = m; g.fillRect(0, base - h * 0.08, w, h * 0.11); }
  });
}

function lotus(g, x, y, s, P, flip) {
  const petal = (a, len, color) => {
    g.save(); g.translate(x, y); g.scale(1, flip ? -0.6 : 1); g.rotate(a); g.fillStyle = color;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.32, -len * 0.5, 0, -len); g.quadraticCurveTo(-len * 0.32, -len * 0.5, 0, 0); g.fill(); g.restore();
  };
  [-1.15, -0.6, 0.6, 1.15].forEach(a => petal(a, s * 0.85, P.petals[0]));
  [-0.85, -0.3, 0.3, 0.85].forEach(a => petal(a, s, P.petals[1]));
  petal(0, s * 1.05, P.petals[2]);
  g.fillStyle = P.heart; g.beginPath(); g.ellipse(x, y - (flip ? -s * 0.06 : s * 0.1), s * 0.14, s * 0.07, 0, 0, Math.PI * 2); g.fill();
}

function grace(g, w, h, P, rnd) {
  const H = h * 0.52;
  g.fillStyle = vgrad(g, 0, H, P.sky); g.fillRect(0, 0, w, H);
  const glow = g.createRadialGradient(w * 0.5, H * 0.6, 0, w * 0.5, H * 0.6, h * 0.45); glow.addColorStop(0, P.glow); glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow; g.fillRect(0, 0, w, H);
  g.fillStyle = P.hills; g.beginPath(); g.moveTo(0, H);                            // low hills on the far shore
  for (let x = 0; x <= w; x += w / 12) g.lineTo(x, H - h * (0.03 + 0.05 * Math.abs(Math.sin(x / w * 5 + 1)) + 0.01 * rnd()));
  g.lineTo(w, H); g.fill();
  g.fillStyle = vgrad(g, H, h, P.water); g.fillRect(0, H, w, h - H);
  // Ripples: short horizontal strokes, packed tighter towards the horizon.
  for (let i = 0; i < 90; i++) {
    const k = (i / 90) ** 1.6, y = H + 3 + k * (h - H), len = w * (0.04 + 0.14 * rnd()) * (0.4 + k), x = rnd() * w;
    g.strokeStyle = rnd() < 0.55 ? P.ripple : P.rippleDark; g.lineWidth = Math.max(1, h * 0.004 * (0.4 + k));
    g.beginPath(); g.moveTo(x - len / 2, y); g.lineTo(x + len / 2, y); g.stroke();
  }
  // Lily pads: flat ellipses with a notch, bigger as they come closer.
  for (let i = 0; i < 16; i++) {
    const k = rnd(), y = H + h * 0.06 + k * (h - H) * 0.85, r = h * (0.025 + 0.06 * k), x = rnd() * w, a = rnd() * Math.PI * 2;
    g.fillStyle = P.pads[Math.floor(rnd() * 3)];
    g.beginPath(); g.ellipse(x, y, r, r * 0.32, 0, a + 0.25, a + Math.PI * 2 - 0.25); g.lineTo(x, y); g.fill();
  }
  [[0.5, 0.7, 0.2], [0.22, 0.8, 0.13], [0.8, 0.64, 0.1]].forEach(([fx, fy, fs]) => {
    const x = w * fx, y = h * fy, s = h * fs;
    g.fillStyle = P.pads[1]; g.beginPath(); g.ellipse(x, y + s * 0.05, s * 0.75, s * 0.18, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.25; lotus(g, x, y + s * 0.12, s, P, true); g.globalAlpha = 1;          // its reflection
    lotus(g, x, y, s, P, false);
  });
}

function strength(g, w, h, P, rnd) {
  const H = h * 0.62, sx = w * 0.55, sy = h * 0.34;
  g.fillStyle = vgrad(g, 0, H, P.sky); g.fillRect(0, 0, w, h);
  // Rays: 24 wedges fanned from the sun, every other one lit.
  g.fillStyle = P.rays;
  for (let i = 0; i < 24; i += 2) {
    const a = (i / 24) * Math.PI * 2, b = ((i + 1) / 24) * Math.PI * 2, R = Math.hypot(w, h);
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + R * Math.cos(a), sy + R * Math.sin(a)); g.lineTo(sx + R * Math.cos(b), sy + R * Math.sin(b)); g.fill();
  }
  const sun = g.createRadialGradient(sx, sy, 0, sx, sy, h * 0.3); sun.addColorStop(0, '#fff6d8'); sun.addColorStop(0.28, P.sun); sun.addColorStop(1, 'rgba(255,176,32,0)');
  g.fillStyle = sun; g.beginPath(); g.arc(sx, sy, h * 0.3, 0, Math.PI * 2); g.fill();
  // Mountains, far to near; the far range holds the one great peak, capped with snow.
  P.peaks.forEach((c, L) => {
    const base = H + L * h * 0.09, n = 5 + L * 2, pts = [];
    for (let i = 0; i <= n; i++) pts.push([(i / n) * w * 1.1 - w * 0.05, base - h * (0.1 + 0.12 * rnd()) * (L ? 0.9 : 1)]);
    if (L === 0) pts.splice(3, 0, [sx, H - h * 0.42]);
    g.fillStyle = c; g.beginPath(); g.moveTo(0, h); pts.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(w, h); g.fill();
    if (L === 0) {
      const [px, py] = [sx, H - h * 0.42], d = h * 0.11;
      g.fillStyle = P.snow; g.beginPath(); g.moveTo(px, py); g.lineTo(px + d * 0.9, py + d); g.lineTo(px + d * 0.3, py + d * 0.8); g.lineTo(px, py + d * 1.05); g.lineTo(px - d * 0.35, py + d * 0.78); g.lineTo(px - d * 0.8, py + d); g.fill();
    }
  });
}

const PANELS = [forest, grace, strength];

// Paints the three panels into `canvas`, side by side (`stacked` false) or top to bottom, for the light or dark theme.
export function paintBackdrop(canvas, { stacked = false, dark = false } = {}) {
  const g = canvas.getContext('2d'), W = canvas.width, Hh = canvas.height, P = dark ? DARK : LIGHT;
  const pw = stacked ? W : W / 3, ph = stacked ? Hh / 3 : Hh, F = (stacked ? ph : pw) * 0.22;   // panel size; cross-fade width
  const off = document.createElement('canvas');
  PANELS.forEach((paint, i) => {
    off.width = Math.ceil(stacked ? pw : pw + 2 * F); off.height = Math.ceil(stacked ? ph + 2 * F : ph);
    const o = off.getContext('2d');
    paint(o, off.width, off.height, P[['forest', 'grace', 'strength'][i]], seeded(31 + i));
    if (i > 0) {                                     // fade in over the panel before; past 2F the gradient stays opaque
      const m = stacked ? o.createLinearGradient(0, 0, 0, 2 * F) : o.createLinearGradient(0, 0, 2 * F, 0);
      m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)');
      o.globalCompositeOperation = 'destination-in'; o.fillStyle = m; o.fillRect(0, 0, off.width, off.height);
      o.globalCompositeOperation = 'source-over';
    }
    g.drawImage(off, stacked ? 0 : i * pw - F, stacked ? i * ph - F : 0);
  });
}
