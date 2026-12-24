"use client";

import { useEffect, useState } from "react";

/** Whether Ctrl or Cmd is held down. Listens (and reports) only while `enabled`. */
export function useModifierHeld(enabled: boolean): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const sync = (e: KeyboardEvent) => setHeld(e.ctrlKey || e.metaKey);
    // A keyup that happens in another window is never seen here.
    const clear = () => setHeld(false);
    window.addEventListener("keydown", sync);
    window.addEventListener("keyup", sync);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", sync);
      window.removeEventListener("keyup", sync);
      window.removeEventListener("blur", clear);
      clear();
    };
  }, [enabled]);
  return enabled && held;
}
