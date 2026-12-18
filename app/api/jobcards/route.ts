/**
 * GET /api/jobcards?from=YYYY-MM-DD&to=YYYY-MM-DD[&undated=1]
 * Jobcards scheduled in that range (at most 92 days). With undated=1, also every
 * Pending jobcard that has no date yet — the schedule page shows those for review.
 */
import type { NextRequest } from "next/server";
import { badRequest, blockedUntilSignIn, daysBetween, isISODate, serverError } from "@/lib/server/http";
import { listJobs } from "@/lib/server/queries";

const MAX_RANGE_DAYS = 92;

export async function GET(request: NextRequest) {
  const blocked = blockedUntilSignIn();
  if (blocked) return blocked;

  const params = request.nextUrl.searchParams;
  const from = params.get("from");
  const to = params.get("to");
  if (!isISODate(from) || !isISODate(to)) return badRequest("from and to must be dates (YYYY-MM-DD)");
  if (from > to) return badRequest("from must be on or before to");
  if (daysBetween(from, to) > MAX_RANGE_DAYS) return badRequest(`a range can be at most ${MAX_RANGE_DAYS} days`);

  try {
    return Response.json(await listJobs(from, to, params.get("undated") === "1"));
  } catch (e) {
    return serverError("GET /jobcards", e);
  }
}
