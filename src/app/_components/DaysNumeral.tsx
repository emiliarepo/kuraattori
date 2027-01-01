import { getI18n } from "~/i18n/server";

export async function DaysNumeral({
  days,
  caption,
}: {
  days: number;
  caption: string;
}) {
  const { t } = await getI18n();
  return (
    <p className="bg-orange text-ink absolute top-2 left-2 max-w-[calc(100%-4rem)] px-2 py-1 text-xs font-bold tabular-nums">
      {days === 0 ? t.time.endsToday : `${days} ${caption}`}
    </p>
  );
}
