import { useEffect, useState } from "react";

/**
 * How long a closed detail panel or sheet stays mounted so it can slide out —
 * the `--dur-base` the stylesheet animates it on. Under
 * `prefers-reduced-motion` the token is 0 ms and the panel is simply invisible
 * for this long.
 */
export const PANEL_SLIDE_MS = 220;

/** `value`, and for `ms` after it becomes `undefined`, the last value it had. */
export function useLingering<T>(value: T | undefined, ms: number): T | undefined {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (value !== undefined) {
      setShown(value);
      return undefined;
    }
    const timer = window.setTimeout(() => setShown(undefined), ms);
    return () => {
      window.clearTimeout(timer);
    };
  }, [value, ms]);
  return value ?? shown;
}
