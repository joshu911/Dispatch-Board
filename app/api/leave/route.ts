/** GET /api/leave — leave records that are current, upcoming, or ended in the last 60 days. */
import { blockedUntilSignIn, serverError } from "@/lib/server/http";
import { listLeave } from "@/lib/server/queries";

export async function GET() {
  const blocked = blockedUntilSignIn();
  if (blocked) return blocked;
  try {
    return Response.json(await listLeave());
  } catch (e) {
    return serverError("GET /leave", e);
  }
}
