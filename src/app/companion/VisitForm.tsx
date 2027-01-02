"use client";
import { useActionState } from "react";
import { STARS } from "~/domain/visit-rating";
import { companionText as t, t as messages } from "~/i18n/fi";
import { recordVisit } from "./action";

export function VisitForm({
  id,
  start,
  today,
}: {
  id: number;
  start: string;
  today: string;
}) {
  const [message, action, pending] = useActionState(recordVisit, "");
  return (
    <details className="mt-2 font-sans text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold underline">
        {t.visit}
      </summary>
      <form action={action} className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="id" value={id} />
        <label className="grid gap-1">
          {t.visitedOn}
          <input
            className="border-rule-soft bg-bg min-h-11 border px-3"
            type="date"
            name="date"
            required
            min={start}
            max={today}
            defaultValue={today}
          />
        </label>
        <label className="grid gap-1">
          {t.rating}
          <select
            className="border-rule-soft bg-bg min-h-11 border px-3"
            name="rating"
          >
            <option value="">{t.unchanged}</option>
            {STARS.map((value) => (
              <option key={value} value={value}>
                {messages.ui.rating.stars(value)}
              </option>
            ))}
          </select>
        </label>
        <button className="btn btn-primary" disabled={pending}>
          {t.visit}
        </button>
      </form>
      <p role="status" className="mt-2">
        {message === "error" ? t.error : message && `${t.saved} · ${message}`}
      </p>
    </details>
  );
}
