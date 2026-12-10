// @route-desc: Sign out of SSE Icons and pause automatic silent SSO until next manual login.
import { NextResponse } from "next/server";
import {
  SSE_SESSION_COOKIE,
  SSE_SSO_CHECKED_COOKIE,
  getCookieOptions,
} from "@/lib/sse-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } }
  );
  res.cookies.set(SSE_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  res.cookies.set(
    SSE_SSO_CHECKED_COOKIE,
    "logout",
    getCookieOptions(60 * 60 * 24)
  );
  return res;
}
