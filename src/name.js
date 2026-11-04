// Draws 林恩力 from the stroke data (Hanzi Writer data, 1024-unit glyph box, y up) as one SVG, one colored path per stroke.
// Each stroke is its own shape (clip) with a thick line along its median on top; animating the line's dash reveals the stroke.
const SVGNS = 'http://www.w3.org/2000/svg';
const CHARS = ['林', '恩', '力'];
const CSS = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const el = (tag, attrs, parent) => {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};

// One color per stroke, cycling through the theme: the name gradient's three colors, then three slates.
const palette = () => [...(CSS('--name-gradient').match(/#[0-9a-f]{3,8}/gi) || []),
  CSS('--color-lightest-slate'), CSS('--color-light-slate'), CSS('--color-slate')];

// Ramer-Douglas-Peucker: the fewest points that keep a polyline within eps of the original, so a curved stroke becomes straight segments.
function simplify(pts, eps) {
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1], d = Math.hypot(bx - ax, by - ay) || 1;
  let far = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const dist = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / d;
    if (dist > far) { far = dist; at = i; }
  }
  return far > eps ? [...simplify(pts.slice(0, at + 1), eps).slice(0, -1), ...simplify(pts.slice(at), eps)] : [pts[0], pts[pts.length - 1]];
}

// opts.lines: draw each stroke as straight segments (a monoline, no brush shape) of width opts.width instead of the brush outline.
// opts.gap: space between characters (glyph units); opts.style(i): {dx, dy, rot, scale} per character.
function drawName(svg, data, opts = {}) {
  const gap = opts.gap ?? 100, strokes = [];
  let x = 0, n = 0;
  CHARS.forEach((ch, ci) => {
    const st = opts.style ? opts.style(ci) : {};
    const g = el('g', { transform: `translate(${x + (st.dx || 0)} ${st.dy || 0}) rotate(${st.rot || 0} 512 512) translate(512 512) scale(${st.scale || 1}) translate(-512 -512)` }, svg);
    const flip = el('g', { transform: 'scale(1,-1) translate(0,-900)' }, g);
    data[ch].strokes.forEach((d, si) => {
      const id = `s${ci}-${si}`;
      const m = data[ch].medians[si];
      if (opts.lines) {
        const pts = simplify(m, opts.eps ?? 45);
        const line = el('path', { d: 'M' + pts.map(p => p.join(' ')).join('L'), fill: 'none', 'stroke-width': opts.width ?? 70, 'stroke-linecap': 'square', 'stroke-linejoin': 'miter', class: 'stroke c' + (n++ % 6) }, flip);
        const len = line.getTotalLength();
        line.style.strokeDasharray = `${len} ${len + 10}`;
        strokes.push({ line, len });
        return;
      }
      el('path', { d }, el('clipPath', { id }, flip));
      const [px, py] = m[m.length - 2], [lx, ly] = m[m.length - 1];
      const k = Math.hypot(lx - px, ly - py) || 1;
      const pts = [...m, [lx + (lx - px) / k * 50, ly + (ly - py) / k * 50]];
      const line = el('path', { d: 'M' + pts.map(p => p.join(' ')).join('L'), fill: 'none', 'stroke-width': 240, 'clip-path': `url(#${id})`, class: 'stroke c' + (n++ % 6) }, flip);
      const len = line.getTotalLength();
      line.style.strokeDasharray = `${len} ${len + 10}`;
      strokes.push({ line, len });
    });
    x += 1024 + gap;
  });
  return strokes;
}

// Sets --c0..--c5 on the svg from the current theme; call again on yl-themechange.
function colorName(svg) { palette().forEach((c, i) => svg.style.setProperty('--c' + i, c)); }
window.addEventListener('yl-themechange', () => document.querySelectorAll('svg.name').forEach(colorName));

// Draws the strokes in order. loop: repeat forever, fading out after `hold` ms. Returns the stroke animations.
function playName(strokes, { loop = false, hold = 2500, fade = 700, speed = 1 } = {}) {
  strokes.forEach(s => s.line.getAnimations().forEach(a => a.cancel()));
  let t = 300;
  const plan = strokes.map(s => { const dur = (350 + s.len * 0.8) * speed, start = t; t += dur + 150 * speed; return { s, start, dur }; });
  const total = t + hold + fade;
  return plan.map(({ s, start, dur }) => {
    if (!loop) return s.line.animate([{ strokeDashoffset: s.len }, { strokeDashoffset: 0 }], { duration: dur, delay: start, easing: 'ease-in-out', fill: 'both' });
    const o = ms => ms / total;
    return s.line.animate([
      { strokeDashoffset: s.len, opacity: 1, offset: 0 },
      { strokeDashoffset: s.len, opacity: 1, offset: o(start), easing: 'ease-in-out' },
      { strokeDashoffset: 0, opacity: 1, offset: o(start + dur) },
      { strokeDashoffset: 0, opacity: 1, offset: o(total - fade) },
      { strokeDashoffset: 0, opacity: 0, offset: 1 }
    ], { duration: total, iterations: Infinity });
  });
}
