export const NAV_ITEMS = [
  { key: "home", icon: "home", href: "/" },
  { key: "browse", icon: "search", href: "/exhibitions" },
  { key: "trip", icon: "pin", href: "/trip" },
  { key: "mine", icon: "bookmark", href: "/my" },
  { key: "profile", icon: "settings", href: "/settings" },
] as const;

export function isNavItemActive(href: string, pathname: string): boolean {
  if (href === "/")
    return (
      pathname === "/" || pathname === "/feed" || pathname.startsWith("/feed/")
    );
  return pathname.startsWith(href);
}
