"use client";

import type { Messages } from "~/i18n";
import { useI18n } from "~/i18n/client";

export type InterestWeight = -1 | 1 | 2;

const options = (
  t: Messages,
): readonly {
  weight: InterestWeight | null;
  label: string;
  icon: string;
}[] => [
  { weight: null, label: t.ui.interest.none, icon: "–" },
  { weight: 1, label: t.ui.interest.interested, icon: "●" },
  { weight: 2, label: t.ui.interest.strong, icon: "★" },
  { weight: -1, label: t.ui.interest.excluded, icon: "✕" },
];

export function InterestControl({
  categoryName,
  value,
  onChange,
}: {
  categoryName: string;
  value: InterestWeight | null;
  onChange: (weight: InterestWeight | null) => void;
}) {
  const { t } = useI18n();
  return (
    <div
      role="radiogroup"
      aria-label={categoryName}
      className="border-rule flex rounded-full border font-sans sm:shrink-0"
    >
      {options(t).map((option, index) => {
        const selected = option.weight === value;
        return (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.weight)}
            className={`border-rule min-h-11 flex-1 px-2.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors duration-150 first:rounded-l-full last:rounded-r-full ${
              index > 0 ? "border-l" : ""
            } ${
              !selected
                ? "hover:bg-surface"
                : option.weight === null
                  ? "bg-surface text-fg"
                  : "bg-fg text-bg"
            }`}
          >
            <span aria-hidden="true" className="sm:hidden">
              {option.icon}
            </span>
            <span className="hidden sm:inline">{option.label}</span>
            <span className="sr-only sm:hidden">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
