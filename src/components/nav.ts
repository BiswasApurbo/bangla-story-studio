import type { IconName } from "./ui";

export interface NavItem {
  href: string;
  bn: string;
  en: string;
  icon: IconName;
  /** Second key of the "g then …" shortcut. */
  key: string;
}

export const NAV: NavItem[] = [
  { href: "/", bn: "আজ", en: "Today", icon: "today", key: "t" },
  { href: "/stories", bn: "গল্প", en: "Stories", icon: "stories", key: "s" },
  { href: "/library", bn: "চরিত্র ও উপকরণ", en: "Library", icon: "library", key: "l" },
  { href: "/thumbnails", bn: "থাম্বনেইল", en: "Thumbnails", icon: "thumbnails", key: "b" },
  { href: "/queue", bn: "আপলোড কিউ", en: "Queue", icon: "queue", key: "q" },
  { href: "/crosspost", bn: "ক্রস-পোস্ট", en: "Cross-post", icon: "crosspost", key: "x" },
  { href: "/analytics", bn: "হিসাব", en: "Analytics", icon: "analytics", key: "a" },
  { href: "/channels", bn: "চ্যানেল", en: "Channels", icon: "channels", key: "c" },
  { href: "/settings", bn: "সেটিংস", en: "Settings", icon: "settings", key: "e" },
];

export function isActive(href: string, path: string): boolean {
  return href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
}
