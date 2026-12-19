/**
 * PATCH  /api/technicians/:id  body: any of { role, locationId, baseSpot, assignedFrom, assignedUntil }
 *        200 → the updated technician · 400 → a value is wrong (or a name change was tried) · 404 → removed
 * DELETE /api/technicians/:id  → deletes the technician PERMANENTLY (unfinished jobs go to Needs review,
 *        past jobcards show "Unassigned", leave records are deleted)
 *        200 → { jobsMovedToReview: 2 } · 404 → already deleted
 */
import type { NextRequest } from "next/server";
import { badRequest, blockedUntilSignIn, isUuid, serverError } from "@/lib/server/http";
import { deleteTechnician, updateTechnician, validateTechnicianChanges } from "@/lib/server/queries";

type Params = { params: Promise<{ id: string }> };
const notFound = () => Response.json({ error: "That technician has been deleted." }, { status: 404 });

export async function PATCH(request: NextRequest, { params }: Params) {
  const blocked = blockedUntilSignIn();
  if (blocked) return blocked;
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("body must be JSON");
  }
  const checked = validateTechnicianChanges(body);
  if (!checked.ok) return badRequest(checked.message);

  try {
    const result = await updateTechnician(id, checked.value);
    if (result.ok) return Response.json(result.technician);
    return Response.json({ error: result.message }, { status: result.status });
  } catch (e) {
    return serverError("PATCH /technicians/:id", e);
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const blocked = blockedUntilSignIn();
  if (blocked) return blocked;
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  try {
    const result = await deleteTechnician(id);
    if (!result.ok) return notFound();
    return Response.json({ jobsMovedToReview: result.jobsMovedToReview });
  } catch (e) {
    return serverError("DELETE /technicians/:id", e);
  }
}
