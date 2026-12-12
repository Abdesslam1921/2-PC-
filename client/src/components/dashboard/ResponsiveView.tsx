import { useEffect, useState, type ReactNode } from "react";

export type ResponsiveMode = "mobile" | "tablet" | "desktop";

const MOBILE_QUERY = "(max-width: 767px)";
const TABLET_QUERY = "(min-width: 768px) and (max-width: 1279px)";

function currentMode(): ResponsiveMode {
  if (typeof window === "undefined" || !window.matchMedia) return "desktop";
  if (window.matchMedia(MOBILE_QUERY).matches) return "mobile";
  if (window.matchMedia(TABLET_QUERY).matches) return "tablet";
  return "desktop";
}

/**
 * One layout at a time: mobile cards, tablet compact table, desktop full table.
 * Listens to matchMedia so only the active layout is mounted in the DOM.
 */
export function useResponsiveMode(): ResponsiveMode {
  const [mode, setMode] = useState<ResponsiveMode>(currentMode);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const lists = [MOBILE_QUERY, TABLET_QUERY].map(query =>
      window.matchMedia(query)
    );
    const update = () => setMode(currentMode());
    for (const list of lists) {
      if (list.addEventListener) list.addEventListener("change", update);
      else list.addListener?.(update);
    }
    update();
    return () => {
      for (const list of lists) {
        if (list.removeEventListener)
          list.removeEventListener("change", update);
        else list.removeListener?.(update);
      }
    };
  }, []);

  return mode;
}

export function ResponsiveView({
  cards,
  table,
}: {
  cards: () => ReactNode;
  table: (mode: "tablet" | "desktop") => ReactNode;
}) {
  const mode = useResponsiveMode();
  if (mode === "mobile") return <>{cards()}</>;
  return <>{table(mode)}</>;
}
