import { useState } from "react";
import { createRoot } from "react-dom/client";
import "../app.css";

const NAMES = [
  { label: "中文", text: "林恩力", lang: "zh-Hant" },
  { label: "English", text: "Lam Yan Lik", lang: "en" },
  { label: "Full", text: "Yannis Lam", lang: "en" },
];

// The async clipboard API needs a secure context; fall back to a hidden textarea and execCommand.
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {}
  const t = document.createElement("textarea");
  t.value = text;
  t.style.cssText = "position:fixed;opacity:0";
  document.body.appendChild(t);
  t.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {}
  t.remove();
  return ok;
}

function Row({ label, text, lang }) {
  const [state, setState] = useState("");
  const copy = async () => {
    setState((await copyText(text)) ? "Copied" : "Press Ctrl+C");
    setTimeout(() => setState(""), 1600);
  };
  return (
    <div className="copyrow">
      <span className="copylabel">{label}</span>
      <span className="copytext" lang={lang}>
        {text}
      </span>
      <button
        type="button"
        className="yl-btn"
        onClick={copy}
        aria-live="polite"
      >
        {state || "Copy"}
      </button>
    </div>
  );
}

function Copy() {
  return (
    <main className="copy">
      {NAMES.map((n) => (
        <Row key={n.label} {...n} />
      ))}
      <div className="ctl">
        <a className="yl-btn" href="../">
          &larr; 林恩力
        </a>
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<Copy />);
