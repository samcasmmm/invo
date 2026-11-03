"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SaveState = "idle" | "pending" | "saving" | "saved" | "invalid" | "error";

/**
 * Debounced autosave. `save` returns false when the value can't be saved yet (invalid),
 * or throws on failure. `flush()` saves immediately and resolves to whether it succeeded.
 */
export function useAutosave<T>(save: (value: T) => Promise<boolean>, delay = 700) {
  const [state, setState] = useState<SaveState>("idle");
  const pending = useRef<{ value: T } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef<Promise<boolean>>(Promise.resolve(true));
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  const run = useCallback((): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const job = pending.current;
    if (!job) return inflight.current;
    pending.current = null;
    inflight.current = inflight.current.then(async () => {
      setState("saving");
      try {
        const ok = await saveRef.current(job.value);
        // A newer edit may have arrived while saving; don't claim "saved" over it.
        setState(pending.current ? "pending" : ok ? "saved" : "invalid");
        return ok;
      } catch {
        setState("error");
        return false;
      }
    });
    return inflight.current;
  }, []);

  const schedule = useCallback(
    (value: T) => {
      pending.current = { value };
      setState("pending");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(run, delay);
    },
    [delay, run],
  );

  // Save on unmount (navigating away) and warn before closing the tab with unsaved edits.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pending.current) {
        void run();
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      void run();
    };
  }, [run]);

  return { state, schedule, flush: run };
}
