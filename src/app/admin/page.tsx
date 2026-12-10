"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Ban,
  CloudDownload,
  Download,
  History,
  Layers,
  Loader2,
  PlusCircle,
  Search,
  Settings2,
  Shield,
} from "lucide-react";
import { AdminGate } from "@/components/AdminGate";
import { SvgPreview } from "@/components/SvgPreview";
import { formatBytes } from "@/lib/constants";
import type { IconListItem } from "@/lib/types";

function AdminDashboardInner() {
  const [icons, setIcons] = useState<IconListItem[]>([]);
  const [collections, setCollections] = useState<Array<{ slug: string; count: number }>>([]);
  const [collectionFilter, setCollectionFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    deprecated: 0,
    downloads: 0,
  });

  const fetchIcons = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("q", search.trim());
      if (collectionFilter !== "all") qs.set("collection", collectionFilter);
      const res = await fetch(`/api/admin/icons?${qs.toString()}`, {
        cache: "no-store",
        credentials: "include",
      });
      if (res.ok) {
        const j = await res.json();
        setIcons(j.icons || []);
        setCollections(j.collections || []);
        setStats({
          total: Number(j.totalCount || 0),
          deprecated: Number(j.deprecatedCount || 0),
          downloads: Number(j.totalDownloads || 0),
        });
      }
    } finally {
      setLoading(false);
    }
  }, [search, collectionFilter]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void fetchIcons();
    }, 150);
    return () => window.clearTimeout(t);
  }, [fetchIcons]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="ic-card flex flex-col justify-between gap-4 rounded-3xl p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-indigo-400" />
            <h1 className="ic-text-primary text-xl font-black">
              Icon Studio Admin
            </h1>
          </div>
          <p className="ic-text-muted text-xs">
            Manage SVG collections, SemVer releases, SVGO optimization, and
            deprecation locks.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-indigo-600/25 hover:bg-indigo-500"
          >
            <PlusCircle className="h-4 w-4" />
            New Icon (/new)
          </Link>
          <Link
            href="/import"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-emerald-600/25 hover:bg-emerald-500"
          >
            <CloudDownload className="h-4 w-4" />
            Bulk Import (/import)
          </Link>
        </div>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="ic-card rounded-2xl p-4">
          <div className="ic-text-muted text-[10px] font-bold uppercase">
            Total Icons
          </div>
          <div className="ic-text-primary mt-1 text-2xl font-black">
            {stats.total}
          </div>
        </div>
        <div className="ic-card rounded-2xl p-4">
          <div className="ic-text-muted text-[10px] font-bold uppercase">
            Collections
          </div>
          <div className="mt-1 text-2xl font-black text-indigo-400">
            {collections.length}
          </div>
        </div>
        <div className="ic-card rounded-2xl p-4">
          <div className="ic-text-muted text-[10px] font-bold uppercase">
            Downloads
          </div>
          <div className="mt-1 text-2xl font-black text-emerald-400">
            {stats.downloads}
          </div>
        </div>
        <div className="ic-card rounded-2xl p-4">
          <div className="ic-text-muted text-[10px] font-bold uppercase">
            Deprecated
          </div>
          <div className="mt-1 text-2xl font-black text-rose-400">
            {stats.deprecated}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="space-y-3">
        <div className="relative max-w-lg">
          <Search className="ic-text-muted pointer-events-none absolute left-3.5 top-3 h-4 w-4" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name, vscode:id, category, tag..."
            className="ic-input w-full rounded-2xl py-2.5 pl-10 pr-4 font-mono text-xs"
          />
        </div>

        {collections.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <Layers className="ic-text-muted mr-1 h-3.5 w-3.5 shrink-0" />
            <button
              type="button"
              onClick={() => setCollectionFilter("all")}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold ${
                collectionFilter === "all"
                  ? "bg-indigo-600 text-white"
                  : "ic-inset ic-text-secondary"
              }`}
            >
              All
            </button>
            {collections.map((c) => (
              <button
                key={c.slug}
                type="button"
                onClick={() => setCollectionFilter(c.slug)}
                className={`shrink-0 rounded-xl px-3 py-1.5 font-mono text-xs font-bold ${
                  collectionFilter === c.slug
                    ? "bg-indigo-600 text-white"
                    : "ic-inset ic-text-secondary"
                }`}
              >
                {c.slug}: ({c.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Icons List */}
      <div className="ic-card overflow-hidden rounded-3xl">
        {loading ? (
          <div className="ic-text-muted flex items-center justify-center gap-2 py-16 text-xs">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
            Loading icons...
          </div>
        ) : icons.length === 0 ? (
          <div className="ic-text-muted space-y-3 py-16 text-center text-xs">
            <p>No icons found yet.</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                href="/new"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Create First SVG
              </Link>
              <Link
                href="/import"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
              >
                <CloudDownload className="h-3.5 w-3.5" />
                Import From GitHub
              </Link>
            </div>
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
                      <code className="ic-inset rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-400">
                        {ic.qualifiedId}
                      </code>
                      <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-400">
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
                      <span>{ic.categories.join(", ")}</span>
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

                <Link
                  href={`/admin/${encodeURIComponent(ic.slug)}`}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-500"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  Edit / Versions
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <AdminGate nextPath="/admin">
      <AdminDashboardInner />
    </AdminGate>
  );
}
