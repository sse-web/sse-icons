"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Code2,
  FileUp,
  Loader2,
  Plus,
  Sparkles,
  Tag,
  X,
  Zap,
} from "lucide-react";
import { SvgPreview } from "@/components/SvgPreview";
import {
  DEFAULT_ICON_CATEGORIES,
  formatBytes,
  slugifyIconName,
} from "@/lib/constants";
import type { IconDetailAdmin, OptimizationPreset } from "@/lib/types";

interface OptPreview {
  optimizedSvg: string;
  originalBytes: number;
  optimizedBytes: number;
  savedBytes: number;
  savedPercent: number;
  viewBox: string;
  presetUsed: string;
}

export function AdminIconForm({
  onCreated,
}: {
  onCreated: (icon: IconDetailAdmin) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>("Developer");
  const [customCategory, setCustomCategory] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState("");

  const [svgInput, setSvgInput] = useState("");
  const [notes, setNotes] = useState("Initial release");

  // SVGO v4 Optimization settings
  const [optEnabled, setOptEnabled] = useState(true);
  const [optPreset, setOptPreset] = useState<OptimizationPreset>("balanced");
  const [floatPrecision, setFloatPrecision] = useState<number>(2);
  const [removeDimensions, setRemoveDimensions] = useState(false);
  const [removeTitle, setRemoveTitle] = useState(false);
  const [convertToCurrentColor, setConvertToCurrentColor] = useState(false);

  const [optPreview, setOptPreview] = useState<OptPreview | null>(null);
  const [optimizing, setOptimizing] = useState(false);

  // Deprecation settings
  const [deprecated, setDeprecated] = useState(false);
  const [deprecationReason, setDeprecationReason] = useState("");
  const [replacementSlug, setReplacementSlug] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function handleNameChange(val: string) {
    setName(val);
    if (!slugTouched) {
      setSlug(slugifyIconName(val));
    }
  }

  function addTag(raw: string) {
    const pieces = raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (pieces.length === 0) return;
    setTags((prev) => Array.from(new Set([...prev, ...pieces])).slice(0, 20));
    setTagDraft("");
  }

  async function handleFileSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    const f = files[0];
    if (!f.name.toLowerCase().endsWith(".svg") && f.type !== "image/svg+xml") {
      setError("Please select a valid .svg file.");
      return;
    }
    const text = await f.text();
    setSvgInput(text);
    setOptPreview(null);
    setError(null);
    if (!name.trim()) {
      const baseName = f.name
        .replace(/\.svg$/i, "")
        .replace(/[-_]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
      setName(baseName);
      if (!slugTouched) setSlug(slugifyIconName(f.name));
    }
  }

  async function runOptimizationPreview() {
    if (!svgInput.trim()) {
      setError("Upload or paste an SVG first to preview optimization.");
      return;
    }
    setOptimizing(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/icons/optimize", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          svg: svgInput,
          enabled: optEnabled,
          preset: optPreset,
          floatPrecision,
          removeDimensions,
          removeTitle,
          convertToCurrentColor,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        setError(j.error || "Optimization preview failed.");
        return;
      }
      setOptPreview(j.result as OptPreview);
    } catch {
      setError("Network error while optimizing SVG.");
    } finally {
      setOptimizing(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const finalCategory =
      category === "__custom__" ? customCategory.trim() : category;
    if (!finalCategory) {
      setError("Please choose or enter a category.");
      return;
    }
    if (!svgInput.trim()) {
      setError("Please upload an .svg file or paste SVG code.");
      return;
    }

    const pendingTags = tagDraft.trim()
      ? Array.from(
          new Set([
            ...tags,
            ...tagDraft
              .split(",")
              .map((t) => t.trim().toLowerCase())
              .filter(Boolean),
          ])
        )
      : tags;

    setSaving(true);
    try {
      const res = await fetch("/api/admin/icons", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim() || undefined,
          description: description.trim(),
          category: finalCategory,
          tags: pendingTags,
          svg: svgInput,
          notes: notes.trim() || "Initial release",
          deprecated,
          deprecationReason: deprecated ? deprecationReason.trim() || null : null,
          replacementSlug: deprecated ? replacementSlug.trim() || null : null,
          optimization: {
            enabled: optEnabled,
            preset: optPreset,
            floatPrecision,
            removeDimensions,
            removeTitle,
            convertToCurrentColor,
          },
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        setError(j.error || "Could not create icon.");
        return;
      }

      const created = j.icon as IconDetailAdmin;
      setSuccess(
        `Created "${created.name}" (/${created.slug} · v${created.currentVersion} · SVGO -${created.savedPercent}%).`
      );
      setName("");
      setSlug("");
      setSlugTouched(false);
      setDescription("");
      setTags([]);
      setTagDraft("");
      setSvgInput("");
      setOptPreview(null);
      setDeprecated(false);
      setDeprecationReason("");
      setReplacementSlug("");
      onCreated(created);
    } catch {
      setError("Network error while saving icon.");
    } finally {
      setSaving(false);
    }
  }

  const previewSvg = optPreview?.optimizedSvg || svgInput;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {success && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-400">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: SVG Upload / Direct Paste + Live Preview */}
        <div className="space-y-4 lg:col-span-6">
          <div className="ic-card space-y-4 rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="ic-text-primary flex items-center gap-2 text-sm font-black">
                <Code2 className="h-4 w-4 text-blue-400" />
                1. Upload SVG File or Paste Directly
              </h2>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-500"
              >
                <FileUp className="h-3.5 w-3.5" />
                Upload .SVG
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".svg,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  void handleFileSelected(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>

            <textarea
              rows={9}
              required
              value={svgInput}
              onChange={(e) => {
                setSvgInput(e.target.value);
                setOptPreview(null);
              }}
              placeholder='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">...</svg>'
              className="ic-input w-full rounded-2xl p-3.5 font-mono text-[11px] leading-relaxed"
            />

            {/* Dual Live Preview (Checkerboard + Dark) */}
            {previewSvg.trim().startsWith("<svg") && (
              <div className="grid grid-cols-2 gap-3">
                <div className="ic-checker ic-divider flex h-28 flex-col items-center justify-center gap-1 rounded-2xl border p-3">
                  <SvgPreview svg={previewSvg} className="h-14 w-14" />
                  <span className="ic-text-muted text-[9px] font-bold uppercase">
                    Checkerboard
                  </span>
                </div>
                <div className="ic-divider flex h-28 flex-col items-center justify-center gap-1 rounded-2xl border bg-[#05070b] p-3">
                  <SvgPreview svg={previewSvg} className="h-14 w-14" />
                  <span className="text-[9px] font-bold uppercase text-slate-400">
                    Dark Canvas
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* SVGO v4 Optimization Box */}
          <div className="ic-card space-y-4 rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="ic-text-primary flex items-center gap-2 text-sm font-black">
                <Zap className="h-4 w-4 text-emerald-400" />
                2. Server SVGO v4 Optimization
              </h2>
              <label className="ic-text-secondary flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={optEnabled}
                  onChange={(e) => setOptEnabled(e.target.checked)}
                  className="h-4 w-4 accent-emerald-500"
                />
                Enable Optimization
              </label>
            </div>

            {optEnabled && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {
                        id: "safe" as const,
                        label: "Safe",
                        desc: "Keeps IDs & paths",
                      },
                      {
                        id: "balanced" as const,
                        label: "Balanced",
                        desc: "Best default",
                      },
                      {
                        id: "aggressive" as const,
                        label: "Aggressive",
                        desc: "Smallest bytes",
                      },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setOptPreset(p.id);
                        setFloatPrecision(
                          p.id === "aggressive" ? 1 : p.id === "safe" ? 3 : 2
                        );
                        setOptPreview(null);
                      }}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        optPreset === p.id
                          ? "border-emerald-500 bg-emerald-500/15"
                          : "ic-inset hover:border-emerald-500/50"
                      }`}
                    >
                      <div className="ic-text-primary text-xs font-extrabold">
                        {p.label}
                      </div>
                      <div className="ic-text-muted text-[10px]">{p.desc}</div>
                    </button>
                  ))}
                </div>

                <div className="ic-inset space-y-2 rounded-2xl p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="ic-text-secondary font-semibold">
                      Coordinate Precision (decimals)
                    </span>
                    <span className="font-mono font-bold text-blue-400">
                      {floatPrecision}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={5}
                    value={floatPrecision}
                    onChange={(e) => setFloatPrecision(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />

                  <div className="grid grid-cols-1 gap-1.5 pt-1 sm:grid-cols-2">
                    <label className="ic-text-secondary flex items-center gap-2 text-[11px]">
                      <input
                        type="checkbox"
                        checked={removeDimensions}
                        onChange={(e) => setRemoveDimensions(e.target.checked)}
                        className="h-3.5 w-3.5 accent-emerald-500"
                      />
                      Remove fixed width/height
                    </label>
                    <label className="ic-text-secondary flex items-center gap-2 text-[11px]">
                      <input
                        type="checkbox"
                        checked={removeTitle}
                        onChange={(e) => setRemoveTitle(e.target.checked)}
                        className="h-3.5 w-3.5 accent-emerald-500"
                      />
                      Strip &lt;title&gt; tag
                    </label>
                    <label className="ic-text-secondary flex items-center gap-2 text-[11px] sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={convertToCurrentColor}
                        onChange={(e) =>
                          setConvertToCurrentColor(e.target.checked)
                        }
                        className="h-3.5 w-3.5 accent-emerald-500"
                      />
                      Convert solid fills/strokes to <code>currentColor</code>
                    </label>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={optimizing || !svgInput.trim()}
                onClick={() => void runOptimizationPreview()}
                className="ic-inset ic-text-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold hover:border-emerald-500 disabled:opacity-45"
              >
                {optimizing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                )}
                Preview Optimization
              </button>

              {optPreview && (
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 font-mono text-[11px] font-bold text-emerald-400">
                  {formatBytes(optPreview.originalBytes)} →{" "}
                  {formatBytes(optPreview.optimizedBytes)} (-
                  {optPreview.savedPercent}%)
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Metadata, Slug, Category (Developer, AI & ML, etc.), Tags & Deprecation */}
        <div className="space-y-4 lg:col-span-6">
          <div className="ic-card space-y-4 rounded-3xl p-5">
            <h2 className="ic-text-primary text-sm font-black">
              3. Details, Category &amp; Tags
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="ic-text-secondary mb-1 block text-xs font-bold">
                  Icon / Logo Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. PyTorch Neural Logo"
                  className="ic-input w-full rounded-xl px-3.5 py-2.5 text-xs"
                />
              </div>

              <div>
                <label className="ic-text-secondary mb-1 block text-xs font-bold">
                  Auto-Generated Slug *
                </label>
                <input
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(slugifyIconName(e.target.value));
                  }}
                  placeholder="pytorch-neural-logo"
                  className="ic-input w-full rounded-xl px-3.5 py-2.5 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="ic-text-secondary mb-1 block text-xs font-bold">
                Description
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary of where to use this icon or logo..."
                className="ic-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
            </div>

            {/* Category Selector */}
            <div className="space-y-2">
              <label className="ic-text-secondary block text-xs font-bold">
                Category (Developer, AI &amp; ML, Cloud, etc.) *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="ic-input w-full rounded-xl px-3.5 py-2.5 text-xs font-bold"
              >
                {DEFAULT_ICON_CATEGORIES.map((c) => (
                  <option key={c} value={c} className="bg-slate-900 text-white">
                    {c}
                  </option>
                ))}
                <option value="__custom__" className="bg-slate-900 text-white">
                  + Custom Category...
                </option>
              </select>
              {category === "__custom__" && (
                <input
                  required
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Enter custom category name..."
                  className="ic-input w-full rounded-xl px-3.5 py-2 text-xs"
                />
              )}
            </div>

            {/* Tags Chips */}
            <div className="space-y-2">
              <label className="ic-text-secondary flex items-center gap-1.5 text-xs font-bold">
                <Tag className="h-3.5 w-3.5 text-blue-400" />
                Tags (press Enter or comma)
              </label>
              <div className="flex gap-2">
                <input
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addTag(tagDraft);
                    }
                  }}
                  placeholder="ml, python, ai, brand, vector..."
                  className="ic-input flex-1 rounded-xl px-3.5 py-2 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => addTag(tagDraft)}
                  className="ic-inset ic-text-primary rounded-xl px-3 py-2 text-xs font-bold hover:border-blue-500"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-500/15 px-2.5 py-1 font-mono text-[11px] font-bold text-blue-400"
                    >
                      #{t}
                      <button
                        type="button"
                        onClick={() =>
                          setTags((prev) => prev.filter((x) => x !== t))
                        }
                        className="hover:text-rose-400"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="ic-text-secondary mb-1 block text-xs font-bold">
                Initial Version Notes (v1.0.0)
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="ic-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
            </div>

            {/* Deprecation Controls */}
            <div className="ic-inset space-y-2.5 rounded-2xl p-3.5">
              <label className="flex items-center gap-2 text-xs font-bold text-rose-400">
                <input
                  type="checkbox"
                  checked={deprecated}
                  onChange={(e) => setDeprecated(e.target.checked)}
                  className="h-4 w-4 accent-rose-500"
                />
                <Ban className="h-3.5 w-3.5" />
                Mark as Deprecated (blocks all public downloads)
              </label>
              {deprecated && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    value={deprecationReason}
                    onChange={(e) => setDeprecationReason(e.target.value)}
                    placeholder="Reason (e.g. Old brand logo)"
                    className="ic-input rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    value={replacementSlug}
                    onChange={(e) => setReplacementSlug(e.target.value)}
                    placeholder="Replacement slug (optional)"
                    className="ic-input rounded-xl px-3 py-2 font-mono text-xs"
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 py-3.5 text-xs font-extrabold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-500 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Save Icon (v1.0.0) to Server
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
