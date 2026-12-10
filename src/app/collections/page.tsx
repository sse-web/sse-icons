"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Download, Layers, Loader2 } from "lucide-react";
import { SvgPreview } from "@/components/SvgPreview";
import type { CollectionSummary } from "@/lib/types";

export default function CollectionsPage() {
  const [collections, setCollections] = useState<CollectionSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/collections", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.collections)) setCollections(d.collections);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <section className="ic-card rounded-3xl p-6">
        <div className="flex items-center gap-2.5">
          <Layers className="h-5 w-5 text-indigo-400" />
          <h1 className="ic-text-primary text-xl font-black sm:text-2xl">
            Icon Collections &amp; Packs
          </h1>
        </div>
        <p className="ic-text-muted mt-1 text-xs">
          Browse icons grouped by namespace prefix such as <code>vscode:</code>,{" "}
          <code>material-ui:</code>, and <code>developer-icons:</code>.
        </p>
      </section>

      {loading ? (
        <div className="ic-card flex items-center justify-center gap-2 rounded-3xl py-20 text-xs ic-text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
          Loading collections...
        </div>
      ) : collections.length === 0 ? (
        <div className="ic-card rounded-3xl py-16 text-center text-xs ic-text-muted">
          No icon collections created yet. Import a library from{" "}
          <code>/import</code> or add an icon on <code>/new</code>.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((c) => (
            <Link
              key={c.slug}
              href={`/icons?collection=${encodeURIComponent(c.slug)}`}
              className="ic-card ic-row group flex flex-col justify-between gap-4 rounded-3xl p-5 transition hover:border-indigo-500/60"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <code className="ic-text-primary font-mono text-base font-black group-hover:text-indigo-400">
                    {c.slug}:
                  </code>
                  <div className="ic-text-muted mt-0.5 flex items-center gap-2 text-[11px]">
                    <span>{c.count} icons</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Download className="h-3 w-3" />
                      {c.totalDownloads}
                    </span>
                  </div>
                </div>
                <ArrowRight className="ic-text-muted h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-400" />
              </div>

              <div className="grid grid-cols-6 gap-2">
                {c.sampleSvgs.map((s) => (
                  <div
                    key={s.slug}
                    className="ic-checker flex h-10 items-center justify-center rounded-xl p-2"
                  >
                    <SvgPreview svg={s.svg} className="h-full w-full" />
                  </div>
                ))}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
