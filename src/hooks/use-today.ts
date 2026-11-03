"use client";

import { useSyncExternalStore } from "react";
import { todayISO } from "@/lib/core/dates";

const noop = () => () => {};

/** Today's local calendar date. "" during server render, so it never causes a hydration mismatch. */
export function useToday(): string {
  return useSyncExternalStore(noop, todayISO, () => "");
}
