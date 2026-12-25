import { Suspense, lazy, useState } from "react";
import { createRoot } from "react-dom/client";
import NameSvg from "../components/NameSvg.jsx";
import { useMediaQuery } from "../lib/hooks.js";
import "../app.css";

// three.js is only fetched when the 3D view is shown.
const Name3D = lazy(() => import("../components/Name3D.jsx"));

// A loose, hand-written feel: each character tilted and nudged, set a little tight.
const TILT_H = [
  { rot: -4, dy: 30, scale: 1.02 },
  { rot: 2, dy: -20, scale: 0.98 },
  { rot: -3, dy: 20, scale: 1.04 },
];
const TILT_V = [
  { rot: -4, dx: 20, scale: 1.02 },
  { rot: 2, dx: -20, scale: 0.98 },
  { rot: -3, dx: 15, scale: 1.04 },
];
const VIEWS = ["2D", "3D"],
  KEY = "name-view";

// 3D unless the visitor chose 2D before. Storage can be blocked; the page works without it.
function savedView() {
  try {
    return localStorage.getItem(KEY) === "2D" ? "2D" : "3D";
  } catch {
    return "3D";
  }
}

function Home() {
  // On phones the name runs downwards, like traditional Chinese writing, sized to fit the screen.
  const v = useMediaQuery("(max-width: 700px)");
  const [view, setView] = useState(savedView);
  // WCAG 2.2.2: the loop can be stopped. Under reduced motion nothing moves, so there is no button.
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [paused, setPaused] = useState(false);
  const pick = (next) => {
    setView(next);
    setPaused(false); // a view mounted paused would stay blank
    try {
      localStorage.setItem(KEY, next);
    } catch {}
  };
  const flat = (
    <NameSvg
      viewBox={v ? "-60 -40 1144 3312" : "-60 -40 3392 1100"}
      label="林恩力"
      gap={60}
      vertical={v}
      tilt={v ? TILT_V : TILT_H}
      loop
      speed={0.45}
      paused={paused}
    />
  );
  return (
    <main className={"home" + (view === "3D" ? " is3d" : "")}>
      <h1 className="sr-only">林恩力 (Lam Yan Lik)</h1>
      {view === "3D" ? (
        <Suspense fallback={<div className="stage3d" />}>
          <Name3D fallback={flat} paused={paused} />
        </Suspense>
      ) : (
        flat
      )}
      <nav className="links">
        <div className="seg" role="group" aria-label="View">
          {VIEWS.map((name) => (
            <button
              key={name}
              type="button"
              className="yl-btn"
              aria-pressed={view === name}
              onClick={() => pick(name)}
            >
              {name}
            </button>
          ))}
        </div>
        {!still && (
          <button
            type="button"
            className="yl-btn play"
            aria-label={paused ? "Play" : "Pause"}
            title={paused ? "Play" : "Pause"}
            onClick={() => setPaused((p) => !p)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d={paused ? "M8 5v14l11-7z" : "M6 5h4v14H6zM14 5h4v14h-4z"}
              />
            </svg>
          </button>
        )}
        <a className="yl-btn" href="copy/">
          Copy name
        </a>
        <a className="yl-btn" href="stroke-order/">
          Stroke order &rarr;
        </a>
      </nav>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<Home />);
