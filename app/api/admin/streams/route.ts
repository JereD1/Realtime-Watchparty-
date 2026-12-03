// /api/admin/streams (signed in; see middleware.ts)
// GET every stream, hidden ones too.  PUT [streams] saves the whole list.
import { NextResponse, type NextRequest } from "next/server";
import { allStreams, saveStreams, storage } from "@/lib/streams";

export async function GET() {
  try {
    return NextResponse.json({ streams: await allStreams(), storage }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Could not load the streams:", error);
    return NextResponse.json({ message: "Could not load the streams" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  // Only from this site's own pages
  const origin = req.headers.get("origin");
  if (origin && origin.replace(/^https?:\/\//, "") !== req.headers.get("host")) return NextResponse.json({ message: "Not allowed" }, { status: 403 });
  try {
    const result = await saveStreams(await req.json().catch(() => null));
    if (!result.ok) return NextResponse.json({ message: result.message }, { status: 400 });
    return NextResponse.json({ streams: result.streams, storage });
  } catch (error) {
    console.error("Could not save the streams:", error);
    return NextResponse.json({ message: "Could not save the streams. Try again." }, { status: 500 });
  }
}
