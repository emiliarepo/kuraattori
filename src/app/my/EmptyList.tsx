import Link from "next/link";

import { type MyStatus } from "~/domain/my-sort";
import { getI18n } from "~/i18n/server";

export async function EmptyList({
  status,
  message,
}: {
  status: MyStatus;
  message: string;
}) {
  const { t } = await getI18n();
  const copy = t.pages.my;
  return (
    <div className="bg-surface mb-4 p-6">
      <h2 className="text-headline text-3xl">{message}</h2>
      {status !== "hidden" && (
        <p className="text-muted mt-2 max-w-prose font-serif text-lg">
          {status === "visited" ? copy.visitHint : copy.saveHint}
        </p>
      )}
      <Link href="/exhibitions" className="btn btn-primary mt-4">
        {status === "visited" ? copy.findVisited : t.landing.browse}
      </Link>
    </div>
  );
}
