/** A place technicians are assigned to (YWCA, Kikuyu, ...). */
export type Location = {
  id: string;
  name: string;
};

/** What the "Edit technician" form sends to PATCH /api/technicians/:id — only the fields that changed. The name is never sent. */
export type TechnicianChangesInput = Partial<Omit<NewTechnicianInput, "name">>;

/** What the "Add technician" form sends to POST /api/technicians. */
export type NewTechnicianInput = {
  name: string;
  role: string;
  locationId: string;
  baseSpot: string; // optional exact place, "" when none
  assignedFrom: string; // YYYY-MM-DD
  assignedUntil: string | null; // YYYY-MM-DD, null = no end date
};
