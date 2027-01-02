"use client";
import { useSyncExternalStore } from "react";
import { locateDevice } from "~/app/_lib/device-location";
import type { Coordinates } from "~/domain/day-plan";
// Share the same one-shot fix across the poster, rail and full list during
// client navigation. Never persist it or include it in a request.
type Fix = Coordinates | "pending" | "failed" | null;
let fix: Fix = null;
let expiry: number | undefined;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function update(next: Fix) {
  window.clearTimeout(expiry);
  fix = next;
  if (next && typeof next === "object")
    expiry = window.setTimeout(() => update(null), 15 * 60_000);
  listeners.forEach((listener) => listener());
}
export function toggleProximity() {
  if (fix === "pending") return;
  if (fix && fix !== "failed") {
    update(null);
    return;
  }
  update("pending");
  locateDevice(update, () => update("failed"));
}
export function useFix() {
  return useSyncExternalStore(
    subscribe,
    () => fix,
    () => null,
  );
}
