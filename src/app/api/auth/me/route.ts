// @route-desc: Return active SSE Accounts session and admin status for SSE Icons.
import { NextResponse } from "next/server";
import {
  getAccountsBaseUrl,
  getAppBaseUrl,
  getSseSession,
  hasRecentSsoCheck,
  isAutoSsoEnabled,
  isSseOAuthConfigured,
} from "@/lib/sse-session";
import type { AuthStateResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const [session, checked] = await Promise.all([
    getSseSession(),
    hasRecentSsoCheck(),
  ]);

  const payload: AuthStateResponse = {
    loggedIn: Boolean(session),
    isAdmin: Boolean(session?.user?.isAdmin),
    autoSsoEligible: !session && isAutoSsoEnabled() && !checked,
    user: session?.user ?? null,
    sseOAuthConfigured: isSseOAuthConfigured(),
    accountsUrl: getAccountsBaseUrl(),
    appUrl: getAppBaseUrl(),
  };

  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
