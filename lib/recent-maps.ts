/**
 * Recent maps, remembered in this browser only.
 *
 * ClaimGraph has no accounts: a workspace belongs to whoever holds its link
 * and owner cookie. So "history" is a convenience list kept in localStorage,
 * never sent to the server, and it does not follow the reader to another
 * device.
 */

export interface RecentMap {
  id: string;
  question: string;
  /** ISO timestamp of the last time this map was opened or created here. */
  at: string;
}

export const RECENT_MAPS_KEY = "claimgraph-recent-maps";
export const RECENT_MAPS_EVENT = "claimgraph:recent-maps";
const LIMIT = 30;

function isRecentMap(value: unknown): value is RecentMap {
  if (!value || typeof value !== "object") {
    return false;
  }

  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.question === "string" &&
    typeof item.at === "string"
  );
}

export function readRecentMaps(): RecentMap[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(RECENT_MAPS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isRecentMap).slice(0, LIMIT) : [];
  } catch {
    return [];
  }
}

function writeRecentMaps(maps: RecentMap[]) {
  try {
    window.localStorage.setItem(RECENT_MAPS_KEY, JSON.stringify(maps.slice(0, LIMIT)));
    window.dispatchEvent(new Event(RECENT_MAPS_EVENT));
  } catch {
    // Storage can be unavailable (private windows, blocked site data). The
    // list is a convenience, so failing to save it is not an error.
  }
}

export function rememberMap(input: { id: string; question: string }) {
  const question = input.question.trim();

  if (typeof window === "undefined" || !input.id || input.id === "demo" || !question) {
    return;
  }

  const rest = readRecentMaps().filter((map) => map.id !== input.id);
  writeRecentMaps([{ id: input.id, question, at: new Date().toISOString() }, ...rest]);
}

export function forgetMap(id: string) {
  writeRecentMaps(readRecentMaps().filter((map) => map.id !== id));
}

export function clearRecentMaps() {
  writeRecentMaps([]);
}

export function formatRecentDate(iso: string, now: Date = new Date()) {
  const then = new Date(iso);

  if (Number.isNaN(then.getTime())) {
    return "";
  }

  const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(then)) / 86_400_000);

  if (days <= 0) {
    return "Today";
  }

  if (days === 1) {
    return "Yesterday";
  }

  if (days < 7) {
    return `${days} days ago`;
  }

  return then.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
