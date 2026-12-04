// GET /api/updates: a short version string for the matches and tournaments.
// Open pages ask every 20 seconds and refresh their data when it changes, so
// nobody has to reload the site to see a new score.
//
// It reads Realtime fresh, and when that differs from the site's 30-second
// copy it renews the copy, so the refresh that follows shows the new data.
// The answer is kept at Vercel's edge for 10 seconds, so however many people
// are watching, Realtime is asked at most about once every 10 seconds.
import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { REALTIME_TAG, realtimeVersion } from "@/lib/realtime";

export const dynamic = "force-dynamic";

export async function GET() {
  const fresh = await realtimeVersion(true);
  // Realtime unreachable: say nothing changed
  if (fresh && fresh !== (await realtimeVersion(false))) revalidateTag(REALTIME_TAG);
  return NextResponse.json(
    { v: fresh },
    { headers: { "Cache-Control": "public, max-age=0, must-revalidate", "Vercel-CDN-Cache-Control": "max-age=10, stale-while-revalidate=10" } },
  );
}
