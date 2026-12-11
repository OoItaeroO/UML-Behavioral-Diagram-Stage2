/** Undo / redo over whole documents. */
import type { BddDocument } from './model';

export interface History {
  past: BddDocument[];
  present: BddDocument;
  future: BddDocument[];
  /** Merge key of the latest edit; see `record`. */
  key: string | null;
}

const LIMIT = 100;

export const startHistory = (doc: BddDocument): History => ({ past: [], present: doc, future: [], key: null });

/**
 * Record an edit. Consecutive edits with the same `key` (typing in one field,
 * the moves of one drag) are undone in a single step.
 */
export function record(history: History, next: BddDocument, key: string | null = null): History {
  if (next === history.present) return history;
  if (key !== null && key === history.key) return { ...history, present: next, future: [] };
  return { past: [...history.past, history.present].slice(-LIMIT), present: next, future: [], key };
}

export function undo(history: History): History {
  const previous = history.past.at(-1);
  if (!previous) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
    key: null,
  };
}

export function redo(history: History): History {
  const [next, ...rest] = history.future;
  if (!next) return history;
  return { past: [...history.past, history.present], present: next, future: rest, key: null };
}

/** End the current run of merged edits, so the next one gets its own undo step. */
export const seal = (history: History): History => (history.key === null ? history : { ...history, key: null });
