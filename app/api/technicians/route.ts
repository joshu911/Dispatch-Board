/** GET /api/technicians — every active technician with their location name. */
import { blockedUntilSignIn, serverError } from "@/lib/server/http";
import { listTechnicians } from "@/lib/server/queries";

export async function GET() {
  const blocked = blockedUntilSignIn();
  if (blocked) return blocked;
  try {
    return Response.json(await listTechnicians());
  } catch (e) {
    return serverError("GET /technicians", e);
  }
}
