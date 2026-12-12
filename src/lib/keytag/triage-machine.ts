/**
 * A9 / A10: the 快速筛一遍 deck as a pure reducer.
 * - The queue is SNAPSHOTTED at open; live data changes never shift the index
 *   (the old version skipped a card when a decision re-filtered `items`).
 * - While a card is leaving, every input is ignored (locked), so double taps or
 *   key repeat cannot decide twice.
 * - Undo is only allowed when not animating; it pops exactly one decision and
 *   returns the index to that card. The component clears its leave timer (kept
 *   in a ref) before dispatching undo.
 */
export type TriageDecision = "rejected" | "skip" | "prioritized";

export type TriageState = {
  queue: readonly string[];
  index: number;
  leaving: TriageDecision | null;
  history: { id: string; decision: TriageDecision }[];
};

export type TriageEvent =
  | { type: "decide"; decision: TriageDecision }
  | { type: "leaveDone" }
  | { type: "undo" };

export function openTriage(ids: readonly string[]): TriageState {
  return { queue: [...ids], index: 0, leaving: null, history: [] };
}

export function currentTriageId(state: TriageState): string | undefined {
  return state.queue[state.index];
}

export function triageReducer(state: TriageState, event: TriageEvent): TriageState {
  switch (event.type) {
    case "decide": {
      const id = currentTriageId(state);
      if (!id || state.leaving) return state;
      return { ...state, leaving: event.decision, history: [...state.history, { id, decision: event.decision }] };
    }
    case "leaveDone":
      if (!state.leaving) return state;
      return { ...state, leaving: null, index: state.index + 1 };
    case "undo": {
      if (state.leaving || state.history.length === 0) return state;
      return { ...state, index: state.index - 1, history: state.history.slice(0, -1) };
    }
  }
}

/** A9: CSS custom property is a unitless number; units are applied in CSS:
 *  transform: translateX(calc(var(--dx, 0) * 1px)) rotate(calc(var(--dx, 0) / 24 * 1deg)); */
export function dragStyleValue(dx: number): string {
  return String(Math.round(dx));
}
