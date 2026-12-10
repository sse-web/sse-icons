"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  ExternalLink,
  FileUp,
  Layers,
  Loader2,
  PlusCircle,
  Sparkles,
  Zap,
} from "lucide-react";
import { AdminGate } from "@/components/AdminGate";
import {
  SearchableMultiCombobox,
  SearchableSelectCombobox,
} from "@/components/SearchableCombobox";
import { SvgPreview } from "@/components/SvgPreview";
import {
  DEFAULT_ICON_CATEGORIES,
  DEFAULT_ICON_COLLECTIONS,
  buildCanonicalSlug,
  buildQualifiedId,
  formatBytes,
  slugifyCollection,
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

function NewIconWizardInner() {
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [existingCollections, setExistingCollections] = useState<string[]>([]);
  const [existingCategories, setExistingCategories] = useState<string[]>([]);
  const [existingTags, setExistingTags] = useState<string[]>([]);

  // Step 1: SVG Source
  const [svgInput, setSvgInput] = useState("");

  // Step 2: SVGO v4 Optimization
  const [optEnabled, setOptEnabled] = useState(true);
  const [optPreset, setOptPreset] = useState<OptimizationPreset>("balanced");
  const [floatPrecision, setFloatPrecision] = useState<number>(2);
  const [removeDimensions, setRemoveDimensions] = useState(false);
  const [removeTitle, setRemoveTitle] = useState(false);
  const [convertToCurrentColor, setConvertToCurrentColor] = useState(false);
  const [optPreview, setOptPreview] = useState<OptPreview | null>(null);
  const [optimizing, setOptimizing] = useState(false);

  // Step 3: Collection, Metadata, Categories & Tags Comboboxes
  const [collection, setCollection] = useState("sse");
  const [name, setName] = useState("");
  const [shortId, setShortId] = useState("");
  const [shortIdTouched, setShortIdTouched] = useState(false);
  const [categories, setCategories] = useState<string[]>(["Developer"]);
  const [tags, setTags] = useState<string[]>([]);
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("Initial release");
  const [deprecated, setDeprecated] = useState(false);
  const [deprecationReason, setDeprecationReason] = useState("");
  const [replacementSlug, setReplacementSlug] = useState("");

  // Step 4: Publish state
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdIcon, setCreatedIcon] = useState<IconDetailAdmin | null>(null);

  // Fetch managed collections, categories & tags from server to populate comboboxes
  useEffect(() => {
    Promise.all([
      fetch("/api/admin/icons", { cache: "no-store", credentials: "include" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch("/api/categories", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch("/api/tags", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([iconsRes, catRes, tagRes]) => {
      if (Array.isArray(iconsRes?.collections)) {
        setExistingCollections(
          iconsRes.collections.map((c: { slug: string }) => c.slug)
        );
      }
      const catNames = Array.isArray(catRes?.categories)
        ? catRes.categories.map((c: { name: string }) => c.name)
        : Array.isArray(iconsRes?.categories)
          ? iconsRes.categories
          : [];
      setExistingCategories(catNames);
      const tagNames = Array.isArray(tagRes?.tags)
        ? tagRes.tags.map((t: { name: string }) => t.name)
        : Array.isArray(iconsRes?.popularTags)
          ? iconsRes.popularTags
          : [];
      setExistingTags(tagNames);
    });
  }, []);

  const collectionOptions = useMemo(() => {
    const map = new Map<string, { value: string; label: string }>();
    for (const c of DEFAULT_ICON_COLLECTIONS) {
      map.set(c.slug, { value: c.slug, label: c.label });
    }
    for (const c of existingCollections) {
      if (!map.has(c)) map.set(c, { value: c, label: `${c}:` });
    }
    if (collection && !map.has(collection)) {
      map.set(collection, { value: collection, label: `${collection}:` });
    }
    return Array.from(map.values());
  }, [existingCollections, collection]);

  const categoryOptions = useMemo(() => {
    const merged = Array.from(
      new Set([...DEFAULT_ICON_CATEGORIES, ...existingCategories])
    );
    return merged.map((c) => ({ value: c, label: c }));
  }, [existingCategories]);

  const tagOptions = useMemo(
    () => existingTags.map((t) => ({ value: t, label: t })),
    [existingTags]
  );

  const cleanCol = slugifyCollection(collection) || "sse";
  const cleanShortId = slugifyIconName(shortId || name);
  const previewQualifiedId = cleanShortId
    ? buildQualifiedId(cleanCol, cleanShortId)
    : `${cleanCol}:your-icon`;
  const previewSlug = cleanShortId
    ? buildCanonicalSlug(cleanCol, cleanShortId)
    : `${cleanCol}-your-icon`;

  function handleNameChange(val: string) {
    setName(val);
    if (!shortIdTouched) {
      setShortId(slugifyIconName(val));
    }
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
      const pretty = f.name
        .replace(/\.svg$/i, "")
        .replace(/[-_]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
      setName(pretty);
      if (!shortIdTouched) setShortId(slugifyIconName(f.name));
    }
  }

  async function runOptimizationPreview() {
    if (!svgInput.trim()) {
      setError("Add an SVG in Step 1 first.");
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

  async function handlePublish() {
    if (!svgInput.trim() || !name.trim()) {
      setError("SVG source and icon name are required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/icons", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          collection: cleanCol,
          shortId: cleanShortId,
          slug: previewSlug,
          description: description.trim(),
          categories: categories.length > 0 ? categories : ["Developer"],
          tags,
          url: websiteUrl.trim() || null,
          svg: svgInput,
          notes: notes.trim() || "Initial release",
          deprecated,
          deprecationReason: deprecated
            ? deprecationReason.trim() || null
            : null,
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
      setCreatedIcon(j.icon as IconDetailAdmin);
    } catch {
      setError("Network error while saving icon.");
    } finally {
      setSaving(false);
    }
  }

  function resetWizard() {
    setStep(1);
    setSvgInput("");
    setOptPreview(null);
    setName("");
    setShortId("");
    setShortIdTouched(false);
    setTags([]);
    setWebsiteUrl("");
    setDescription("");
    setNotes("Initial release");
    setDeprecated(false);
    setDeprecationReason("");
    setReplacementSlug("");
    setCreatedIcon(null);
    setError(null);
  }

  const previewSvg = optPreview?.optimizedSvg || svgInput;
  const hasValidSvg =
    svgInput.trim().includes("<svg") && svgInput.trim().includes("</svg>");

  const steps = [
    { num: 1 as const, label: "SVG Source" },
    { num: 2 as const, label: "Optimize" },
    { num: 3 as const, label: "Metadata & Tags" },
    { num: 4 as const, label: "Review & Publish" },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="ic-text-primary flex items-center gap-2 text-xl font-black sm:text-2xl">
            <PlusCircle className="h-5 w-5 text-indigo-400" />
            New SVG Icon Wizard
          </h1>
          <p className="ic-text-muted text-xs">
            Create an optimized, versioned SVG icon step by step — or{" "}
            <Link href="/import" className="font-bold text-indigo-400 hover:underline">
              bulk import from GitHub
            </Link>
            .
          </p>
        </div>

        <Link
          href="/admin"
          className="ic-inset ic-text-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold hover:border-indigo-500"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Manage Icons
        </Link>
      </div>

      {/* Stepper Bar */}
      <div className="ic-card rounded-2xl p-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {steps.map((s) => {
            const active = step === s.num;
            const done = step > s.num || Boolean(createdIcon);
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (!createdIcon) setStep(s.num);
                }}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                  active
                    ? "border-indigo-500 bg-indigo-500/15"
                    : done
                      ? "border-emerald-500/40 bg-emerald-500/10"
                      : "ic-inset opacity-75 hover:opacity-100"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                    done
                      ? "bg-emerald-500 text-zinc-950"
                      : active
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-700 text-slate-300"
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : s.num}
                </span>
                <div className="min-w-0">
                  <div className="ic-text-muted text-[9px] font-bold uppercase">
                    Step {s.num}
                  </div>
                  <div className="ic-text-primary truncate text-[11px] font-extrabold">
                    {s.label}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-400">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ==================== STEP 1: SVG UPLOAD / PASTE ==================== */}
      {step === 1 && (
        <section className="ic-card space-y-5 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-400">
                Step 1 of 4
              </div>
              <h2 className="ic-text-primary mt-0.5 text-lg font-black">
                Upload .SVG File or Paste SVG Markup
              </h2>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white shadow-md shadow-indigo-600/25 hover:bg-indigo-500"
            >
              <FileUp className="h-4 w-4" />
              Choose .SVG File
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
            value={svgInput}
            onChange={(e) => {
              setSvgInput(e.target.value);
              setOptPreview(null);
              setError(null);
            }}
            placeholder='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">...</svg>'
            className="ic-input w-full rounded-2xl p-4 font-mono text-xs leading-relaxed"
          />

          {hasValidSvg && (
            <div className="grid grid-cols-3 gap-3">
              <div className="ic-checker ic-divider flex h-28 flex-col items-center justify-center gap-1.5 rounded-2xl border p-3">
                <SvgPreview svg={svgInput} className="h-12 w-12" />
                <span className="ic-text-muted text-[9px] font-bold uppercase">
                  Checkerboard
                </span>
              </div>
              <div className="ic-divider flex h-28 flex-col items-center justify-center gap-1.5 rounded-2xl border bg-[#050811] p-3">
                <SvgPreview svg={svgInput} className="h-12 w-12" />
                <span className="text-[9px] font-bold uppercase text-slate-400">
                  Dark
                </span>
              </div>
              <div className="ic-divider flex h-28 flex-col items-center justify-center gap-1.5 rounded-2xl border bg-white p-3">
                <SvgPreview svg={svgInput} className="h-12 w-12" />
                <span className="text-[9px] font-bold uppercase text-slate-600">
                  Light
                </span>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!hasValidSvg}
              onClick={() => {
                setError(null);
                setStep(2);
                void runOptimizationPreview();
              }}
              className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-xs font-extrabold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 disabled:opacity-45"
            >
              Next: Optimize SVG
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* ==================== STEP 2: SVGO v4 OPTIMIZATION ==================== */}
      {step === 2 && (
        <section className="ic-card space-y-5 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                Step 2 of 4
              </div>
              <h2 className="ic-text-primary mt-0.5 text-lg font-black">
                Server-Side SVGO v4 Optimization
              </h2>
            </div>

            <label className="ic-inset ic-text-secondary inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold">
              <input
                type="checkbox"
                checked={optEnabled}
                onChange={(e) => {
                  setOptEnabled(e.target.checked);
                  setOptPreview(null);
                }}
                className="h-4 w-4 accent-emerald-500"
              />
              Enable SVGO v4
            </label>
          </div>

          {optEnabled && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(
                  [
                    {
                      id: "safe" as const,
                      title: "Safe",
                      desc: "Preserves IDs, groups & shapes.",
                    },
                    {
                      id: "balanced" as const,
                      title: "Balanced (Recommended)",
                      desc: "Multipass compression + reusePaths.",
                    },
                    {
                      id: "aggressive" as const,
                      title: "Aggressive",
                      desc: "Smallest bytes + strips dimensions.",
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
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      optPreset === p.id
                        ? "border-emerald-500 bg-emerald-500/15"
                        : "ic-inset hover:border-emerald-500/50"
                    }`}
                  >
                    <div className="ic-text-primary text-xs font-extrabold">
                      {p.title}
                    </div>
                    <p className="ic-text-muted mt-0.5 text-[11px]">{p.desc}</p>
                  </button>
                ))}
              </div>

              <div className="ic-inset space-y-3 rounded-2xl p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="ic-text-secondary font-semibold">
                    Coordinate Decimal Precision
                  </span>
                  <span className="font-mono font-bold text-indigo-400">
                    {floatPrecision}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  value={floatPrecision}
                  onChange={(e) => {
                    setFloatPrecision(Number(e.target.value));
                    setOptPreview(null);
                  }}
                  className="w-full accent-emerald-500"
                />
                <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
                  <label className="ic-text-secondary flex items-center gap-2 text-[11px]">
                    <input
                      type="checkbox"
                      checked={removeDimensions}
                      onChange={(e) => setRemoveDimensions(e.target.checked)}
                      className="h-4 w-4 accent-emerald-500"
                    />
                    Remove fixed width/height
                  </label>
                  <label className="ic-text-secondary flex items-center gap-2 text-[11px]">
                    <input
                      type="checkbox"
                      checked={removeTitle}
                      onChange={(e) => setRemoveTitle(e.target.checked)}
                      className="h-4 w-4 accent-emerald-500"
                    />
                    Remove &lt;title&gt;
                  </label>
                  <label className="ic-text-secondary flex items-center gap-2 text-[11px]">
                    <input
                      type="checkbox"
                      checked={convertToCurrentColor}
                      onChange={(e) =>
                        setConvertToCurrentColor(e.target.checked)
                      }
                      className="h-4 w-4 accent-emerald-500"
                    />
                    Convert to <code>currentColor</code>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Live Savings Result */}
          <div className="ic-inset flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <div className="ic-checker flex h-14 w-14 shrink-0 items-center justify-center rounded-xl p-2">
                <SvgPreview svg={previewSvg} className="h-full w-full" />
              </div>
              <div>
                {optPreview ? (
                  <>
                    <div className="text-sm font-black text-emerald-400">
                      Saved {optPreview.savedPercent}% ({formatBytes(optPreview.savedBytes)})
                    </div>
                    <div className="ic-text-muted font-mono text-[11px]">
                      {formatBytes(optPreview.originalBytes)} →{" "}
                      {formatBytes(optPreview.optimizedBytes)} · viewBox:{" "}
                      {optPreview.viewBox}
                    </div>
                  </>
                ) : (
                  <div className="ic-text-muted text-xs">
                    Click <strong>Run Preview</strong> to check exact byte savings.
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={optimizing}
              onClick={() => void runOptimizationPreview()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {optimizing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Zap className="h-3.5 w-3.5" />
              )}
              Run Preview
            </button>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="ic-inset ic-text-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-xs font-extrabold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500"
            >
              Next: Details &amp; Tags
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* ==================== STEP 3: COLLECTION, METADATA & COMBOBOXES ==================== */}
      {step === 3 && (
        <section className="ic-card space-y-5 rounded-3xl p-5 sm:p-6">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-400">
              Step 3 of 4
            </div>
            <h2 className="ic-text-primary mt-0.5 text-lg font-black">
              Collection Prefix, Categories &amp; Tags
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="ic-text-secondary mb-1.5 flex items-center gap-1.5 text-xs font-bold">
                <Layers className="h-3.5 w-3.5 text-indigo-400" />
                Collection / Prefix (e.g. vscode, material-ui) *
              </label>
              <SearchableSelectCombobox
                value={collection}
                options={collectionOptions}
                allowCreate
                createLabelPrefix="New prefix"
                searchPlaceholder="Pick or type prefix (vscode, material-ui...)"
                onChange={(v) => setCollection(slugifyCollection(v) || "sse")}
              />
            </div>

            <div>
              <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
                Icon / Logo Name *
              </label>
              <input
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. TypeScript, Android, Adobe XD"
                className="ic-input w-full rounded-xl px-3.5 py-2.5 text-xs"
              />
            </div>

            <div>
              <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
                Short ID (auto-generated) *
              </label>
              <input
                value={shortId}
                onChange={(e) => {
                  setShortIdTouched(true);
                  setShortId(slugifyIconName(e.target.value));
                }}
                placeholder="typescript"
                className="ic-input w-full rounded-xl px-3.5 py-2.5 font-mono text-xs"
              />
            </div>

            <div className="ic-inset flex flex-col justify-center rounded-xl px-3.5 py-2">
              <div className="ic-text-muted text-[10px] font-bold uppercase">
                Live Identifier &amp; URL Slug
              </div>
              <div className="mt-0.5 truncate font-mono text-xs font-black text-indigo-400">
                {previewQualifiedId}
              </div>
              <div className="ic-text-muted truncate font-mono text-[10px]">
                /icons/{previewSlug}
              </div>
            </div>
          </div>

          {/* Custom Multi-Select Categories Combobox */}
          <div>
            <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
              Categories (multi-select or create custom) *
            </label>
            <SearchableMultiCombobox
              values={categories}
              options={categoryOptions}
              placeholder="Select categories (AI, Backend, Design, DevOps...)"
              searchPlaceholder="Search or add new category..."
              onChange={setCategories}
            />
          </div>

          {/* Custom Multi-Select Tags Combobox */}
          <div>
            <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
              Tags / Keywords (searchable dropdown + create new)
            </label>
            <SearchableMultiCombobox
              values={tags}
              options={tagOptions}
              prefix="#"
              placeholder="Select existing tags or type new keywords..."
              searchPlaceholder="Search or add tag (press Enter)..."
              onChange={(next) =>
                setTags(next.map((t) => t.toLowerCase()))
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
                Official Website URL (optional)
              </label>
              <input
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://..."
                className="ic-input w-full rounded-xl px-3.5 py-2.5 font-mono text-xs"
              />
            </div>

            <div>
              <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
                Initial Version Note (v1.0.0)
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="ic-input w-full rounded-xl px-3.5 py-2.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
              Description (optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short usage guidance for this icon..."
              className="ic-input w-full rounded-xl px-3.5 py-2 text-xs"
            />
          </div>

          {/* Deprecation Option */}
          <div className="ic-inset space-y-2.5 rounded-2xl p-3.5">
            <label className="flex items-center gap-2 text-xs font-bold text-rose-400">
              <input
                type="checkbox"
                checked={deprecated}
                onChange={(e) => setDeprecated(e.target.checked)}
                className="h-4 w-4 accent-rose-500"
              />
              <Ban className="h-3.5 w-3.5" />
              Mark as Deprecated immediately (blocks all downloads)
            </label>
            {deprecated && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  value={deprecationReason}
                  onChange={(e) => setDeprecationReason(e.target.value)}
                  placeholder="Reason..."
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

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="ic-inset ic-text-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <button
              type="button"
              disabled={!name.trim() || !cleanShortId}
              onClick={() => setStep(4)}
              className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-xs font-extrabold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 disabled:opacity-45"
            >
              Next: Review &amp; Publish
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* ==================== STEP 4: REVIEW & PUBLISH ==================== */}
      {step === 4 && (
        <section className="ic-card space-y-5 rounded-3xl p-5 sm:p-6">
          {createdIcon ? (
            <div className="space-y-5 py-4 text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3">
                <SvgPreview svg={createdIcon.svg} className="h-full w-full" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-extrabold text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Published v{createdIcon.currentVersion} to Server!
                </div>
                <h2 className="ic-text-primary mt-2 text-xl font-black">
                  {createdIcon.name}
                </h2>
                <p className="ic-text-muted mt-1 font-mono text-xs">
                  {createdIcon.qualifiedId} · {formatBytes(createdIcon.optimizedBytes)} (-
                  {createdIcon.savedPercent}%)
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <Link
                  href={`/icons/${encodeURIComponent(createdIcon.slug)}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-500"
                >
                  View on /icons
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={resetWizard}
                  className="ic-inset ic-text-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold hover:border-indigo-500"
                >
                  <PlusCircle className="h-3.5 w-3.5 text-indigo-400" />
                  Create Another Icon
                </button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                  Step 4 of 4
                </div>
                <h2 className="ic-text-primary mt-0.5 text-lg font-black">
                  Review &amp; Publish to MongoDB Server
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <div className="ic-checker ic-divider flex h-44 items-center justify-center rounded-2xl border p-6 sm:col-span-4">
                  <SvgPreview svg={previewSvg} className="h-24 w-24" />
                </div>

                <div className="ic-inset space-y-2 rounded-2xl p-4 text-xs sm:col-span-8">
                  <div className="flex justify-between gap-2">
                    <span className="ic-text-muted">Name</span>
                    <span className="ic-text-primary font-bold">{name}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="ic-text-muted">Qualified ID</span>
                    <code className="font-mono font-bold text-indigo-400">
                      {previewQualifiedId}
                    </code>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="ic-text-muted">Route Slug</span>
                    <code className="ic-text-secondary font-mono">
                      /icons/{previewSlug}
                    </code>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="ic-text-muted">Categories</span>
                    <span className="ic-text-primary font-semibold">
                      {(categories.length > 0 ? categories : ["Developer"]).join(", ")}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="ic-text-muted">Tags</span>
                    <span className="ic-text-secondary font-mono">
                      {tags.length > 0 ? tags.map((t) => `#${t}`).join(" ") : "None"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="ic-text-muted">SVGO Optimization</span>
                    <span className="font-bold text-emerald-400">
                      {optEnabled ? `${optPreset.toUpperCase()} (precision ${floatPrecision})` : "Sanitize Only"}
                    </span>
                  </div>
                  {deprecated && (
                    <div className="flex justify-between gap-2">
                      <span className="ic-text-muted">Status</span>
                      <span className="font-bold text-rose-400">
                        Deprecated (Downloads Blocked)
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="ic-inset ic-text-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handlePublish()}
                  className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-xs font-extrabold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-500 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Publish {previewQualifiedId} (v1.0.0)
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}

export default function NewIconPage() {
  return (
    <AdminGate nextPath="/new">
      <NewIconWizardInner />
    </AdminGate>
  );
}
