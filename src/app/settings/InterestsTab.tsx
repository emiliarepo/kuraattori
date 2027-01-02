"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { InterestsList, type Category } from "~/app/_components/InterestsList";
import { type InterestWeight } from "~/app/_components/InterestControl";
import { refreshHeaderData } from "~/app/_components/refresh-header-action";
import {
  EXHIBITION_FORMATS,
  type ExhibitionFormat,
  MAX_KEYWORDS,
  MAX_KEYWORD_LENGTH,
} from "~/domain/exhibition-formats";
import { useI18n } from "~/i18n/client";
import { api } from "~/trpc/react";

export function InterestsTab({
  categories,
  initialInterests,
  initialFormats,
  initialKeywords,
}: {
  initialFormats: ExhibitionFormat[];
  initialKeywords: string[];
  categories: readonly Category[];
  initialInterests: readonly { categoryId: number; weight: number }[];
}) {
  const { t } = useI18n();
  const [interests, setInterests] = useState<
    ReadonlyMap<number, InterestWeight>
  >(
    () =>
      new Map(
        initialInterests.map(({ categoryId, weight }) => [
          categoryId,
          weight as InterestWeight,
        ]),
      ),
  );
  const [announcement, setAnnouncement] = useState("");
  const router = useRouter();
  const updateInterests = api.profile.updateInterests.useMutation();

  async function syncHeader() {
    setAnnouncement(t.profile.saved);
    await refreshHeaderData();
    router.refresh();
  }

  function setInterest(categoryId: number, weight: InterestWeight | null) {
    const next = new Map(interests);
    if (weight === null) next.delete(categoryId);
    else next.set(categoryId, weight);
    setInterests(next);
    setAnnouncement("");
    updateInterests.mutate(
      {
        interests: [...next].map(([categoryId, weight]) => ({
          categoryId,
          weight,
        })),
      },
      { onSuccess: () => void syncHeader() },
    );
  }

  return (
    <div className="relative flex flex-col gap-3">
      <p
        aria-live="polite"
        className="text-kicker text-muted absolute -top-5 right-0"
      >
        {announcement}
      </p>
      <DiscoveryPreferences
        initialFormats={initialFormats}
        initialKeywords={initialKeywords}
      />
      <InterestsList
        categories={categories}
        interests={interests}
        onChange={setInterest}
      />
    </div>
  );
}

function DiscoveryPreferences({
  initialFormats,
  initialKeywords,
}: {
  initialFormats: ExhibitionFormat[];
  initialKeywords: string[];
}) {
  const { t } = useI18n();
  const copy = t.profile.formats;
  const [formats, setFormats] = useState(initialFormats);
  const [text, setText] = useState(initialKeywords.join(", "));
  const [invalid, setInvalid] = useState(false);
  const save = api.profile.updateDiscovery.useMutation();
  const router = useRouter();
  function resetFeedback() {
    setInvalid(false);
    save.reset();
  }
  return (
    <details
      className="border-rule-soft border-b pb-3"
      open={initialFormats.length + initialKeywords.length > 0 || undefined}
    >
      <summary className="min-h-11 cursor-pointer py-3 font-sans font-semibold">
        {copy.heading}
      </summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const keywords = text
            .split(/[,\n]/)
            .map((s) => s.trim())
            .filter(Boolean);
          if (
            keywords.length > MAX_KEYWORDS ||
            keywords.some(
              (key) =>
                key.length > MAX_KEYWORD_LENGTH || !/[\p{L}\p{N}]/u.test(key),
            )
          ) {
            setInvalid(true);
            return;
          }
          save.mutate(
            { formats, keywords },
            {
              onSuccess: (data) => {
                setText(data.keywords.join(", "));
                void refreshHeaderData().then(() => router.refresh());
              },
            },
          );
        }}
      >
        <fieldset
          disabled={save.isPending}
          className="flex min-w-0 flex-col gap-3 pb-3"
        >
          <legend className="sr-only">{copy.heading}</legend>
          <p className="text-muted text-sm">{copy.hint}</p>
          <div className="flex flex-wrap gap-2">
            {EXHIBITION_FORMATS.map((format) => {
              const active = formats.includes(format);
              return (
                <button
                  key={format}
                  type="button"
                  aria-pressed={active}
                  className={active ? "btn btn-primary" : "btn btn-secondary"}
                  onClick={() => {
                    resetFeedback();
                    setFormats(
                      active
                        ? formats.filter((x) => x !== format)
                        : [...formats, format],
                    );
                  }}
                >
                  {copy[format]}
                </button>
              );
            })}
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-kicker">{copy.keywords}</span>
            <textarea
              rows={2}
              className="border-rule-soft bg-bg text-fg w-full border p-3 font-sans"
              value={text}
              onChange={(event) => {
                resetFeedback();
                setText(event.target.value);
              }}
            />
          </label>
          <p className="text-muted text-sm">{copy.example}</p>
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn btn-primary" type="submit">
              {copy.save}
            </button>
            <span role="status" className="font-sans text-sm">
              {invalid
                ? copy.invalid
                : save.isError
                  ? copy.error
                  : save.isPending
                    ? t.ui.updating
                    : save.isSuccess
                      ? t.profile.saved
                      : ""}
            </span>
          </div>
        </fieldset>
      </form>
    </details>
  );
}
