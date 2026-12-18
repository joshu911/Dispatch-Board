/** GET /api/location-assignments — where each active technician works this week. */
import { blockedUntilSignIn, serverError } from "@/lib/server/http";
import { weeklyAssignments } from "@/lib/server/queries";

export async function GET() {
  const blocked = blockedUntilSignIn();
  if (blocked) return blocked;
  try {
    return Response.json(await weeklyAssignments());
  } catch (e) {
    return serverError("GET /location-assignments", e);
  }
}
