/**
 * GET  /api/technicians → every active technician with location and assignment dates.
 * POST /api/technicians → add a technician.
 *   body: { name, role, locationId, baseSpot, assignedFrom, assignedUntil }
 *   201 → the new technician · 400 → a value is wrong · 409 → that name is already on the team
 */
import type { NextRequest } from "next/server";
import { badRequest, blockedUntilSignIn, serverError } from "@/lib/server/http";
import { createTechnician, listTechnicians, validateNewTechnician } from "@/lib/server/queries";

export async function GET() {
  const blocked = blockedUntilSignIn();
  if (blocked) return blocked;
  try {
    return Response.json(await listTechnicians());
  } catch (e) {
    return serverError("GET /technicians", e);
  }
}

export async function POST(request: NextRequest) {
  const blocked = blockedUntilSignIn();
  if (blocked) return blocked;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("body must be JSON");
  }
  const checked = validateNewTechnician(body);
  if (!checked.ok) return badRequest(checked.message);

  try {
    const result = await createTechnician(checked.value);
    if (!result.ok) return Response.json({ error: result.message }, { status: 409 });
    return Response.json(result.technician, { status: 201 });
  } catch (e) {
    return serverError("POST /technicians", e);
  }
}
