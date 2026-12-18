/** GET /api/schedule/leave-count?date=YYYY-MM-DD → { "count": 2 } technicians on approved leave that day. */
import type { NextRequest } from "next/server";
import { badRequest, blockedUntilSignIn, isISODate, serverError } from "@/lib/server/http";
import { countTechniciansOnLeave } from "@/lib/server/queries";

export async function GET(request: NextRequest) {
  const blocked = blockedUntilSignIn();
  if (blocked) return blocked;
  const date = request.nextUrl.searchParams.get("date");
  if (!isISODate(date)) return badRequest("date must be YYYY-MM-DD");
  try {
    return Response.json({ count: await countTechniciansOnLeave(date) });
  } catch (e) {
    return serverError("GET /schedule/leave-count", e);
  }
}
