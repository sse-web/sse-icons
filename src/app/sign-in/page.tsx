"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  LogIn,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

function SignInInner() {
  const sp = useSearchParams();
  const error = sp.get("error");
  const next = sp.get("next") || "/icons";

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 py-10">
      <div className="ic-card w-full space-y-5 rounded-3xl p-7 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
          <Sparkles className="h-7 w-7" />
        </div>

        <div className="space-y-1.5">
          <h1 className="ic-text-primary text-2xl font-black">
            Sign in to SSE Icons
          </h1>
          <p className="ic-text-muted text-xs leading-relaxed">
            Anyone can browse and export icons on <code>/icons</code>. Sign in
            with <strong>SSE Accounts</strong> to unlock SSE Admin tools (
            <code>/new</code>, <code>/import</code>, and <code>/admin</code>).
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-left text-xs text-rose-400">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <a
          href={`/api/auth/sse/login?next=${encodeURIComponent(next)}`}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3.5 text-xs font-extrabold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500"
        >
          <LogIn className="h-4 w-4" />
          Continue with SSE Accounts
        </a>

        <div className="ic-inset ic-text-muted flex items-center justify-center gap-2 rounded-2xl px-3.5 py-2.5 text-[11px]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>OAuth 2.1 PKCE · Admin RBAC via SSE Accounts</span>
        </div>

        <Link
          href="/icons"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Public Icons
        </Link>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="ic-text-muted py-24 text-center text-sm">
          Loading sign-in...
        </div>
      }
    >
      <SignInInner />
    </Suspense>
  );
}
