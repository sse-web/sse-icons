"use client";

import Link from "next/link";
import { Loader2, Lock, LogIn, ShieldAlert } from "lucide-react";
import { useIconsAuth } from "@/components/AuthProvider";

export function AdminGate({
  nextPath = "/admin",
  children,
}: {
  nextPath?: string;
  children: React.ReactNode;
}) {
  const { auth, loading } = useIconsAuth();

  if (loading) {
    return (
      <div className="ic-text-muted flex items-center justify-center gap-2 py-24 text-sm">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
        Verifying SSE Admin permissions...
      </div>
    );
  }

  if (!auth?.loggedIn) {
    return (
      <div className="mx-auto max-w-md py-12">
        <div className="ic-card space-y-4 rounded-3xl p-8 text-center">
          <Lock className="mx-auto h-10 w-10 text-indigo-400" />
          <h1 className="ic-text-primary text-lg font-black">
            SSE Admin Sign-In Required
          </h1>
          <p className="ic-text-muted text-xs leading-relaxed">
            This Icon Studio route is restricted to verified SSE Admins.
          </p>
          <Link
            href={`/sign-in?next=${encodeURIComponent(nextPath)}`}
            className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-xs font-extrabold text-white hover:bg-indigo-500"
          >
            <LogIn className="h-4 w-4" />
            Sign in with SSE Accounts
          </Link>
        </div>
      </div>
    );
  }

  if (!auth.isAdmin) {
    return (
      <div className="mx-auto max-w-md py-12">
        <div className="ic-card space-y-4 rounded-3xl border-rose-500/35 p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="ic-text-primary text-lg font-black">
            Admin Access Restricted
          </h1>
          <p className="ic-text-muted text-xs leading-relaxed">
            Signed in as <strong>{auth.user?.email}</strong> (role:{" "}
            <code>{auth.user?.sseRole || "member"}</code>). Only SSE Admins can
            create, import, optimize, version, or deprecate icons.
          </p>
          <Link
            href="/icons"
            className="ic-inset ic-text-primary inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-bold hover:border-indigo-500"
          >
            Return to Icons Library
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
