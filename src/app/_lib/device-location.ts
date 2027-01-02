import type { Coordinates } from "~/domain/day-plan";
import { roundCoordinates } from "~/domain/nearby";

export function locateDevice(
  success: (point: Coordinates) => void,
  failure: (reason: "denied" | "timeout" | "unavailable") => void,
) {
  if (!navigator.geolocation) {
    failure("unavailable");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => success(roundCoordinates(coords)),
    (error) =>
      failure(
        error.code === error.PERMISSION_DENIED
          ? "denied"
          : error.code === error.TIMEOUT
            ? "timeout"
            : "unavailable",
      ),
    { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
  );
}
