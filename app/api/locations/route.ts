/** GET /api/locations → every active location, A–Z: [{ id, name }] (fills the location dropdown). */
import { blockedUntilSignIn, serverError } from "@/lib/server/http";
import { listLocations } from "@/lib/server/queries";

export async function GET() {
  const blocked = blockedUntilSignIn();
  if (blocked) return blocked;
  try {
    return Response.json(await listLocations());
  } catch (e) {
    return serverError("GET /locations", e);
  }
}
