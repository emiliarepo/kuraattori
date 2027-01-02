import { ExhibitionCard } from "./ExhibitionCard";
import { EmptyState } from "~/app/_components/EmptyState";
import { ExhibitionRow } from "~/app/_components/ExhibitionRow";
import { type ExhibitionRowView } from "~/app/_lib/row";

export function ExhibitionList({
  items,
  emptyMessage,
  className,
  signedIn = false,
  ratable = false,
}: {
  items: readonly ExhibitionRowView[];
  emptyMessage: string;
  className?: string;
  signedIn?: boolean;
  ratable?: boolean;
}) {
  if (items.length === 0) return <EmptyState message={emptyMessage} />;

  if (!ratable && items.every((item) => !item.visits.length))
    return (
      <ul className={["ticket-grid", className].filter(Boolean).join(" ")}>
        {items.map((item) => (
          <li key={item.href}>
            <ExhibitionCard item={item} signedIn={signedIn} />
          </li>
        ))}
      </ul>
    );
  return (
    <ul className={className}>
      {items.map((item) => (
        <ExhibitionRow
          key={item.href}
          {...item}
          signedIn={signedIn}
          ratable={ratable}
        />
      ))}
    </ul>
  );
}
