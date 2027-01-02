import { Icon } from "./Icon";
import Link from "next/link";

export function FeedShortcut({
  href,
  title,
  hint,
  onClick,
}: {
  href: string;
  title: string;
  hint: string;
  onClick?: () => void;
}) {
  return (
    <Link href={href} onClick={onClick} className="feed-shortcut group">
      <Icon name={href === "/nearby" ? "pin" : "calendar"} />
      <span className="min-w-0">
        <span className="block text-lg leading-tight font-semibold">
          {title}
        </span>
        <span className="text-muted mt-1 block text-sm">{hint}</span>
      </span>
      <Icon name="arrow" />
    </Link>
  );
}
