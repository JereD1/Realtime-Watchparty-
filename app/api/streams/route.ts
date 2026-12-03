// GET /api/streams: the streams on the site, for open pages to pick up changes
import { NextResponse } from "next/server";
import { liveStreams } from "@/lib/streams";

export async function GET() {
  try {
    return NextResponse.json(await liveStreams(), {
      headers: { "Cache-Control": "public, max-age=0, must-revalidate", "Vercel-CDN-Cache-Control": "max-age=15, stale-while-revalidate=30" },
    });
  } catch (error) {
    console.error("Could not load the streams:", error);
    return NextResponse.json({ message: "Could not load the streams" }, { status: 500 });
  }
}
