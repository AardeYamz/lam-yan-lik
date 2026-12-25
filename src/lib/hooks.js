import { useEffect, useState } from "react";
import { readPalette } from "./name.js";

export function useMediaQuery(query) {
  const [on, setOn] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const mq = matchMedia(query),
      f = () => setOn(mq.matches);
    mq.addEventListener("change", f);
    f();
    return () => mq.removeEventListener("change", f);
  }, [query]);
  return on;
}

// The per-stroke colors of the current theme; re-read when the theme script switches mode.
export function usePalette() {
  const [palette, setPalette] = useState(readPalette);
  useEffect(() => {
    const f = () => setPalette(readPalette());
    window.addEventListener("yl-themechange", f);
    return () => window.removeEventListener("yl-themechange", f);
  }, []);
  return palette;
}
