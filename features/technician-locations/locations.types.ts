export type LocationAssignment = {
  technician: string;
  role: string;
  location: string;
};

export type WeeklyAssignments = {
  weekStart: string; // YYYY-MM-DD
  weekEnd: string; // YYYY-MM-DD
  assignments: LocationAssignment[];
};
