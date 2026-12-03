// The admin (the streams) needs the password; everything else is public.
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, validSession } from "@/lib/session";

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (path === "/admin/login" || path === "/api/admin/login") return NextResponse.next();
  if (await validSession(req.cookies.get(COOKIE)?.value, process.env.ADMIN_PASSWORD)) return NextResponse.next();
  if (path.startsWith("/api/")) return NextResponse.json({ message: "Sign in to the admin first." }, { status: 401 });
  const login = new URL("/admin/login", req.url);
  return NextResponse.redirect(login);
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
