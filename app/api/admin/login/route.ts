// POST /api/admin/login { password }: signs in to the admin for 30 days
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, DAYS, samePassword, signSession } from "@/lib/session";

// Slows down anyone guessing: a few tries a minute from one address. Kept per
// server, so it's a brake, not a wall; a long password is the wall.
const tries = new Map<string, number[]>();
const LIMIT = 8;

export async function POST(req: NextRequest) {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return NextResponse.json({ message: "The admin is switched off: ADMIN_PASSWORD isn't set on this site." }, { status: 503 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const recent = (tries.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= LIMIT) return NextResponse.json({ message: "Too many tries. Wait a minute and try again." }, { status: 429 });
  tries.set(ip, [...recent, now]);

  const body = await req.json().catch(() => null);
  if (typeof body?.password !== "string" || !(await samePassword(body.password, password))) {
    return NextResponse.json({ message: "That's not the password." }, { status: 401 });
  }
  tries.delete(ip);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await signSession(password), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: DAYS * 86400 });
  return res;
}
