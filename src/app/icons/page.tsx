"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  Download,
  History,
  Layers,
  Search,
  Sparkles,
} from "lucide-react";
import { IconDownloadStudio } from "@/components/IconDownloadStudio";
import { SearchableSelectCombobox } from "@/components/SearchableCombobox";
import { SvgPreview } from "@/components/SvgPreview";
import { DEFAULT_ICON_CATEGORIES, formatBytes } from "@/lib/constants";
import type { IconListItem } from "@/lib/types";

function IconsExplorerInner() {
  const sp = useSearchParams();

  const [query, setQuery] = useState(sp.get("q") || "");
  const [collection, setCollection] = useState(sp.get("collection") || "all");
  const [category, setCategory] = useState(sp.get("category") || "all");
  const [activeTag, setActiveTag] = useState(sp.get("tag") || "");
  const [sort, setSort] = useState<"newest" | "downloads" | "name">("newest");
  const [showDeprecated, setShowDeprecated] = useState(true);

  const [icons, setIcons] = useState<IconListItem[]>([]);
  const [collections, setCollections] = useState<Array<{ slug: string; count: number }>>([]);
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
      if (collection !== "all") qs.set("collection", collection);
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
      setCollections(j.collections || []);
      setCategories(j.categories || []);
      setPopularTags(j.popularTags || []);
    } catch {
      setError("Network error while fetching icons.");
    } finally {
      setLoading(false);
    }
  }, [query, collection, category, activeTag, sort, showDeprecated]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void fetchIcons();
    }, 180);
    return () => window.clearTimeout(t);
  }, [fetchIcons]);

  const categoryOptions = useMemo(() => {
    const merged = Array.from(
      new Set([...DEFAULT_ICON_CATEGORIES, ...categories])
    );
    return [
      { value: "all", label: "All Categories" },
      ...merged.map((c) => ({ value: c, label: c })),
    ];
  }, [categories]);

  const tagOptions = useMemo(
    () => [
      { value: "", label: "All Tags" },
      ...popularTags.map((t) => ({ value: t, label: `#${t}` })),
    ],
    [popularTags]
  );

  const sortOptions = [
    { value: "newest", label: "Sort: Latest Updated" },
    { value: "downloads", label: "Sort: Most Downloaded" },
    { value: "name", label: "Sort: A → Z" },
  ];

  return (
    <div className="space-y-6">
      {/* Search & Custom Combobox Filters */}
      <section className="ic-card space-y-4 rounded-3xl p-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h1 className="ic-text-primary text-xl font-black sm:text-2xl">
              Icons Library
            </h1>
            <p className="ic-text-muted text-xs">
              Filter by pack prefix (e.g. <code>vscode:</code>,{" "}
              <code>material-ui:</code>), category, or tags. Tap any icon to
              export.
            </p>
          </div>
          <label className="ic-inset ic-text-secondary inline-flex self-start items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold sm:self-center">
            <input
              type="checkbox"
              checked={showDeprecated}
              onChange={(e) => setShowDeprecated(e.target.checked)}
              className="h-3.5 w-3.5 accent-indigo-500"
            />
            Show Deprecated
          </label>
        </div>

        {/* Search + 3 Custom Comboboxes */}
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="ic-text-muted pointer-events-none absolute left-3.5 top-3 h-4 w-4" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, vscode:ts, tags..."
              className="ic-input w-full rounded-xl py-2.5 pl-10 pr-3 font-mono text-xs"
            />
          </div>

          <div className="md:col-span-3">
            <SearchableSelectCombobox
              value={category}
              options={categoryOptions}
              searchPlaceholder="Filter category..."
              onChange={setCategory}
            />
          </div>

          <div className="md:col-span-2">
            <SearchableSelectCombobox
              value={activeTag}
              options={tagOptions}
              placeholder="All Tags"
              searchPlaceholder="Filter tag..."
              onChange={setActiveTag}
            />
          </div>

          <div className="md:col-span-2">
            <SearchableSelectCombobox
              value={sort}
              options={sortOptions}
              searchPlaceholder="Sort..."
              onChange={(v) => setSort(v as "newest" | "downloads" | "name")}
            />
          </div>
        </div>

        {/* Collection / Prefix Pills (vscode:, material-ui:, developer-icons:) */}
        {collections.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            <span className="ic-text-muted mr-1 inline-flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase">
              <Layers className="h-3 w-3 text-indigo-400" />
              Packs:
            </span>
            <button
              type="button"
              onClick={() => setCollection("all")}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                collection === "all"
                  ? "bg-indigo-600 text-white"
                  : "ic-inset ic-text-secondary hover:border-indigo-500/60"
              }`}
            >
              All
            </button>
            {collections.map((c) => (
              <button
                key={c.slug}
                type="button"
                onClick={() => setCollection(c.slug)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-xs font-bold transition ${
                  collection === c.slug
                    ? "bg-indigo-600 text-white"
                    : "ic-inset ic-text-secondary hover:border-indigo-500/60"
                }`}
              >
                <span>{c.slug}:</span>
                <span className="opacity-70">{c.count}</span>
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
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
            <div key={n} className="ic-card h-48 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : icons.length === 0 ? (
        <div className="ic-card space-y-2 rounded-3xl py-16 text-center">
          <Sparkles className="mx-auto h-9 w-9 text-indigo-400 opacity-70" />
          <h2 className="ic-text-primary text-sm font-extrabold">
            No icons matched your filter
          </h2>
          <p className="ic-text-muted text-xs">
            Try switching collection/category filters or import icons from{" "}
            <code>/import</code>.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
          {icons.map((ic) => (
            <button
              key={ic.id}
              type="button"
              onClick={() => setSelectedSlug(ic.slug)}
              className={`ic-card ic-row group relative flex flex-col justify-between gap-3 rounded-2xl p-4 text-left transition hover:border-indigo-500/60 ${
                ic.deprecated ? "border-rose-500/35 opacity-85" : ""
              }`}
            >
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

              <div className="ic-checker flex h-24 items-center justify-center rounded-xl p-4">
                <SvgPreview
                  svg={ic.svg}
                  className="h-14 w-14 transition-transform group-hover:scale-105"
                />
              </div>

              <div className="space-y-1">
                <div className="ic-text-primary truncate text-xs font-extrabold group-hover:text-indigo-400">
                  {ic.name}
                </div>
                <div className="truncate font-mono text-[10px] font-semibold text-indigo-400">
                  {ic.qualifiedId}
                </div>
                <div className="ic-text-muted flex items-center justify-between text-[10px]">
                  <span className="truncate">{ic.categories[0]}</span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono">
                    {ic.versionCount > 1 && (
                      <span className="inline-flex items-center gap-0.5 text-indigo-400">
                        <History className="h-2.5 w-2.5" />
                        {ic.versionCount}
                      </span>
                    )}
                    <Download className="h-2.5 w-2.5" />
                    {ic.downloads}
                  </span>
                </div>
                <div className="ic-text-muted font-mono text-[9px]">
                  {formatBytes(ic.optimizedBytes)}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Download Studio Modal */}
      {selectedSlug && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-6"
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
    </div>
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
