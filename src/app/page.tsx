"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowRight,
  CloudDownload,
  History,
  Layers,
  PlusCircle,
  Search,
  Sparkles,
  Zap,
} from "lucide-react";
import { useIconsAuth } from "@/components/AuthProvider";
import { SvgPreview } from "@/components/SvgPreview";
import type { CollectionSummary } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const { auth } = useIconsAuth();
  const [query, setQuery] = useState("");
  const [collections, setCollections] = useState<CollectionSummary[]>([]);

  useEffect(() => {
    fetch("/api/collections", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.collections)) {
          setCollections(d.collections.slice(0, 6));
        }
      })
      .catch(() => {});
  }, []);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const clean = query.trim();
    router.push(clean ? `/icons?q=${encodeURIComponent(clean)}` : "/icons");
  }

  return (
    <div className="space-y-8">
      {/* Hero Card */}
      <section className="ic-card relative overflow-hidden rounded-3xl p-6 sm:p-10">
        <div className="mx-auto max-w-3xl space-y-5 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/35 bg-indigo-500/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-400">
            <Sparkles className="h-3.5 w-3.5" />
            SSE Ecosystem Icon Studio
          </span>

          <h1 className="ic-text-primary text-3xl font-black tracking-tight sm:text-4xl">
            Namespaced SVG icon packs,{" "}
            <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-emerald-400 bg-clip-text text-transparent">
              optimized &amp; versioned
            </span>
          </h1>

          <p className="ic-text-muted mx-auto max-w-2xl text-xs leading-relaxed sm:text-sm">
            Search across packs like <code>vscode:</code>,{" "}
            <code>material-ui:</code>, and <code>developer-icons:</code>, browse
            SemVer history, and export crisp <strong>SVG, WebP, PNG, AVIF, JPG, ICO</strong>, or{" "}
            <strong>All-Formats .ZIP</strong> at any <code>px</code> or{" "}
            <code>rem</code> dimension.
          </p>

          <form
            onSubmit={handleSearch}
            className="mx-auto flex max-w-xl flex-col gap-2.5 pt-1 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="ic-text-muted pointer-events-none absolute left-4 top-3.5 h-4 w-4" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Try vscode:typescript, material-ui:, android, ai..."
                className="ic-input w-full rounded-2xl py-3 pl-11 pr-4 font-mono text-xs sm:text-sm"
              />
            </div>
            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-xs font-extrabold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500"
            >
              Browse Icons
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </section>

      {/* Admin Quick Actions Banner */}
      {auth?.isAdmin && (
        <section className="ic-card flex flex-col justify-between gap-4 rounded-3xl border-indigo-500/35 p-5 sm:flex-row sm:items-center">
          <div>
            <div className="ic-text-primary text-sm font-black">
              SSE Admin Studio Ready
            </div>
            <p className="ic-text-muted mt-0.5 text-xs">
              Add a single SVG step-by-step or bulk-import full libraries from
              GitHub with visual field mapping.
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
        </section>
      )}

      {/* Live Icon Collections Preview */}
      {collections.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="ic-text-primary flex items-center gap-2 text-base font-black">
              <Layers className="h-4 w-4 text-indigo-400" />
              Icon Collections &amp; Prefixes
            </h2>
            <Link
              href="/collections"
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-400 hover:underline"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {collections.map((c) => (
              <Link
                key={c.slug}
                href={`/icons?collection=${encodeURIComponent(c.slug)}`}
                className="ic-card ic-row group flex flex-col justify-between gap-4 rounded-2xl p-4 transition hover:border-indigo-500/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <code className="ic-text-primary font-mono text-sm font-black group-hover:text-indigo-400">
                    {c.slug}:
                  </code>
                  <span className="ic-inset ic-text-muted rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold">
                    {c.count} icons
                  </span>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  {c.sampleSvgs.map((s) => (
                    <div
                      key={s.slug}
                      className="ic-checker flex h-9 items-center justify-center rounded-lg p-1.5"
                    >
                      <SvgPreview svg={s.svg} className="h-full w-full" />
                    </div>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Feature Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="ic-card space-y-2 rounded-2xl p-5">
          <Archive className="h-5 w-5 text-indigo-400" />
          <h3 className="ic-text-primary text-sm font-extrabold">
            Multi-Format Server Exporter
          </h3>
          <p className="ic-text-muted text-xs leading-relaxed">
            Export SVG, WebP, PNG, AVIF, JPG, multi-size ICO, or All-Formats ZIP
            with custom <code>px</code>/<code>rem</code> sizes, padding, radius,
            and color tint.
          </p>
        </div>

        <div className="ic-card space-y-2 rounded-2xl p-5">
          <Zap className="h-5 w-5 text-emerald-400" />
          <h3 className="ic-text-primary text-sm font-extrabold">
            SVGO v4 Multipass Optimizer
          </h3>
          <p className="ic-text-muted text-xs leading-relaxed">
            Every uploaded or imported SVG is sanitized and compressed on the
            server with Safe, Balanced, or Aggressive SVGO v4 profiles.
          </p>
        </div>

        <div className="ic-card space-y-2 rounded-2xl p-5">
          <History className="h-5 w-5 text-violet-400" />
          <h3 className="ic-text-primary text-sm font-extrabold">
            SemVer History &amp; Deprecation
          </h3>
          <p className="ic-text-muted text-xs leading-relaxed">
            Track Patch, Minor, and Major logo updates, download older versions,
            and lock deprecated assets with server-enforced 410 Gone blocks.
          </p>
        </div>
      </section>
    </div>
  );
}
