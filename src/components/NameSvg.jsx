// 林恩力 as one SVG, one colored path per stroke. Each stroke is its own shape (clip) with a thick line along its
// median on top; animating the line's dash reveals the stroke.
import { useEffect, useId, useLayoutEffect, useRef } from "react";
import {
  BOX_PAD,
  CELL,
  CHARS,
  STROKES,
  medianPath,
  strokePlan,
} from "../lib/name.js";
import { usePalette } from "../lib/hooks.js";

// vertical: stack the characters top to bottom (as in traditional writing) instead of left to right.
// boxes: a rounded box behind each character. gap: space between characters (glyph units).
// tilt: [{dx, dy, rot, scale}] per character. loop: repeat forever, fading out after `hold` ms.
export default function NameSvg({
  viewBox,
  label,
  vertical = false,
  boxes = false,
  gap = 100,
  tilt,
  loop = false,
  speed = 1,
  hold = 2500,
  fade = 700,
  paused = false,
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const palette = usePalette();
  const lines = useRef([]);
  const anims = useRef([]);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useLayoutEffect(() => {
    const lens = lines.current.map((l) => l.getTotalLength());
    lines.current.forEach((l, i) => {
      l.style.strokeDasharray = `${lens[i]} ${lens[i] + 10}`;
    });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      anims.current = [];
      return;
    } // reduced motion: show the finished name, no animation
    const { plan, end } = strokePlan(lens, speed);
    const total = end + hold + fade,
      o = (ms) => ms / total;
    anims.current = plan.map(({ start, dur }, i) => {
      const line = lines.current[i],
        len = lens[i];
      if (!loop)
        return line.animate(
          [{ strokeDashoffset: len }, { strokeDashoffset: 0 }],
          { duration: dur, delay: start, easing: "ease-in-out", fill: "both" },
        );
      return line.animate(
        [
          { strokeDashoffset: len, opacity: 1, offset: 0 },
          {
            strokeDashoffset: len,
            opacity: 1,
            offset: o(start),
            easing: "ease-in-out",
          },
          { strokeDashoffset: 0, opacity: 1, offset: o(start + dur) },
          { strokeDashoffset: 0, opacity: 1, offset: o(total - fade) },
          { strokeDashoffset: 0, opacity: 0, offset: 1 },
        ],
        { duration: total, iterations: Infinity },
      );
    });
    if (pausedRef.current) anims.current.forEach((a) => a.pause());
    return () => anims.current.forEach((a) => a.cancel());
  }, [vertical, loop, speed, hold, fade]);

  useEffect(() => {
    anims.current.forEach((a) => (paused ? a.pause() : a.play()));
  }, [paused]);

  const vars = Object.fromEntries(palette.map((c, i) => ["--c" + i, c]));
  return (
    <svg
      className={"name" + (vertical ? " v" : "")}
      viewBox={viewBox}
      role="img"
      aria-label={label}
      style={vars}
    >
      {CHARS.map((ch, ci) => {
        const st = tilt?.[ci] || {},
          pos = ci * (CELL + gap);
        const x = vertical ? st.dx || 0 : pos + (st.dx || 0),
          y = vertical ? pos + (st.dy || 0) : st.dy || 0;
        return (
          <g
            key={ch}
            transform={`translate(${x} ${y}) rotate(${st.rot || 0} 512 512) translate(512 512) scale(${st.scale || 1}) translate(-512 -512)`}
          >
            {boxes && (
              <rect
                className="box"
                x={-BOX_PAD}
                y={-BOX_PAD}
                width={CELL + 2 * BOX_PAD}
                height={CELL + 2 * BOX_PAD}
                rx="48"
              />
            )}
            <g transform="scale(1,-1) translate(0,-900)">
              {STROKES.filter((s) => s.ci === ci).map((s) => (
                <g key={s.si}>
                  <clipPath id={`${uid}s${s.n}`}>
                    <path d={s.d} />
                  </clipPath>
                  <path
                    ref={(e) => {
                      if (e) lines.current[s.n] = e;
                    }}
                    className={"stroke c" + (s.n % 6)}
                    d={medianPath(s.median)}
                    fill="none"
                    strokeWidth="240"
                    clipPath={`url(#${uid}s${s.n})`}
                  />
                </g>
              ))}
            </g>
          </g>
        );
      })}
    </svg>
  );
}
