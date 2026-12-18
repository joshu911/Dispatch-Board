/**
 * Technicians — used by schedule, locations and export.
 *   GET {API_BASE_URL}/technicians → [{ id, name, role, locationId, location, baseSpot }]
 * Initials and avatar colour are worked out here, in the browser.
 */
import { api } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { NO_LOCATION, type AvatarColor, type Technician } from "./types";

type TechnicianRow = Omit<Technician, "initials" | "color">;

const AVATAR_COLORS: AvatarColor[] = ["blue", "violet", "amber", "rose", "green", "slate", "cyan"];

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

/** Same tech → same colour every time (based on their id, not their place in the list). */
const colorFor = (id: string) => {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
};

export async function getTechnicians(): Promise<Technician[]> {
  const rows = await api.get<TechnicianRow[]>(endpoints.technicians);
  return rows.map((row) => ({
    ...row,
    location: row.location || NO_LOCATION,
    initials: initialsOf(row.name),
    color: colorFor(row.id),
  }));
}
