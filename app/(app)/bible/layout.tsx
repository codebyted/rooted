import { SubNav } from "@/components/shared/sub-nav";

const ITEMS = [
  { href: "/bible", label: "Today", exact: true },
  { href: "/bible/studies", label: "Studies" },
  { href: "/bible/plans", label: "Reading plans" },
  { href: "/bible/read", label: "Read" },
  { href: "/bible/search", label: "Search" },
  { href: "/bible/saved", label: "Saved" },
];

export default function BibleLayout({ children }: LayoutProps<"/bible">) {
  return (
    <>
      <SubNav items={ITEMS} label="Bible sections" />
      {children}
    </>
  );
}
