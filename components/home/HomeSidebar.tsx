"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import {
  clearRecentMaps,
  forgetMap,
  formatRecentDate,
  readRecentMaps,
  RECENT_MAPS_EVENT,
  type RecentMap
} from "@/lib/recent-maps";

const COLLAPSED_KEY = "claimgraph-sidebar-collapsed";

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/**
 * The home page's side panel: start a new map, return to recent ones, and
 * reach settings. There are no accounts, so the profile row says so plainly
 * and history is this browser's own list.
 */
export function HomeSidebar({
  privacyNotice,
  canCreateMaps = true
}: {
  privacyNotice: string;
  canCreateMaps?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [maps, setMaps] = useState<RecentMap[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setMaps(readRecentMaps());

    sync();
    setReady(true);

    try {
      setCollapsed(window.localStorage.getItem(COLLAPSED_KEY) === "true");
    } catch {
      // Optional preference.
    }

    window.addEventListener(RECENT_MAPS_EVENT, sync);
    window.addEventListener("storage", sync);

    return () => {
      window.removeEventListener(RECENT_MAPS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;

      try {
        window.localStorage.setItem(COLLAPSED_KEY, String(next));
      } catch {
        // Optional preference.
      }

      return next;
    });
  }

  function startNewMap() {
    setMobileOpen(false);
    const field = document.querySelector<HTMLTextAreaElement>(".composer-command__question textarea");
    field?.focus();
  }

  return (
    <>
      <button
        type="button"
        className="home-side__open"
        aria-label="Open menu"
        aria-expanded={mobileOpen}
        aria-controls="home-sidebar"
        onClick={() => setMobileOpen(true)}
      >
        <Icon d="M4 7h16M4 12h16M4 17h16" />
      </button>
      {mobileOpen ? (
        <button
          type="button"
          className="home-side__scrim"
          aria-label="Close menu"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        id="home-sidebar"
        className="home-side"
        data-collapsed={collapsed ? "true" : "false"}
        data-mobile-open={mobileOpen ? "true" : "false"}
        aria-label="ClaimGraph menu"
      >
        <div className="home-side__top">
          <Link href="/" className="home-side__brand" aria-label="ClaimGraph home">
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <rect className="ws-mark__tile" x="2" y="2" width="60" height="60" rx="16" />
              <path className="ws-mark__link" d="M29.5 25.5 22.5 38M34.5 25.5 41.5 38" />
              <circle className="ws-mark__question" cx="32" cy="20" r="6" />
              <circle className="ws-mark__for" cx="20" cy="43" r="6" />
              <circle className="ws-mark__against" cx="44" cy="43" r="6" />
            </svg>
            <span className="home-side__label">ClaimGraph</span>
          </Link>
          <button
            type="button"
            className="home-side__icon home-side__collapse"
            aria-label={collapsed ? "Expand menu" : "Collapse menu"}
            aria-expanded={!collapsed}
            onClick={toggleCollapsed}
          >
            <Icon d={collapsed ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6"} />
          </button>
          <button
            type="button"
            className="home-side__icon home-side__close"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          >
            <Icon d="M6 6l12 12M18 6L6 18" />
          </button>
        </div>

        <nav className="home-side__nav" aria-label="Maps">
          {canCreateMaps ? (
            <button type="button" className="home-side__item home-side__item--primary" onClick={startNewMap}>
              <Icon d="M12 5v14M5 12h14" />
              <span className="home-side__label">New map</span>
            </button>
          ) : null}
          <Link href="/workspace/demo" className="home-side__item">
            <Icon d="M4 6h7v7H4zM13 11h7v7h-7zM11 9.5h2M7.5 13v3.5H13" />
            <span className="home-side__label">Demo map</span>
          </Link>
        </nav>

        <section className="home-side__recent" aria-labelledby="home-side-recent">
          <h2 id="home-side-recent" className="home-side__heading">
            Recent maps
          </h2>
          {ready && maps.length ? (
            <ul className="home-side__list">
              {maps.map((map) => (
                <li key={map.id} className="home-side__row">
                  <Link href={`/workspace/${map.id}`} className="home-side__map" title={map.question}>
                    <span className="home-side__map-title">{map.question}</span>
                    <span className="home-side__map-date">{formatRecentDate(map.at)}</span>
                  </Link>
                  <button
                    type="button"
                    className="home-side__icon home-side__forget"
                    aria-label={`Remove "${map.question}" from recent maps`}
                    onClick={() => forgetMap(map.id)}
                  >
                    <Icon d="M6 6l12 12M18 6L6 18" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="home-side__empty">
              Maps you create or open will be listed here. The list is kept in this browser only.
            </p>
          )}
        </section>

        <div className="home-side__bottom">
          <details className="home-side__settings">
            <summary className="home-side__item">
              <Icon d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4.5v5M6 14.5v5" />
              <span className="home-side__label">Settings</span>
            </summary>
            <div className="home-side__panel">
              <div className="home-side__setting">
                <span>Appearance</span>
                <ThemeToggle />
              </div>
              <div className="home-side__setting">
                <span>Recent maps</span>
                <button
                  type="button"
                  className="home-side__text-button"
                  onClick={clearRecentMaps}
                  disabled={!maps.length}
                >
                  Clear list
                </button>
              </div>
              <details className="home-side__privacy">
                <summary>Privacy and retention</summary>
                <p>{privacyNotice}</p>
              </details>
              <a
                className="home-side__text-button"
                href="https://github.com/TUPRAM/claim-graph"
                target="_blank"
                rel="noreferrer"
              >
                Source on GitHub
              </a>
            </div>
          </details>

          <div className="home-side__profile" title="ClaimGraph does not have accounts yet">
            <span className="home-side__avatar" aria-hidden="true">
              G
            </span>
            <span className="home-side__label home-side__profile-text">
              <strong>Guest</strong>
              <span>{canCreateMaps ? "No account needed" : "Demo only"}</span>
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
