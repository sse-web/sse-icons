"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowRight,
  Cpu,
  History,
  Search,
  Shield,
  Sparkles,
  Zap,
} from "lucide-react";
import { useIconsAuth } from "@/components/AuthProvider";
import { DEFAULT_ICON_CATEGORIES } from "@/lib/constants";

export default function HomePage() {
  const router = useRouter();
  const { auth } = useIconsAuth();
  const [query, setQuery] = useState("");

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const clean = query.trim();
    router.push(clean ? `/icons?q=${encodeURIComponent(clean)}` : "/icons");
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-10 px-4 pb-16 pt-10 sm:px-6 lg:px-8">
      <section className="ic-card rounded-3xl p-6 sm:p-12">
        <div className="mx-auto max-w-3xl space-y-5 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/35 bg-blue-500/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-400">
            <Sparkles className="h-3.5 w-3.5" />
            SSE Ecosystem Icon &amp; Logo Registry
          </span>

          <h1 className="ic-text-primary text-3xl font-black tracking-tight sm:text-5xl">
            SVGO-optimized icons,{" "}
            <span className="bg-gradient-to-r from-blue-400 via-sky-400 to-emerald-400 bg-clip-text text-transparent">
              every format &amp; version
            </span>
          </h1>

          <p className="ic-text-muted mx-auto max-w-2xl text-xs leading-relaxed sm:text-sm">
            Download optimized SVGs or convert on the fly to{" "}
            <strong>WebP, PNG, AVIF, JPG, ICO</strong>, or an{" "}
            <strong>All-Formats .ZIP</strong> at any <code>px</code>,{" "}
            <code>rem</code>, or print dimension — complete with SemVer history
            and deprecation controls.
          </p>

          <form
            onSubmit={handleSearch}
            className="mx-auto flex max-w-xl flex-col gap-2.5 pt-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="ic-text-muted pointer-events-none absolute left-4 top-3.5 h-4 w-4" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search developer, ml, logos, tags..."
                className="ic-input w-full rounded-2xl py-3 pl-11 pr-4 text-xs sm:text-sm"
              />
            </div>
            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-3 text-xs font-extrabold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-500"
            >
              Explore Icons
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {DEFAULT_ICON_CATEGORIES.slice(0, 8).map((cat) => (
              <Link
                key={cat}
                href={`/icons?category=${encodeURIComponent(cat)}`}
                className="ic-inset ic-text-secondary rounded-xl px-3 py-1.5 text-[11px] font-bold transition hover:border-blue-500/60 hover:text-blue-400"
              >
                {cat}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="ic-card space-y-2 rounded-2xl p-5">
          <Archive className="h-5 w-5 text-blue-400" />
          <h2 className="ic-text-primary text-sm font-extrabold">
            6 Formats + All-in-One ZIP
          </h2>
          <p className="ic-text-muted text-xs leading-relaxed">
            Server-side Sharp conversion into SVG, WebP, PNG, AVIF, JPG,
            multi-size ICO, or a complete ZIP pack.
          </p>
        </div>

        <div className="ic-card space-y-2 rounded-2xl p-5">
          <Zap className="h-5 w-5 text-emerald-400" />
          <h2 className="ic-text-primary text-sm font-extrabold">
            SVGO v4 Optimization
          </h2>
          <p className="ic-text-muted text-xs leading-relaxed">
            Multipass server optimization with Safe, Balanced, and Aggressive
            profiles plus live byte-savings stats.
          </p>
        </div>

        <div className="ic-card space-y-2 rounded-2xl p-5">
          <History className="h-5 w-5 text-sky-400" />
          <h2 className="ic-text-primary text-sm font-extrabold">
            Major / Minor / Patch Versions
          </h2>
          <p className="ic-text-muted text-xs leading-relaxed">
            Every logo update preserves full SemVer history so users can inspect
            or download previous versions anytime.
          </p>
        </div>

        <div className="ic-card space-y-2 rounded-2xl p-5">
          <Cpu className="h-5 w-5 text-amber-400" />
          <h2 className="ic-text-primary text-sm font-extrabold">
            Deprecation Protection
          </h2>
          <p className="ic-text-muted text-xs leading-relaxed">
            Admins can deprecate an icon or specific version to block downloads
            strictly on both UI and server API.
          </p>
        </div>
      </section>

      {auth?.isAdmin && (
        <section className="ic-card flex flex-col items-center justify-between gap-4 rounded-3xl border-blue-500/35 p-6 sm:flex-row">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-600/20 text-blue-400">
              <Shield className="h-5 w-5" />
            </span>
            <div>
              <div className="ic-text-primary text-sm font-extrabold">
                SSE Admin Access Active
              </div>
              <p className="ic-text-muted text-xs">
                Upload new SVGs, optimize vectors, publish SemVer updates, or
                deprecate outdated logos.
              </p>
            </div>
          </div>
          <Link
            href="/admin"
            className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-blue-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-blue-500"
          >
            Open Admin Panel
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      )}
    </main>
  );
}
