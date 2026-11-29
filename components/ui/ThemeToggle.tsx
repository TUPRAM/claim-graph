"use client";

import { useEffect, useState } from "react";

export type ThemeMode = "light" | "dark";

export const THEME_STORAGE_KEY = "claimgraph-theme";

/**
 * Runs before first paint (see app/layout.tsx) so a saved choice never flashes
 * the other mode. With no saved choice the page follows the system setting.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var m=localStorage.getItem("${THEME_STORAGE_KEY}");if(m==="light"||m==="dark"){document.documentElement.setAttribute("data-theme",m);}}catch(e){}})();`;

function readMode(): ThemeMode {
  const explicit = document.documentElement.getAttribute("data-theme");

  if (explicit === "light" || explicit === "dark") {
    return explicit;
  }

  return typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  // Unknown until mounted, so server and client render the same markup.
  const [mode, setMode] = useState<ThemeMode | null>(null);

  useEffect(() => {
    setMode(readMode());

    if (typeof window.matchMedia !== "function") {
      return;
    }

    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setMode(readMode());

    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  function choose(next: ThemeMode) {
    document.documentElement.setAttribute("data-theme", next);

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage is optional; the choice still applies to this page view.
    }

    setMode(next);
  }

  return (
    <div className={`theme-toggle ${className}`.trim()} role="group" aria-label="Colour mode">
      <button
        type="button"
        className="theme-toggle__option"
        aria-pressed={mode === "light"}
        onClick={() => choose("light")}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
        </svg>
        <span>Light</span>
      </button>
      <button
        type="button"
        className="theme-toggle__option"
        aria-pressed={mode === "dark"}
        onClick={() => choose("dark")}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
        </svg>
        <span>Dark</span>
      </button>
    </div>
  );
}
