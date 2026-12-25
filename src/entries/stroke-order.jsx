import { useState } from "react";
import { createRoot } from "react-dom/client";
import NameSvg from "../components/NameSvg.jsx";
import { useMediaQuery } from "../lib/hooks.js";
import "../app.css";

function StrokeOrder() {
  const v = useMediaQuery("(max-width: 700px)");
  const [paused, setPaused] = useState(false);
  return (
    <main className="order">
      <NameSvg
        viewBox={v ? "-50 -50 1124 3432" : "-50 -50 3432 1124"}
        label="Stroke-order animation of 林恩力"
        boxes
        gap={130}
        vertical={v}
        loop
        paused={paused}
      />
      <p className="say">
        林 lam4 &nbsp;&middot;&nbsp; 恩 jan1 &nbsp;&middot;&nbsp; 力 lik6
      </p>
      <div className="ctl">
        <a className="yl-btn" href="../">
          &larr; 林恩力
        </a>
        <button
          type="button"
          className="yl-btn"
          aria-pressed={paused}
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? "Resume" : "Pause"}
        </button>
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<StrokeOrder />);
