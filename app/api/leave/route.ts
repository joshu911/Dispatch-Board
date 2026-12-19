/**
 * GET  /api/leave                  → leave records for the leave page (current, upcoming, last 60 days)
 * GET  /api/leave?from=…&to=…      → APPROVED leave overlapping those dates (the schedule grid's red rows)
 * POST /api/leave                  → record approved leave
 *   body: { technicianId, type, start, end, notes }
 *   201 → { record, jobsMovedToReview } · 400 → a value is wrong · 409 → overlaps leave they already have
 */
import type { NextRequest } from "next/server";
import { badRequest, blockedUntilSignIn, daysBetween, isISODate, serverError } from "@/lib/server/http";
import { createLeave, listLeave, validateNewLeave } from "@/lib/server/queries";

export async function GET(request: NextRequest) {
  const blocked = blockedUntilSignIn();
  if (blocked) return blocked;

  const params = request.nextUrl.searchParams;
  const from = params.get("from");
  const to = params.get("to");
  let range: { from: string; to: string } | undefined;
  if (from || to) {
    if (!isISODate(from) || !isISODate(to)) return badRequest("from and to must be dates (YYYY-MM-DD)");
    if (from > to || daysBetween(from, to) > 92) return badRequest("choose a range of up to 92 days");
    range = { from, to };
  }
  try {
    return Response.json(await listLeave(range));
  } catch (e) {
    return serverError("GET /leave", e);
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
  const checked = validateNewLeave(body);
  if (!checked.ok) return badRequest(checked.message);

  try {
    const result = await createLeave(checked.value);
    if (!result.ok) return Response.json({ error: result.message }, { status: result.status });
    return Response.json({ record: result.record, jobsMovedToReview: result.jobsMovedToReview }, { status: 201 });
  } catch (e) {
    return serverError("POST /leave", e);
  }
}
