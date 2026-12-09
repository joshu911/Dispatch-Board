/**
 * Technicians — used by schedule, locations and export.
 *
 * To connect the backend: set NEXT_PUBLIC_USE_MOCK_DATA=false and make sure
 * GET {API_BASE_URL}/technicians answers. If the field names differ, change
 * `technicianFromApi` below — it is the ONLY place that knows backend field names.
 */
import { api } from "@/lib/api/client";
import { USE_MOCK_DATA } from "@/lib/api/config";
import { endpoints } from "@/lib/api/endpoints";
import { MOCK_TECHNICIANS } from "./mock-data";
import type { AvatarColor, Technician } from "./types";

const AVATAR_COLORS: AvatarColor[] = ["blue", "violet", "amber", "rose", "green", "slate", "cyan"];

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function technicianFromApi(row: any, index: number): Technician {
  const name: string = row.name;
  return {
    name,
    role: row.role ?? "",
    location: row.location ?? "",
    initials: row.initials ?? initialsOf(name),
    color: row.color ?? AVATAR_COLORS[index % AVATAR_COLORS.length],
  };
}

export async function getTechnicians(): Promise<Technician[]> {
  if (USE_MOCK_DATA) return MOCK_TECHNICIANS;
  const rows = await api.get<unknown[]>(endpoints.technicians);
  return rows.map(technicianFromApi);
}
