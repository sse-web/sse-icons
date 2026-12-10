import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { SseUserSummary } from "./types";

export const SSE_SESSION_COOKIE = "sse_icons_session";
export const SSE_OAUTH_STATE_COOKIE = "sse_icons_oauth_state";
export const SSE_SSO_CHECKED_COOKIE = "sse_icons_sso_checked";

export interface StoredSseSession {
  user: SseUserSummary;
  accessToken: string;
  refreshToken?: string | null;
  expiresAt: number;
}

function normalizeUrl(raw?: string | null): string {
  const cleaned = (raw || "").trim().replace(/\/+$/, "");
  if (!cleaned) return "";
  return /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
}

export function sanitizeNextPath(
  raw: string | null | undefined,
  fallback = "/icons"
): string {
  if (!raw) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  if (raw.includes("\\") || /[\u0000-\u001f]/.test(raw)) return fallback;
  return raw;
}

export function getAppBaseUrl(): string {
  return (
    normalizeUrl(process.env.NEXT_PUBLIC_APP_URL) ||
    normalizeUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    normalizeUrl(process.env.VERCEL_URL) ||
    "http://localhost:3000"
  );
}

export function getAccountsBaseUrl(): string {
  return (
    normalizeUrl(process.env.SSE_ISSUER_URL) ||
    normalizeUrl(process.env.SSE_ACCOUNTS_URL) ||
    normalizeUrl(process.env.NEXT_PUBLIC_SSE_ACCOUNTS_URL) ||
    "https://sse-account.vercel.app"
  );
}

export function getSseClientId(): string {
  return (
    process.env.SSE_CLIENT_ID ||
    process.env.SSE_OAUTH_CLIENT_ID ||
    ""
  ).trim();
}

export function getSseClientSecret(): string {
  return (
    process.env.SSE_CLIENT_SECRET ||
    process.env.SSE_OAUTH_CLIENT_SECRET ||
    ""
  ).trim();
}

export function isSseOAuthConfigured(): boolean {
  return Boolean(getSseClientId());
}

export function isAutoSsoEnabled(): boolean {
  if (!isSseOAuthConfigured()) return false;
  return (
    (process.env.NEXT_PUBLIC_AUTO_SSO || "true").trim().toLowerCase() !== "false"
  );
}

function getEncryptionKey(): Buffer {
  const raw =
    (process.env.SESSION_SECRET || "").trim() ||
    getSseClientSecret() ||
    "sse-icons-dev-fallback-secret-change-in-production";
  return crypto.createHash("sha256").update(raw, "utf8").digest();
}

export function encryptCookie(data: unknown): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(data), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function decryptCookie<T>(raw: string): T | null {
  try {
    const buf = Buffer.from(raw, "base64url");
    if (buf.length < 29) return null;
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const data = buf.subarray(28);
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getEncryptionKey(),
      iv
    );
    decipher.setAuthTag(tag);
    const out = Buffer.concat([decipher.update(data), decipher.final()]);
    return JSON.parse(out.toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto
    .createHash("sha256")
    .update(verifier, "utf8")
    .digest("base64url");
  return { verifier, challenge };
}

export function getCookieOptions(maxAgeSeconds: number) {
  const isHttps =
    getAppBaseUrl().startsWith("https://") ||
    process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

/**
 * Checks whether an SSE Accounts user holds admin privileges via:
 *  - `sse_role` / `sse_roles` containing "admin", "owner", "head", or "superadmin"
 *  - `sse_permissions` containing "*", "admin", or "icons:admin"
 *  - Optional `SSE_ADMIN_EMAILS` / `SSE_ADMIN_SUBS` environment allowlists
 */
export function resolveIsSseAdmin(params: {
  sub: string;
  email: string;
  sseRole: string;
  sseRoles: string[];
  ssePermissions: string[];
}): boolean {
  const adminRoleSlugs = new Set([
    "admin",
    "owner",
    "head",
    "superadmin",
    "founder",
  ]);

  const roleList = [
    params.sseRole,
    ...params.sseRoles,
  ]
    .map((r) => String(r || "").trim().toLowerCase())
    .filter(Boolean);

  if (roleList.some((r) => adminRoleSlugs.has(r))) {
    return true;
  }

  const perms = params.ssePermissions
    .map((p) => String(p || "").trim().toLowerCase())
    .filter(Boolean);
  if (
    perms.includes("*") ||
    perms.includes("admin") ||
    perms.includes("admin:all") ||
    perms.includes("icons:admin")
  ) {
    return true;
  }

  const envEmails = (process.env.SSE_ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (params.email && envEmails.includes(params.email.trim().toLowerCase())) {
    return true;
  }

  const envSubs = (process.env.SSE_ADMIN_SUBS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (params.sub && envSubs.includes(params.sub.trim())) {
    return true;
  }

  return false;
}

export async function getSseSession(): Promise<StoredSseSession | null> {
  const jar = await cookies();
  const raw = jar.get(SSE_SESSION_COOKIE)?.value;
  if (!raw) return null;
  const parsed = decryptCookie<StoredSseSession>(raw);
  if (!parsed?.user?.sub) return null;
  if (parsed.expiresAt && Date.now() >= parsed.expiresAt) return null;

  // Re-evaluate env allowlist dynamically in case SSE_ADMIN_EMAILS was updated
  const isAdmin =
    Boolean(parsed.user.isAdmin) ||
    resolveIsSseAdmin({
      sub: parsed.user.sub,
      email: parsed.user.email,
      sseRole: parsed.user.sseRole,
      sseRoles: parsed.user.sseRoles || [],
      ssePermissions: parsed.user.ssePermissions || [],
    });

  return {
    ...parsed,
    user: {
      ...parsed.user,
      isAdmin,
    },
  };
}

export async function hasRecentSsoCheck(): Promise<boolean> {
  const jar = await cookies();
  return Boolean(jar.get(SSE_SSO_CHECKED_COOKIE)?.value);
}

export async function requireSseAdmin(): Promise<
  | { ok: true; user: SseUserSummary }
  | { ok: false; response: NextResponse }
> {
  const session = await getSseSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sign in with SSE Accounts to access the Admin Panel." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }
  if (!session.user.isAdmin) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Access denied. Only SSE Admins are permitted to manage icons.",
        },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }
  return { ok: true, user: session.user };
}
