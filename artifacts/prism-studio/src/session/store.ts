// Everything about the child stays in this browser. No account, no server.
import type { Progress } from "./engine.ts";
import type { SpeciesKey } from "../lib/supabase";

export interface Child {
  name: string;
  buddy: SpeciesKey;
}
export interface SaveFile {
  child: Child | null;
  progress: Progress;
  /** Day numbers of finished sessions. */
  nights: number[];
}

const KEY = "dotbit:ten-minutes:v1";
const EMPTY: SaveFile = { child: null, progress: {}, nights: [] };

export function load(): SaveFile {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<SaveFile>) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export function save(file: SaveFile): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(file));
  } catch {
    // Private browsing or a full disk: tonight still works, it just isn't kept.
  }
}
