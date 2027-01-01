"use client";

import { useApplePlatform } from "~/app/_lib/use-apple-platform";
import { mapHref } from "~/app/_lib/maps";
import { useI18n } from "~/i18n/client";

export function MuseumAddress({
  name,
  address,
}: {
  name: string;
  address: string;
}) {
  const { t } = useI18n();
  const apple = useApplePlatform();

  return (
    <div className="font-sans text-sm">
      <p>{address}</p>
      <a
        href={mapHref(name, address, apple)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${t.pages.museums.showOnMap}: ${name}`}
        className="hover:text-signal inline-flex min-h-11 items-center underline underline-offset-4"
      >
        {t.pages.museums.showOnMap}
      </a>
    </div>
  );
}
