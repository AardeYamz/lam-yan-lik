// Shared geometry and timing for 林恩力, from the stroke data (Hanzi Writer data, 1024-unit glyph box, y up).
// No DOM or React here: NameSvg.jsx (2D) and Name3D.jsx (3D) both draw from these.
import DATA from '../stroke-data.json';

export const CHARS = ['林', '恩', '力'];
export const CELL = 1024;
export const BOX_PAD = 30;

// Every stroke of the name in writing order: ci/si index the character and its stroke, n counts across the whole name.
export const STROKES = CHARS.flatMap((ch, ci) =>
  DATA[ch].strokes.map((d, si) => ({ ci, si, d, median: DATA[ch].medians[si] }))
).map((s, n) => ({ ...s, n }));

// The median as an SVG path, run 50 units past its end so the thick line covers the stroke's tip.
export function medianPath(m) {
  const [px, py] = m[m.length - 2], [lx, ly] = m[m.length - 1];
  const k = Math.hypot(lx - px, ly - py) || 1;
  const pts = [...m, [lx + (lx - px) / k * 50, ly + (ly - py) / k * 50]];
  return 'M' + pts.map(p => p.join(' ')).join('L');
}

// Cumulative length along a median, one entry per point.
export function medianLengths(m) {
  const cum = [0];
  for (let i = 1; i < m.length; i++) cum.push(cum[i - 1] + Math.hypot(m[i][0] - m[i - 1][0], m[i][1] - m[i - 1][1]));
  return cum;
}

// When each stroke starts and how long it takes (ms), given its length; `end` is when the last one finishes.
export function strokePlan(lens, speed = 1) {
  let t = 300;
  const plan = lens.map(len => { const dur = (350 + len * 0.8) * speed, start = t; t += dur + 150 * speed; return { start, dur }; });
  return { plan, end: t };
}

const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

// One color per stroke, cycling through the theme: the name gradient's three colors, then the three inks
// (on-surface, secondary, on-surface-variant).
export const readPalette = () => [...(css('--yl-color-name-gradient').match(/#[0-9a-f]{3,8}/gi) || []),
  css('--md-sys-color-on-surface'), css('--md-sys-color-secondary'), css('--md-sys-color-on-surface-variant')];

// The theme's orange (its primary color; --color-orange is an older alias for it), which the 3D seal takes.
export const readAccent = () => css('--md-sys-color-primary');

// The colors the 3D portrait is shaded with: the page and its ink, the orange, the slate (the theme's quiet blue-grey, brown
// in light mode) and the brightest text color.
export const readTones = () => ({ page: css('--md-sys-color-surface'), ink: css('--md-sys-color-on-surface'), orange: css('--md-sys-color-primary'),
  slate: css('--md-sys-color-secondary'), bright: css('--yl-color-emphasis') });
