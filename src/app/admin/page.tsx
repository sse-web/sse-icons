"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Ban,
  Download,
  History,
  Loader2,
  Lock,
  LogIn,
  Plus,
  Search,
  Settings2,
  Shield,
  ShieldAlert,
} from "lucide-react";
import { AdminIconForm } from "@/components/AdminIconForm";
import { AdminVersionManager } from "@/components/AdminVersionManager";
import { useIconsAuth } from "@/components/AuthProvider";
import { SvgPreview } from "@/components/SvgPreview";
import { formatBytes } from "@/lib/constants";
import type { IconListItem } from "@/lib/types";

export default function AdminPage() {
  const { auth, loading: authLoading } = useIconsAuth();

  const [tab, setTab] = useState<"list" | "create">("list");
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [icons, setIcons] = useState<IconListItem[]>([]);
  const [loadingIcons, setLoadingIcons] = useState(false);
  const [search, setSearch] = useState("");
  const [stats, setStats] = useState({ total: 0, deprecated: 0 });

  const fetchAdminIcons = useCallback(async () => {
    setLoadingIcons(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("q", search.trim());
      const res = await fetch(`/api/admin/icons?${qs.toString()}`, {
        cache: "no-store",
        credentials: "include",
      });
      if (res.ok) {
        const j = await res.json();
        setIcons(j.icons || []);
        setStats({
          total: Number(j.totalCount || 0),
          deprecated: Number(j.deprecatedCount || 0),
        });
      }
    } finally {
      setLoadingIcons(false);
    }
  }, [search]);

  useEffect(() => {
    if (!auth?.isAdmin) return;
    const t = window.setTimeout(() => {
      void fetchAdminIcons();
    }, 150);
    return () => window.clearTimeout(t);
  }, [auth?.isAdmin, fetchAdminIcons]);

  if (authLoading) {
    return (
      <div className="ic-text-muted flex items-center justify-center gap-2 py-24 text-sm">
        <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
        Checking SSE Admin permissions...
      </div>
    );
  }

  if (!auth?.loggedIn) {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="ic-card space-y-4 rounded-3xl p-8 text-center">
          <Lock className="mx-auto h-10 w-10 text-blue-400" />
          <h1 className="ic-text-primary text-lg font-black">
            SSE Admin Sign-In Required
          </h1>
          <p className="ic-text-muted text-xs leading-relaxed">
            The SSE Icons Admin Panel is restricted to verified SSE Admins.
          </p>
          <Link
            href="/sign-in?next=/admin"
            className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-xs font-extrabold text-white hover:bg-blue-500"
          >
            <LogIn className="h-4 w-4" />
            Sign in with SSE Accounts
          </Link>
        </div>
      </main>
    );
  }

  if (!auth.isAdmin) {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="ic-card space-y-4 rounded-3xl border-rose-500/35 p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="ic-text-primary text-lg font-black">
            Admin Access Restricted
          </h1>
          <p className="ic-text-muted text-xs leading-relaxed">
            Signed in as <strong>{auth.user?.email}</strong> (role:{" "}
            <code>{auth.user?.sseRole || "member"}</code>). Only SSE Admins can
            upload, optimize, version, or deprecate icons.
          </p>
          <Link
            href="/icons"
            className="ic-inset ic-text-primary inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-bold hover:border-blue-500"
          >
            Return to Public Icons
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      {/* Top Admin Header */}
      <div className="ic-card flex flex-col justify-between gap-4 rounded-3xl p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-blue-400" />
            <h1 className="ic-text-primary text-xl font-black">
              SSE Icons Admin Panel
            </h1>
          </div>
          <p className="ic-text-muted text-xs">
            {stats.total} total icons · {stats.deprecated} deprecated · Server
            storage via MongoDB + SVGO v4
          </p>
        </div>

        <div className="ic-inset inline-flex self-start rounded-2xl p-1 sm:self-center">
          <button
            type="button"
            onClick={() => {
              setEditingSlug(null);
              setTab("list");
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
              tab === "list" && !editingSlug
                ? "bg-blue-600 text-white"
                : "ic-text-muted hover:text-blue-400"
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" />
            Manage Icons ({stats.total})
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingSlug(null);
              setTab("create");
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
              tab === "create"
                ? "bg-emerald-600 text-white"
                : "ic-text-muted hover:text-emerald-400"
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            Upload / Add Icon
          </button>
        </div>
      </div>

      {editingSlug ? (
        <AdminVersionManager
          slug={editingSlug}
          onBack={() => setEditingSlug(null)}
          onChanged={() => void fetchAdminIcons()}
        />
      ) : tab === "create" ? (
        <AdminIconForm
          onCreated={() => {
            void fetchAdminIcons();
          }}
        />
      ) : (
        <section className="space-y-4">
          <div className="relative max-w-md">
            <Search className="ic-text-muted pointer-events-none absolute left-3.5 top-3 h-4 w-4" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter icons by name, slug, category, tag..."
              className="ic-input w-full rounded-2xl py-2.5 pl-10 pr-4 text-xs"
            />
          </div>

          <div className="ic-card overflow-hidden rounded-3xl">
            {loadingIcons ? (
              <div className="ic-text-muted flex items-center justify-center gap-2 py-16 text-xs">
                <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                Loading icons...
              </div>
            ) : icons.length === 0 ? (
              <div className="ic-text-muted space-y-3 py-16 text-center text-xs">
                <p>No icons found yet.</p>
                <button
                  type="button"
                  onClick={() => setTab("create")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Upload Your First SVG
                </button>
              </div>
            ) : (
              <div className="ic-divider divide-y">
                {icons.map((ic) => (
                  <div
                    key={ic.id}
                    className="ic-row flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="ic-checker flex h-11 w-11 shrink-0 items-center justify-center rounded-xl p-2">
                        <SvgPreview svg={ic.svg} className="h-full w-full" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="ic-text-primary truncate text-xs font-extrabold sm:text-sm">
                            {ic.name}
                          </span>
                          <code className="ic-inset ic-text-muted rounded px-1.5 py-0.5 font-mono text-[10px]">
                            /{ic.slug}
                          </code>
                          <span className="rounded bg-blue-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-400">
                            v{ic.currentVersion}
                          </span>
                          {ic.deprecated && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-400">
                              <Ban className="h-2.5 w-2.5" />
                              Deprecated
                            </span>
                          )}
                        </div>
                        <div className="ic-text-muted mt-0.5 flex flex-wrap items-center gap-2 text-[11px]">
                          <span>{ic.category}</span>
                          <span>·</span>
                          <span className="font-mono">
                            {formatBytes(ic.optimizedBytes)} (-{ic.savedPercent}%)
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <History className="h-3 w-3" />
                            {ic.versionCount} ver
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Download className="h-3 w-3" />
                            {ic.downloads}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingSlug(ic.slug)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-500"
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                        Update / Versions
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
