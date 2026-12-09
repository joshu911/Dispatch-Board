import { CalendarDays, FileSpreadsheet, MapPin, Users, type LucideIcon } from "lucide-react";

/** Every page URL, in one place. */
export const ROUTES = {
  schedule: "/dispatch/schedule",
  leave: "/dispatch/technicians-on-leave",
  locations: "/dispatch/technician-locations",
  export: "/dispatch/export",
} as const;

export type NavItem = { name: string; href: string; icon: LucideIcon };

/**
 * The sidebar menu. To add a page: create /features/<page>, add /app/dispatch/<page>/page.tsx,
 * and add ONE line here.
 */
export const NAV_ITEMS: NavItem[] = [
  { name: "Schedule", href: ROUTES.schedule, icon: CalendarDays },
  { name: "Technicians on Leave", href: ROUTES.leave, icon: Users },
  { name: "Technician Locations", href: ROUTES.locations, icon: MapPin },
  { name: "Export", href: ROUTES.export, icon: FileSpreadsheet },
];
