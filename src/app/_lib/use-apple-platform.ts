import { useSyncExternalStore } from "react";
import { isApplePlatform } from "./maps";

const subscribe = () => () => undefined;
function readPlatform() {
  return isApplePlatform(
    navigator.userAgent,
    navigator.platform,
    navigator.maxTouchPoints,
  );
}

export function useApplePlatform() {
  return useSyncExternalStore(subscribe, readPlatform, () => false);
}
