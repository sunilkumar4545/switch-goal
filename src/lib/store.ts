import rawData from "@/data/tracker-data.json";
import type { TrackerState } from "@/data/types";

export const STORAGE_KEY = "switch-goal-state-v1";
export const LAST_SAVED_KEY = "switch-goal-last-saved";

/** Returns a fresh deep clone of the Excel baseline dataset. */
export function getBaselineState(): TrackerState {
  return structuredClone(rawData as unknown as TrackerState);
}

/**
 * Storage adapter — currently backed by localStorage.
 *
 * Cross-device sync note:
 * To persist checkboxes across laptop + phone automatically after deploying free:
 * swap `loadTrackerState` / `saveTrackerState` below for Supabase Free Postgres
 * (or a Netlify/Vercel API route backed by Neon Free Postgres).
 */
export function loadTrackerState(): TrackerState {
  if (typeof window === "undefined") return getBaselineState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getBaselineState();
    const parsed = JSON.parse(raw) as Partial<TrackerState>;
    const base = getBaselineState();
    // Preserve saved progress while ensuring newly added baseline resources (e.g. Recall4224) appear
    const savedResources = Array.isArray(parsed.resources) ? parsed.resources : base.resources;
    const mergedResources = [...savedResources];
    for (const br of base.resources) {
      if (!mergedResources.some((r) => r.id === br.id)) mergedResources.push(br);
    }
    return {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
      resources: mergedResources,
      offerCompare: parsed.offerCompare ?? base.offerCompare,
    };
  } catch {
    return getBaselineState();
  }
}

export function saveTrackerState(state: TrackerState): string | null {
  if (typeof window === "undefined") return null;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    const stamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    window.localStorage.setItem(LAST_SAVED_KEY, stamp);
    return stamp;
  } catch {
    return null;
  }
}

export function loadLastSaved(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(LAST_SAVED_KEY);
  } catch {
    return null;
  }
}

export function resetTrackerState(): TrackerState {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LAST_SAVED_KEY);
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

export async function importStateFromFile(file: File): Promise<TrackerState> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<TrackerState>;
  if (!parsed || !Array.isArray(parsed.skills) || !Array.isArray(parsed.weeks)) {
    throw new Error("Invalid Switch Goal backup JSON file.");
  }
  const base = getBaselineState();
  const next: TrackerState = {
    ...base,
    ...parsed,
    settings: { ...base.settings, ...(parsed.settings ?? {}) },
    offerCompare: parsed.offerCompare ?? base.offerCompare,
  };
  saveTrackerState(next);
  return next;
}
