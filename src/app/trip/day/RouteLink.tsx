"use client";

import { useApplePlatform } from "~/app/_lib/use-apple-platform";
import { routeHref, type RoutePoint } from "~/app/_lib/maps";
import { useI18n } from "~/i18n/client";

export function RouteLink({
  points,
  label,
  ariaLabel,
  className = "btn btn-primary",
}: {
  points: RoutePoint[];
  label?: string;
  ariaLabel?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const apple = useApplePlatform();

  return (
    <a
      href={routeHref(points, apple)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      className={className}
    >
      {label ?? t.pages.day.showRoute}
    </a>
  );
}
