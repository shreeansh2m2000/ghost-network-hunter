import { useMemo } from "react";
import { tally, ghostRate } from "../domain/scorecard";
import { deriveStatus } from "../domain/status";
import type { HuntEntry, Status } from "../domain/types";
import { useStore } from "./store";

export const tzOffset = () => -new Date().getTimezoneOffset();

export type EntryWithStatus = HuntEntry & { status: Status };

/** Hunt entries in order, each with its derived status. */
export function useEntries(): EntryWithStatus[] {
  const entries = useStore((s) => s.entries);
  const order = useStore((s) => s.order);
  return useMemo(
    () =>
      order
        .map((npi) => entries[npi])
        .filter((e): e is HuntEntry => !!e)
        .map((e) => ({ ...e, status: deriveStatus(e.attempts, { tzOffsetMinutes: tzOffset() }) })),
    [entries, order],
  );
}

export function useTally() {
  const list = useEntries();
  return useMemo(() => {
    const t = tally(list.map((e) => e.status));
    return { tally: t, rate: ghostRate(t), list };
  }, [list]);
}
