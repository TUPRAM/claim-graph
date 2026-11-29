// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from "vitest";
import {
  clearRecentMaps,
  forgetMap,
  formatRecentDate,
  readRecentMaps,
  RECENT_MAPS_KEY,
  rememberMap
} from "@/lib/recent-maps";

describe("recent maps", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("remembers maps newest first and moves a reopened map to the top", () => {
    rememberMap({ id: "a", question: "Should schools start later?" });
    rememberMap({ id: "b", question: "Should cities ban cars downtown?" });
    rememberMap({ id: "a", question: "Should schools start later?" });

    expect(readRecentMaps().map((map) => map.id)).toEqual(["a", "b"]);
  });

  it("never lists the shared demo or a map without a question", () => {
    rememberMap({ id: "demo", question: "Should cities ban cars downtown?" });
    rememberMap({ id: "c", question: "   " });

    expect(readRecentMaps()).toEqual([]);
  });

  it("keeps at most thirty maps", () => {
    for (let index = 0; index < 40; index += 1) {
      rememberMap({ id: `map-${index}`, question: `Question ${index}` });
    }

    const maps = readRecentMaps();

    expect(maps).toHaveLength(30);
    expect(maps[0].id).toBe("map-39");
  });

  it("removes one map or the whole list", () => {
    rememberMap({ id: "a", question: "One" });
    rememberMap({ id: "b", question: "Two" });

    forgetMap("a");
    expect(readRecentMaps().map((map) => map.id)).toEqual(["b"]);

    clearRecentMaps();
    expect(readRecentMaps()).toEqual([]);
  });

  it("ignores stored data that is not a list of maps", () => {
    window.localStorage.setItem(RECENT_MAPS_KEY, "{not json");
    expect(readRecentMaps()).toEqual([]);

    window.localStorage.setItem(RECENT_MAPS_KEY, JSON.stringify([{ id: 1 }, { id: "ok", question: "Q", at: "2026-01-01T00:00:00Z" }]));
    expect(readRecentMaps().map((map) => map.id)).toEqual(["ok"]);
  });

  it("describes dates relative to today", () => {
    const now = new Date(2026, 10, 29, 15, 0, 0);

    expect(formatRecentDate(new Date(2026, 10, 29, 9, 0, 0).toISOString(), now)).toBe("Today");
    expect(formatRecentDate(new Date(2026, 10, 28, 23, 0, 0).toISOString(), now)).toBe("Yesterday");
    expect(formatRecentDate(new Date(2026, 10, 25, 9, 0, 0).toISOString(), now)).toBe("4 days ago");
    expect(formatRecentDate("not a date", now)).toBe("");
  });
});
