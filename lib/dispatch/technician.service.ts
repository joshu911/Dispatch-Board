/**
 * Technicians — used by schedule, locations and export.
 *   GET    {API_BASE_URL}/technicians      → [{ id, name, role, locationId, location, baseSpot, assignedFrom, assignedUntil }]
 *   POST   {API_BASE_URL}/technicians      → add one (400 = a value is wrong, 409 = name already on the team)
 *   PATCH  {API_BASE_URL}/technicians/:id  → change role / location / spot / dates (never the name)
 *   DELETE {API_BASE_URL}/technicians/:id  → delete permanently → { jobsMovedToReview }
 * Initials and avatar colour are worked out here, in the browser.
 * Every open screen picks up changes through the live connection.
 */
import type { NewTechnicianInput, TechnicianChangesInput } from "@/features/technician-locations/locations.types";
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

const withLooks = (row: TechnicianRow): Technician => ({
  ...row,
  location: row.location || NO_LOCATION,
  initials: initialsOf(row.name),
  color: colorFor(row.id),
});

export async function getTechnicians(): Promise<Technician[]> {
  const rows = await api.get<TechnicianRow[]>(endpoints.technicians);
  return rows.map(withLooks);
}

/**
 * Adds a technician. Every open screen gets the new tech through the live connection;
 * the returned technician is only used for the confirmation message.
 */
export async function createTechnician(input: NewTechnicianInput): Promise<Technician> {
  return withLooks(await api.post<TechnicianRow>(endpoints.technicians, input));
}

/** Saves changes to one technician (only the fields that changed). */
export async function updateTechnician(id: string, changes: TechnicianChangesInput): Promise<Technician> {
  return withLooks(await api.patch<TechnicianRow>(endpoints.technician(id), changes));
}

/**
 * Deletes a technician PERMANENTLY. Their unfinished jobs move to "Needs review"; returns how many
 * of those are from today onwards. Past jobcards show "Unassigned"; their leave records are deleted.
 */
export async function deleteTechnician(id: string): Promise<{ jobsMovedToReview: number }> {
  return api.delete<{ jobsMovedToReview: number }>(endpoints.technician(id));
}
