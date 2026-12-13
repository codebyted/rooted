import {
  Bell, BookOpen, ChartColumn, FileText, Gauge, HandHeart, House, LayoutDashboard, NotebookPen, ScrollText,
  Settings, Shield, Sprout, User, Users, Crown, Flag, type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const PRIMARY_NAV: NavItem[] = [
  { href: "/home", label: "Home", icon: House },
  { href: "/bible", label: "Bible", icon: BookOpen },
  { href: "/habits", label: "Habits", icon: Sprout },
  { href: "/journal", label: "Journal", icon: NotebookPen },
  { href: "/prayer", label: "Prayer", icon: HandHeart },
  { href: "/community", label: "Community", icon: Users },
  { href: "/progress", label: "Progress", icon: ChartColumn },
];

/** Bottom navigation on phones: the four most-used areas plus "More". */
export const MOBILE_NAV: NavItem[] = [
  { href: "/home", label: "Home", icon: House },
  { href: "/bible", label: "Bible", icon: BookOpen },
  { href: "/habits", label: "Habits", icon: Sprout },
  { href: "/community", label: "Community", icon: Users },
];

export const MORE_NAV: NavItem[] = [
  { href: "/journal", label: "Journal", icon: NotebookPen },
  { href: "/prayer", label: "Prayer", icon: HandHeart },
  { href: "/progress", label: "Progress", icon: ChartColumn },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/profile", label: "Profile & settings", icon: User },
];

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: Gauge },
  { href: "/admin/users", label: "Members", icon: Users },
  { href: "/admin/groups", label: "Groups", icon: LayoutDashboard },
  { href: "/admin/leadership", label: "Leadership", icon: Crown },
  { href: "/admin/content", label: "Content", icon: FileText },
  { href: "/admin/moderation", label: "Moderation", icon: Flag },
  { href: "/admin/settings", label: "Settings", icon: Settings },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText },
];

export const ADMIN_ENTRY: NavItem = { href: "/admin", label: "Administration", icon: Shield };

export function isActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}
