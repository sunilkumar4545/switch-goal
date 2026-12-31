import rawData from "@/data/tracker-data.json";
import type { TrackerState } from "@/data/types";

export const STORAGE_KEY = "switch-goal-state-v1";

/** Returns a fresh deep clone of the Excel baseline dataset. */
export function getBaselineState(): TrackerState {
  return structuredClone(rawData as unknown as TrackerState);
}

/**
 * Storage adapter — currently backed by localStorage.
 * When adding a backend later, swap these load/save helpers for fetch() calls.
 */
export function loadTrackerState(): TrackerState {
  if (typeof window === "undefined") return getBaselineState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getBaselineState();
    const parsed = JSON.parse(raw) as Partial<TrackerState>;
    const base = getBaselineState();
    return {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
      offerCompare: parsed.offerCompare ?? base.offerCompare,
    };
  } catch {
    return getBaselineState();
  }
}

export function saveTrackerState(state: TrackerState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors gracefully
  }
}

export function resetTrackerState(): TrackerState {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  return getBaselineState();
}

export function exportStateAsJson(state: TrackerState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `switch-goal-backup-${stamp}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
