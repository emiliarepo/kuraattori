export const EXHIBITION_FORMATS = [
  "installation",
  "media",
  "retrospective",
  "major",
] as const;
export type ExhibitionFormat = (typeof EXHIBITION_FORMATS)[number];

// Look for specific forms in the Finnish source copy, independent of UI locale.
// A mention of music, a video guide or the size of the venue alone says too little.
export const formatPatterns: Record<ExhibitionFormat, RegExp> = {
  installation: /installaatio|immersiivi|moniaisti/iu,
  media:
    /äänitaide|äänitaite|ääniteo[skt]|ääni-installaatio|videotaide|videotaite|videoteo[skt]|videoinstallaatio|video-ooppera|mediataide|mediataite|liikkuvan? kuva/iu,
  retrospective: /retrospektiivi|takautuva näyttely/iu,
  major: /suurnäyttely|päänäyttely|koko museon valta|museon historian laajin/iu,
};

export function preferredFormat(
  show: { titleFi: string; descriptionFi: string | null },
  preferences: readonly ExhibitionFormat[],
) {
  if (!preferences.length) return undefined;
  const text = show.titleFi + " " + (show.descriptionFi ?? "");
  return EXHIBITION_FORMATS.find(
    (format) =>
      preferences.includes(format) && formatPatterns[format].test(text),
  );
}

export const MAX_KEYWORDS = 12;
export const MAX_KEYWORD_LENGTH = 60;

export function words(text: string) {
  return text
    .normalize("NFC")
    .toLocaleLowerCase("fi")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function uniqueKeywords(values: readonly string[]) {
  const unique = new Map<string, string>();
  for (const value of values) {
    const key = words(value);
    if (key && !unique.has(key)) unique.set(key, value.trim());
  }
  return [...unique.values()];
}

/** Literal words or phrases. Never interpret a user's search as a regex. */
export function keywordMatcher(values: readonly string[]) {
  const terms = uniqueKeywords(values).map((keyword) => ({
    keyword,
    needle: " " + words(keyword) + " ",
  }));
  return (show: { titleFi: string; descriptionFi: string | null }) => {
    if (!terms.length) return undefined;
    for (const field of ["titleFi", "descriptionFi"] as const) {
      const text = " " + words(show[field] ?? "") + " ";
      const match = terms.find(({ needle }) => text.includes(needle));
      if (match)
        return { keyword: match.keyword, inTitle: field === "titleFi" };
    }
    return undefined;
  };
}
