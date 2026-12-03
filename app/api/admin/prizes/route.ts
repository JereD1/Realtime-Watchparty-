// /api/admin/prizes (signed in; see middleware.ts)
// GET ?tournament_id=…  that tournament's prizes.  PUT { tournament_id, currency, rows } saves them.
import { NextResponse, type NextRequest } from "next/server";
import { loadPrizes, savePrizes } from "@/lib/prizes";

export async function GET(req: NextRequest) {
  try {
    const tid = req.nextUrl.searchParams.get("tournament_id") ?? "";
    return NextResponse.json({ prizes: await loadPrizes(tid) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Could not load the prizes:", error);
    return NextResponse.json({ message: "Could not load the prizes" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  // Only from this site's own pages
  const origin = req.headers.get("origin");
  if (origin && origin.replace(/^https?:\/\//, "") !== req.headers.get("host")) return NextResponse.json({ message: "Not allowed" }, { status: 403 });
  try {
    const body = (await req.json().catch(() => null)) as { tournament_id?: unknown } | null;
    const result = await savePrizes(String(body?.tournament_id ?? ""), body);
    if (!result.ok) return NextResponse.json({ message: result.message }, { status: 400 });
    return NextResponse.json({ prizes: result.prizes });
  } catch (error) {
    console.error("Could not save the prizes:", error);
    return NextResponse.json({ message: "Could not save the prizes. Try again." }, { status: 500 });
  }
}
