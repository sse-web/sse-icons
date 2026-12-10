"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  Download,
  History,
  Search,
  Sparkles,
  Tag,
} from "lucide-react";
import { IconDownloadStudio } from "@/components/IconDownloadStudio";
import { SvgPreview } from "@/components/SvgPreview";
import { DEFAULT_ICON_CATEGORIES, formatBytes } from "@/lib/constants";
import type { IconListItem } from "@/lib/types";

function IconsExplorerInner() {
  const sp = useSearchParams();

  const [query, setQuery] = useState(sp.get("q") || "");
  const [category, setCategory] = useState(sp.get("category") || "all");
  const [activeTag, setActiveTag] = useState(sp.get("tag") || "");
  const [sort, setSort] = useState<"newest" | "downloads" | "name">("newest");
  const [showDeprecated, setShowDeprecated] = useState(true);

  const [icons, setIcons] = useState<IconListItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [popularTags, setPopularTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  const fetchIcons = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        sort,
        includeDeprecated: showDeprecated ? "1" : "0",
      });
      if (query.trim()) qs.set("q", query.trim());
      if (category !== "all") qs.set("category", category);
      if (activeTag) qs.set("tag", activeTag);

      const res = await fetch(`/api/icons?${qs.toString()}`, {
        cache: "no-store",
      });
      const j = await res.json();
      if (!res.ok) {
        setError(j.error || "Could not load icons.");
        setIcons([]);
        return;
      }
      setIcons(j.icons || []);
      setCategories(j.categories || []);
      setPopularTags(j.popularTags || []);
    } catch {
      setError("Network error while fetching icons.");
    } finally {
      setLoading(false);
    }
  }, [query, category, activeTag, sort, showDeprecated]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void fetchIcons();
    }, 180);
    return () => window.clearTimeout(t);
  }, [fetchIcons]);

  const allCategories = Array.from(
    new Set([...DEFAULT_ICON_CATEGORIES, ...categories])
  );

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      {/* Header & Controls */}
      <section className="ic-card space-y-4 rounded-3xl p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="ic-text-primary text-xl font-black sm:text-2xl">
              SSE Icons Library
            </h1>
            <p className="ic-text-muted text-xs">
              Click any icon to customize size (px/rem/etc.), format
              (SVG/WebP/PNG/AVIF/JPG/ICO/ZIP), or browse previous versions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sort}
              onChange={(e) =>
                setSort(e.target.value as "newest" | "downloads" | "name")
              }
              className="ic-input rounded-xl px-3 py-2 text-xs font-bold"
            >
              <option value="newest" className="bg-slate-900 text-white">
                Sort: Latest Updated
              </option>
              <option value="downloads" className="bg-slate-900 text-white">
                Sort: Most Downloaded
              </option>
              <option value="name" className="bg-slate-900 text-white">
                Sort: A → Z
              </option>
            </select>

            <label className="ic-inset ic-text-secondary inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={showDeprecated}
                onChange={(e) => setShowDeprecated(e.target.checked)}
                className="h-3.5 w-3.5 accent-blue-500"
              />
              Show Deprecated
            </label>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="ic-text-muted pointer-events-none absolute left-3.5 top-3 h-4 w-4" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by icon name, slug, category, or tag..."
            className="ic-input w-full rounded-2xl py-2.5 pl-10 pr-4 text-xs sm:text-sm"
          />
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              category === "all"
                ? "bg-blue-600 text-white"
                : "ic-inset ic-text-secondary hover:border-blue-500/60"
            }`}
          >
            All Categories
          </button>
          {allCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                category === cat
                  ? "bg-blue-600 text-white"
                  : "ic-inset ic-text-secondary hover:border-blue-500/60"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Tag Filter Chips */}
        {popularTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="ic-text-muted inline-flex items-center gap-1 text-[10px] font-bold uppercase">
              <Tag className="h-3 w-3 text-blue-400" />
              Tags:
            </span>
            {activeTag && (
              <button
                type="button"
                onClick={() => setActiveTag("")}
                className="rounded-lg bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-400"
              >
                Clear #{activeTag} ×
              </button>
            )}
            {popularTags.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveTag(activeTag === t ? "" : t)}
                className={`rounded-lg px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                  activeTag === t
                    ? "bg-blue-600 text-white"
                    : "ic-inset ic-text-muted hover:text-blue-400"
                }`}
              >
                #{t}
              </button>
            ))}
          </div>
        )}
      </section>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-400">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Icon Grid */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <div key={n} className="ic-card h-48 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : icons.length === 0 ? (
        <div className="ic-card space-y-2 rounded-3xl py-16 text-center">
          <Sparkles className="mx-auto h-9 w-9 text-blue-400 opacity-70" />
          <h2 className="ic-text-primary text-sm font-extrabold">
            No icons matched your filter
          </h2>
          <p className="ic-text-muted text-xs">
            Try clearing your search or ask an SSE Admin to upload icons in{" "}
            <code>/admin</code>.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {icons.map((ic) => (
            <button
              key={ic.id}
              type="button"
              onClick={() => setSelectedSlug(ic.slug)}
              className={`ic-card ic-row group relative flex flex-col justify-between gap-3 rounded-2xl p-4 text-left transition hover:border-blue-500/60 ${
                ic.deprecated ? "border-rose-500/35 opacity-85" : ""
              }`}
            >
              {/* Top Badges */}
              <div className="flex items-center justify-between gap-1">
                <span className="ic-inset ic-text-muted rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold">
                  v{ic.currentVersion}
                </span>
                {ic.deprecated ? (
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold text-rose-400">
                    <Ban className="h-2.5 w-2.5" />
                    Deprecated
                  </span>
                ) : ic.savedPercent > 0 ? (
                  <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-400">
                    -{ic.savedPercent}%
                  </span>
                ) : null}
              </div>

              {/* Icon Preview */}
              <div className="ic-checker flex h-24 items-center justify-center rounded-xl p-4">
                <SvgPreview
                  svg={ic.svg}
                  className="h-14 w-14 transition-transform group-hover:scale-105"
                />
              </div>

              {/* Meta Footer */}
              <div className="space-y-1">
                <div className="ic-text-primary truncate text-xs font-extrabold group-hover:text-blue-400">
                  {ic.name}
                </div>
                <div className="ic-text-muted flex items-center justify-between text-[10px]">
                  <span className="truncate">{ic.category}</span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono">
                    {ic.versionCount > 1 && (
                      <span className="inline-flex items-center gap-0.5 text-blue-400">
                        <History className="h-2.5 w-2.5" />
                        {ic.versionCount}
                      </span>
                    )}
                    <Download className="h-2.5 w-2.5" />
                    {ic.downloads}
                  </span>
                </div>
                <div className="ic-text-muted font-mono text-[9px]">
                  /{ic.slug} · {formatBytes(ic.optimizedBytes)}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Download Studio Modal */}
      {selectedSlug && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-6"
          onClick={() => setSelectedSlug(null)}
        >
          <div
            className="my-auto w-full max-w-5xl"
            onClick={(e) => e.stopPropagation()}
          >
            <IconDownloadStudio
              slug={selectedSlug}
              isModal
              onClose={() => setSelectedSlug(null)}
            />
          </div>
        </div>
      )}
    </main>
  );
}

export default function IconsPage() {
  return (
    <Suspense
      fallback={
        <div className="ic-text-muted py-24 text-center text-sm">
          Loading SSE Icons...
        </div>
      }
    >
      <IconsExplorerInner />
    </Suspense>
  );
}
