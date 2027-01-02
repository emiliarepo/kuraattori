import { Ticket } from "./Ticket";
import type { ExhibitionRowView } from "~/app/_lib/row";

export function ExhibitionCard({
  item,
  signedIn = false,
  showCategories = false,
  reserveReason = Boolean(item.whyLabel),
}: {
  item: ExhibitionRowView;
  signedIn?: boolean;
  showCategories?: boolean;
  reserveReason?: boolean;
}) {
  return (
    <Ticket
      urgent={item.timeBar.urgent}
      categories={showCategories ? item.categories : undefined}
      item={item}
      signedIn={signedIn}
      reserveReason={reserveReason}
    />
  );
}
