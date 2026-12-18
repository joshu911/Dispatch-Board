/**
 * PATCH /api/jobcards/:id   body: { "version": 3, "changes": { "technicianId": "...", "date": "2026-12-19", ... } }
 *
 *   200 → the saved jobcard (with the database's double-booking / leave check applied)
 *   409 → someone else saved this jobcard first; body.job is the latest copy
 *   400 → a value is not allowed (body.error says which, in plain words)
 *   404 → no such jobcard
 */
import type { NextRequest } from "next/server";
import type { JobChanges } from "@/lib/dispatch/types";
import { badRequest, blockedUntilSignIn, isUuid, serverError } from "@/lib/server/http";
import { updateJob, validateChanges } from "@/lib/server/queries";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const blocked = blockedUntilSignIn();
  if (blocked) return blocked;

  const { id } = await params;
  if (!isUuid(id)) return Response.json({ error: "Jobcard not found." }, { status: 404 });

  let body: { version?: unknown; changes?: unknown };
  try {
    body = await request.json();
  } catch {
    return badRequest("body must be JSON");
  }
  if (!Number.isInteger(body.version)) return badRequest("version is required");
  const problem = validateChanges(body.changes);
  if (problem) return badRequest(problem);

  try {
    const result = await updateJob(id, body.version as number, body.changes as JobChanges);
    if (result.ok) return Response.json(result.job);
    if (result.reason === "stale")
      return Response.json({ error: "Someone else changed this jobcard.", job: result.job }, { status: 409 });
    if (result.reason === "invalid") return badRequest(result.message);
    return Response.json({ error: "Jobcard not found." }, { status: 404 });
  } catch (e) {
    return serverError("PATCH /jobcards/:id", e);
  }
}
