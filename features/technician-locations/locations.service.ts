/**
 * Data only the "Technician Locations" page needs (technicians themselves come from the shared provider).
 * Backend: GET {API_BASE_URL}/locations → [{ id, name }] (handler: app/api/locations/route.ts)
 */
import { api } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { Location } from "./locations.types";

/** Every active location, A–Z, for the location dropdown. */
export async function getLocations(): Promise<Location[]> {
  return api.get<Location[]>(endpoints.locations);
}
