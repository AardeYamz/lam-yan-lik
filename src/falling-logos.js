// Falling logos behind the page, after v3.yannislam.org's floating-logos component: each logo sits in a vertical lane,
// lane-mates are evenly spaced on a looping fall track (so they never overlap), and each sways a little as it falls.
// Needs YL_LOGO, the logo's [fill, points] polygons (filled in by the build from the pinned yl-theme.js).
const LOGO_VARIANTS = ['clearcolor', 'gray', 'yellow', 'gold', 'red', 'lime', 'green', 'orange', 'cream'];
const LOGO_COLORS = { gray: '#808080', yellow: '#fff200', gold: '#ffc90e', red: '#ed1c24', lime: '#b5e61d', green: '#22b14c', orange: '#ff7f27', cream: '#efe4b0' };

function fallingLogos(host) {
  const MIN = 22, MAX = 48, GAP = 14, ROT = 25, LANE = MAX * (Math.cos(ROT * Math.PI / 180) + Math.sin(ROT * Math.PI / 180)) + GAP;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = () => LOGO_VARIANTS[Math.floor(Math.random() * LOGO_VARIANTS.length)];
  const logos = [];
  let elapsed = 0, raf = 0;

  function paint(logo) {
    logo.svg.querySelectorAll('polygon').forEach((p, i) => p.setAttribute('fill', logo.variant === 'clearcolor' ? YL_LOGO[i][0] : LOGO_COLORS[logo.variant]));
  }
  // A theme change gives every logo a new color, distinct from its current one.
  function recolor() {
    logos.forEach(l => { let v = l.variant; while (v === l.variant) v = pick(); l.variant = v; paint(l); });
  }
  function build() {
    host.textContent = '';
    logos.length = 0;
    const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight;
    const cols = Math.max(1, Math.floor(w / LANE));
    const count = Math.min(cols * 3, Math.round(rand(20, 40) * Math.max(1, w / 1200)));
    const lanes = Array.from({ length: cols }, () => []);
    for (let i = 0; i < count; i++) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '76.5 79 654 654');
      YL_LOGO.forEach(([, pts]) => { const p = document.createElementNS(svg.namespaceURI, 'polygon'); p.setAttribute('points', pts); svg.appendChild(p); });
      const size = Math.round(rand(MIN, MAX));
      svg.setAttribute('width', size);
      svg.setAttribute('height', size);
      svg.style.opacity = rand(0.16, 0.38).toFixed(2);
      host.appendChild(svg);
      const logo = { svg, size, rot: rand(-ROT, ROT), variant: pick(), sway: rand(0.6, 1.4), swayPhase: rand(0, 6.28) };
      paint(logo);
      logos.push(logo);
      lanes[i % cols].push(logo);
    }
    lanes.forEach((lane, c) => {
      if (!lane.length) return;
      const track = Math.max(h + MAX * 2, lane.length * LANE), speed = rand(18, 55), step = track / lane.length, offset = rand(0, track);
      lane.forEach((l, k) => { l.x = c * LANE + (LANE - MAX) / 2; l.track = track; l.speed = speed; l.phase = (k * step + offset) % track; });
    });
    render();
  }
  function render() {
    for (const l of logos) {
      const y = ((l.phase + l.speed * elapsed) % l.track + l.track) % l.track - l.size;
      const x = l.x + 10 * Math.sin(elapsed * l.sway + l.swayPhase);
      l.svg.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${l.rot.toFixed(1)}deg)`;
    }
  }
  function loop() {
    const start = performance.now() - elapsed * 1000;
    const tick = now => { elapsed = (now - start) / 1000; render(); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  }
  const sync = () => { cancelAnimationFrame(raf); if (!reduced && !document.hidden) loop(); };

  build();
  sync();
  document.addEventListener('visibilitychange', sync);
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(build, 200); });
  addEventListener('yl-themechange', recolor);
}
