"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CloudDownload,
  Code2,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Layers,
  Loader2,
  Play,
  Search,
  Sparkles,
  Square,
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
  buildQualifiedId,
  slugifyCollection,
  slugifyIconName,
} from "@/lib/constants";
import { resolveSvgUrl } from "@/lib/metadata-parser";
import type {
  ImportFieldMapping,
  OptimizationPreset,
  TaxonomyItem,
} from "@/lib/types";

interface MappedPreviewRow {
  index: number;
  shortId: string;
  qualifiedId: string;
  name: string;
  svgUrl: string;
  inlineSvg: string;
  categories: string[];
  tags: string[];
  url: string | null;
  description: string;
}

function toStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val.map((x) => String(x || "").trim()).filter(Boolean);
  }
  if (typeof val === "string" && val.trim()) {
    return val
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function BulkImportWizardInner() {
  const cancelRef = useRef(false);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [sourceMode, setSourceMode] = useState<
    "metadata_url" | "github_dir" | "paste"
  >("metadata_url");

  // Managed categories/tags from server
  const [serverCategories, setServerCategories] = useState<string[]>([]);
  const [serverTags, setServerTags] = useState<string[]>([]);

  // Step 1: Source inputs
  const [metadataUrl, setMetadataUrl] = useState("");
  const [iconsDirUrl, setIconsDirUrl] = useState("");
  const [rawText, setRawText] = useState("");
  const [inspecting, setInspecting] = useState(false);

  // Inspected payload
  const [rawRecords, setRawRecords] = useState<Array<Record<string, unknown>>>([]);
  const [detectedFields, setDetectedFields] = useState<string[]>([]);
  const [sampleSvgPreview, setSampleSvgPreview] = useState<string | null>(null);

  // Step 2: Field Mapper + Collection Prefix Settings
  const [mapping, setMapping] = useState<ImportFieldMapping>({
    idField: "",
    nameField: "",
    pathField: "",
    svgField: "",
    categoriesField: "",
    tagsField: "",
    urlField: "",
    descriptionField: "",
  });
  const [showOptionalFields, setShowOptionalFields] = useState(false);
  const [collection, setCollection] = useState("developer-icons");
  const [svgBaseUrl, setSvgBaseUrl] = useState("");
  const [stripIdPrefix, setStripIdPrefix] = useState("");
  const [defaultCategory, setDefaultCategory] = useState("Developer");
  const [extraTags, setExtraTags] = useState<string[]>([]);

  // Step 3: Filter, Select & Optimization Config
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(
    () => new Set()
  );
  const [previewFilter, setPreviewFilter] = useState("");
  const [optPreset, setOptPreset] = useState<OptimizationPreset>("balanced");
  const [conflictPolicy, setConflictPolicy] = useState<
    "skip" | "patch" | "minor" | "major" | "metadata_only"
  >("skip");

  // Step 4: Live Batched Import Execution
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({
    done: 0,
    total: 0,
    created: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
  });
  const [importLogs, setImportLogs] = useState<
    Array<{ qualifiedId: string; status: string; message: string }>
  >([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/categories", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch("/api/tags", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([catData, tagData]) => {
      if (Array.isArray(catData?.categories)) {
        setServerCategories(
          (catData.categories as TaxonomyItem[]).map((c) => c.name)
        );
      }
      if (Array.isArray(tagData?.tags)) {
        setServerTags((tagData.tags as TaxonomyItem[]).map((t) => t.name));
      }
    });
  }, []);

  function applyDeveloperIconsPreset() {
    setSourceMode("metadata_url");
    setMetadataUrl(
      "https://github.com/xandemon/developer-icons/blob/main/lib/iconsData.ts"
    );
    setIconsDirUrl(
      "https://github.com/xandemon/developer-icons/tree/main/icons"
    );
    setCollection("developer-icons");
    setStripIdPrefix("");
    setError(null);
  }

  function applyVsCodePreset() {
    setSourceMode("github_dir");
    setIconsDirUrl(
      "https://github.com/vscode-icons/vscode-icons/tree/master/icons"
    );
    setMetadataUrl("");
    setCollection("vscode");
    setStripIdPrefix("file_type_");
    setError(null);
  }

  async function handleInspect() {
    setInspecting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/import/inspect", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: sourceMode,
          metadataUrl: metadataUrl.trim(),
          iconsDirUrl: iconsDirUrl.trim(),
          rawText,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        setError(j.error || "Could not inspect import source.");
        return;
      }

      const recs = (j.records || []) as Array<Record<string, unknown>>;
      setRawRecords(recs);
      setDetectedFields((j.fields || []) as string[]);
      setMapping(j.suggestedMapping as ImportFieldMapping);
      if (j.inferredBaseUrl) setSvgBaseUrl(String(j.inferredBaseUrl));
      if (j.suggestedCollection && !collection) {
        setCollection(String(j.suggestedCollection));
      }
      setSampleSvgPreview(j.sampleSvgPreview || null);
      setSelectedIndices(new Set(recs.map((_r, idx) => idx)));
      setStep(2);
    } catch {
      setError("Network error while inspecting source.");
    } finally {
      setInspecting(false);
    }
  }

  const fieldOptions = useMemo(
    () => [
      { value: "", label: "— Skip —" },
      ...detectedFields.map((f) => ({ value: f, label: f })),
    ],
    [detectedFields]
  );

  const collectionOptions = useMemo(() => {
    const map = new Map<string, { value: string; label: string }>();
    for (const c of DEFAULT_ICON_COLLECTIONS) {
      map.set(c.slug, { value: c.slug, label: c.label });
    }
    if (collection && !map.has(collection)) {
      map.set(collection, { value: collection, label: `${collection}:` });
    }
    return Array.from(map.values());
  }, [collection]);

  const categoryOptions = useMemo(() => {
    const merged = Array.from(
      new Set([...DEFAULT_ICON_CATEGORIES, ...serverCategories])
    );
    return merged.map((c) => ({ value: c, label: c }));
  }, [serverCategories]);

  const tagOptions = useMemo(
    () => serverTags.map((t) => ({ value: t, label: t })),
    [serverTags]
  );

  const mappedRows = useMemo<MappedPreviewRow[]>(() => {
    const cleanCol = slugifyCollection(collection) || "sse";
    const stripPref = stripIdPrefix.trim().toLowerCase();

    return rawRecords.map((rec, index) => {
      const rawId = mapping.idField ? String(rec[mapping.idField] ?? "") : "";
      const rawName = mapping.nameField
        ? String(rec[mapping.nameField] ?? "")
        : "";
      const rawPath = mapping.pathField
        ? String(rec[mapping.pathField] ?? "")
        : "";
      const rawInlineSvg = mapping.svgField
        ? String(rec[mapping.svgField] ?? "")
        : "";

      let baseId =
        rawId || rawName || rawPath.split("/").pop() || `icon-${index + 1}`;
      if (stripPref && baseId.toLowerCase().startsWith(stripPref)) {
        baseId = baseId.slice(stripPref.length);
      }
      const shortId = slugifyIconName(baseId) || `icon-${index + 1}`;
      const displayName =
        rawName.trim() ||
        shortId
          .replace(/-/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());

      const cats = mapping.categoriesField
        ? toStringArray(rec[mapping.categoriesField])
        : [];
      const rowTags = mapping.tagsField
        ? toStringArray(rec[mapping.tagsField]).map((t) => t.toLowerCase())
        : [];
      const mergedTags = Array.from(
        new Set([...rowTags, ...extraTags.map((t) => t.toLowerCase())])
      );

      const urlVal = mapping.urlField
        ? String(rec[mapping.urlField] ?? "").trim()
        : "";
      const descVal = mapping.descriptionField
        ? String(rec[mapping.descriptionField] ?? "").trim()
        : "";

      return {
        index,
        shortId,
        qualifiedId: buildQualifiedId(cleanCol, shortId),
        name: displayName,
        svgUrl: rawPath ? resolveSvgUrl(svgBaseUrl, rawPath) : "",
        inlineSvg: rawInlineSvg.includes("<svg") ? rawInlineSvg : "",
        categories: cats.length > 0 ? cats : [defaultCategory || "Developer"],
        tags: mergedTags,
        url: /^https?:\/\//i.test(urlVal) ? urlVal : null,
        description: descVal,
      };
    });
  }, [
    rawRecords,
    mapping,
    collection,
    svgBaseUrl,
    stripIdPrefix,
    defaultCategory,
    extraTags,
  ]);

  const filteredRows = useMemo(() => {
    const q = previewFilter.trim().toLowerCase();
    if (!q) return mappedRows;
    return mappedRows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.qualifiedId.toLowerCase().includes(q) ||
        r.categories.some((c) => c.toLowerCase().includes(q)) ||
        r.tags.some((t) => t.includes(q))
    );
  }, [mappedRows, previewFilter]);

  const chosenRows = useMemo(
    () => mappedRows.filter((r) => selectedIndices.has(r.index)),
    [mappedRows, selectedIndices]
  );

  async function runBatchedImport() {
    if (chosenRows.length === 0 || importing) return;
    setStep(4);
    setImporting(true);
    cancelRef.current = false;
    setError(null);
    setImportLogs([]);

    const total = chosenRows.length;
    let done = 0;
    let created = 0;
    let updated = 0;
    let skipped = 0;
    let failed = 0;
    setImportProgress({
      done: 0,
      total,
      created: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
    });

    const BATCH_SIZE = 10;
    const cleanCol = slugifyCollection(collection) || "sse";

    try {
      for (let i = 0; i < chosenRows.length; i += BATCH_SIZE) {
        if (cancelRef.current) break;
        const batch = chosenRows.slice(i, i + BATCH_SIZE);

        const res = await fetch("/api/admin/import/batch", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            collection: cleanCol,
            conflictPolicy,
            optimization: { enabled: true, preset: optPreset },
            items: batch.map((r) => ({
              shortId: r.shortId,
              name: r.name,
              svgUrl: r.svgUrl,
              inlineSvg: r.inlineSvg,
              categories: r.categories,
              tags: r.tags,
              url: r.url,
              description: r.description,
            })),
          }),
        });

        const j = await res.json();
        if (!res.ok) {
          throw new Error(j.error || `Batch failed (HTTP ${res.status})`);
        }

        const results = (j.results || []) as Array<{
          qualifiedId: string;
          status: "created" | "updated" | "skipped" | "failed";
          message: string;
        }>;

        for (const r of results) {
          done += 1;
          if (r.status === "created") created += 1;
          else if (r.status === "updated") updated += 1;
          else if (r.status === "skipped") skipped += 1;
          else failed += 1;
        }

        setImportProgress({ done, total, created, updated, skipped, failed });
        setImportLogs((prev) => [...results.reverse(), ...prev].slice(0, 120));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Batch import failed.");
    } finally {
      setImporting(false);
    }
  }

  const steps = [
    { num: 1 as const, label: "Source" },
    { num: 2 as const, label: "Map" },
    { num: 3 as const, label: "Select" },
    { num: 4 as const, label: "Import" },
  ];

  const firstMapped = mappedRows[0];

  const coreMappingRows = [
    { key: "idField" as const, label: "Icon ID *" },
    { key: "nameField" as const, label: "Display Name *" },
    { key: "pathField" as const, label: "SVG Path / URL" },
    { key: "categoriesField" as const, label: "Categories" },
    { key: "tagsField" as const, label: "Tags / Keywords" },
  ];

  const optionalMappingRows = [
    { key: "urlField" as const, label: "Website URL" },
    { key: "descriptionField" as const, label: "Description" },
    { key: "svgField" as const, label: "Inline SVG" },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
            <CloudDownload className="h-5 w-5 text-indigo-400" />
            Bulk Importer
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Import &amp; SVGO-optimize icon libraries from GitHub, TS, or JSON.
          </p>
        </div>

        {/* Sleek Horizontal Step Indicator */}
        <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/70 p-1">
          {steps.map((s) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                disabled={s.num > 1 && rawRecords.length === 0}
                onClick={() => setStep(s.num)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition disabled:opacity-40 ${
                  active
                    ? "bg-indigo-600 text-white"
                    : done
                      ? "text-emerald-400 hover:bg-slate-800/70"
                      : "text-slate-400 hover:text-white"
                }`}
              >
                <span className="font-mono">{done ? "✓" : s.num}</span>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* ==================== STEP 1: CHOOSE SOURCE ==================== */}
      {step === 1 && (
        <section className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-white">
              1. Connect Source
            </h2>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={applyDeveloperIconsPreset}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-400 hover:border-indigo-500"
              >
                <Sparkles className="h-3 w-3" />
                developer-icons
              </button>
              <button
                type="button"
                onClick={applyVsCodePreset}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-400 hover:border-emerald-500"
              >
                <FolderGit2 className="h-3 w-3" />
                vscode-icons
              </button>
            </div>
          </div>

          {/* Clean Segmented Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-2xl border border-slate-800 bg-slate-950 p-1">
            {(
              [
                { id: "metadata_url" as const, icon: GitBranch, label: "Data + Dir" },
                { id: "github_dir" as const, icon: FolderGit2, label: "GitHub Dir" },
                { id: "paste" as const, icon: Code2, label: "Paste TS/JSON" },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSourceMode(m.id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                    sourceMode === m.id
                      ? "bg-indigo-600 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}
          </div>

          {sourceMode === "metadata_url" && (
            <div className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Metadata File URL (`.ts`, `.js`, or `.json`) *
                </label>
                <input
                  value={metadataUrl}
                  onChange={(e) => setMetadataUrl(e.target.value)}
                  placeholder="https://github.com/xandemon/developer-icons/blob/main/lib/iconsData.ts"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Icons Directory URL
                </label>
                <input
                  value={iconsDirUrl}
                  onChange={(e) => setIconsDirUrl(e.target.value)}
                  placeholder="https://github.com/xandemon/developer-icons/tree/main/icons"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {sourceMode === "github_dir" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                GitHub SVG Directory URL *
              </label>
              <input
                value={iconsDirUrl}
                onChange={(e) => setIconsDirUrl(e.target.value)}
                placeholder="https://github.com/vscode-icons/vscode-icons/tree/master/icons"
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
              />
              <p className="mt-1.5 text-[11px] text-slate-400">
                Scans every `.svg` file inside that folder automatically.
              </p>
            </div>
          )}

          {sourceMode === "paste" && (
            <div className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Paste TypeScript or JSON Array *
                </label>
                <textarea
                  rows={7}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder='export const iconsData = [{ id: "xd", name: "Adobe XD", path: "icons/xd.svg", categories: ["Design"] }];'
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Icons Base Directory URL (for relative `path` fields)
                </label>
                <input
                  value={iconsDirUrl}
                  onChange={(e) => setIconsDirUrl(e.target.value)}
                  placeholder="https://github.com/xandemon/developer-icons/tree/main/icons"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end border-t border-slate-800/80 pt-4">
            <button
              type="button"
              disabled={inspecting}
              onClick={() => void handleInspect()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-600/25 hover:bg-indigo-500 disabled:opacity-50"
            >
              {inspecting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Inspect Source
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* ==================== STEP 2: CLEAN, FLAT FIELD MAPPER ==================== */}
      {step === 2 && (
        <section className="divide-y divide-slate-800/80 rounded-3xl border border-slate-800 bg-slate-900/70">
          {/* Section A: Pack & Source Settings (Clean flat grid, NO nested cards!) */}
          <div className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-white">
                2. Pack &amp; Field Mapping
              </h2>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                {rawRecords.length} icons · {detectedFields.length} fields
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <Layers className="h-3.5 w-3.5 text-indigo-400" />
                  Collection Prefix *
                </label>
                <SearchableSelectCombobox
                  value={collection}
                  options={collectionOptions}
                  allowCreate
                  createLabelPrefix="New prefix"
                  searchPlaceholder="vscode, material-ui..."
                  onChange={(v) => setCollection(slugifyCollection(v) || "sse")}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Fallback Category
                </label>
                <SearchableSelectCombobox
                  value={defaultCategory}
                  options={categoryOptions}
                  allowCreate
                  searchPlaceholder="Choose category..."
                  onChange={setDefaultCategory}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Raw SVG Base URL
                </label>
                <input
                  value={svgBaseUrl}
                  onChange={(e) => setSvgBaseUrl(e.target.value)}
                  placeholder="https://raw.githubusercontent.com/owner/repo/main"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Strip Filename Prefix (optional)
                </label>
                <input
                  value={stripIdPrefix}
                  onChange={(e) => setStripIdPrefix(e.target.value)}
                  placeholder="e.g. file_type_"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Extra Global Tags (applied to all imported icons)
                </label>
                <SearchableMultiCombobox
                  values={extraTags}
                  options={tagOptions}
                  prefix="#"
                  placeholder="Optional tags to add to every icon..."
                  searchPlaceholder="Search or type tag..."
                  onChange={(next) =>
                    setExtraTags(next.map((t) => t.toLowerCase()))
                  }
                />
              </div>
            </div>
          </div>

          {/* Section B: Compact Key-Value Field Mapping Rows (No bulky inner boxes!) */}
          <div className="space-y-3 p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Field Mapping
              </h3>
              <span className="text-[11px] text-slate-500">
                SSE Icons ← Source Key
              </span>
            </div>

            <div className="space-y-2.5">
              {coreMappingRows.map((row) => (
                <div
                  key={row.key}
                  className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-12 sm:gap-3"
                >
                  <label className="text-xs font-semibold text-slate-300 sm:col-span-4">
                    {row.label}
                  </label>
                  <div className="sm:col-span-8">
                    <SearchableSelectCombobox
                      value={mapping[row.key]}
                      options={fieldOptions}
                      placeholder="— Skip —"
                      searchPlaceholder="Select field..."
                      onChange={(val) =>
                        setMapping((prev) => ({ ...prev, [row.key]: val }))
                      }
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Collapsible Optional Fields */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowOptionalFields((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:underline"
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    showOptionalFields ? "rotate-180" : ""
                  }`}
                />
                {showOptionalFields ? "Hide" : "Show"} optional fields (URL,
                Description, Inline SVG)
              </button>

              {showOptionalFields && (
                <div className="mt-3 space-y-2.5">
                  {optionalMappingRows.map((row) => (
                    <div
                      key={row.key}
                      className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-12 sm:gap-3"
                    >
                      <label className="text-xs font-semibold text-slate-400 sm:col-span-4">
                        {row.label}
                      </label>
                      <div className="sm:col-span-8">
                        <SearchableSelectCombobox
                          value={mapping[row.key]}
                          options={fieldOptions}
                          placeholder="— Skip —"
                          searchPlaceholder="Select field..."
                          onChange={(val) =>
                            setMapping((prev) => ({ ...prev, [row.key]: val }))
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Section C: Crisp Live Row #1 Preview + Clean Footer Buttons */}
          <div className="space-y-4 p-5 sm:p-6">
            {firstMapped && (
              <div className="flex items-center gap-3.5 rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5">
                {sampleSvgPreview && (
                  <div className="ic-checker flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-800 p-2">
                    <SvgPreview svg={sampleSvgPreview} className="h-full w-full" />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white">
                      {firstMapped.name}
                    </span>
                    <code className="rounded bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-300">
                      {firstMapped.qualifiedId}
                    </code>
                  </div>
                  <div className="truncate font-mono text-[10px] text-slate-400">
                    {firstMapped.svgUrl || "(inline SVG)"}
                  </div>
                  <div className="truncate text-[10px] text-slate-400">
                    {firstMapped.categories.join(", ")}
                    {firstMapped.tags.length > 0
                      ? ` · ${firstMapped.tags.slice(0, 4).map((t) => `#${t}`).join(" ")}`
                      : ""}
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-600/25 hover:bg-indigo-500"
              >
                Continue
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ==================== STEP 3: SELECT & SVGO CONFIG ==================== */}
      {step === 3 && (
        <section className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">
                3. Select Icons ({chosenRows.length} / {mappedRows.length})
              </h2>
              <p className="text-xs text-slate-400">
                Choose icons to optimize and save into{" "}
                <code className="text-indigo-400">
                  {slugifyCollection(collection) || "sse"}:
                </code>
              </p>
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setSelectedIndices(new Set(filteredRows.map((r) => r.index)))
                }
                className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-indigo-500"
              >
                Select All ({filteredRows.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedIndices(new Set())}
                className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-rose-300"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                SVGO v4 Optimization
              </label>
              <SearchableSelectCombobox
                value={optPreset}
                options={[
                  { value: "balanced", label: "Balanced (Recommended)" },
                  { value: "aggressive", label: "Aggressive (Smallest bytes)" },
                  { value: "safe", label: "Safe (Preserves IDs & paths)" },
                ]}
                onChange={(v) => setOptPreset(v as OptimizationPreset)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Existing Icon Handling
              </label>
              <SearchableSelectCombobox
                value={conflictPolicy}
                options={[
                  { value: "skip", label: "Skip Existing" },
                  { value: "metadata_only", label: "Update Metadata Only" },
                  { value: "patch", label: "New Patch Version (+0.0.1)" },
                  { value: "minor", label: "New Minor Version (+0.1.0)" },
                  { value: "major", label: "New Major Version (+1.0.0)" },
                ]}
                onChange={(v) =>
                  setConflictPolicy(
                    v as "skip" | "patch" | "minor" | "major" | "metadata_only"
                  )
                }
              />
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              value={previewFilter}
              onChange={(e) => setPreviewFilter(e.target.value)}
              placeholder="Filter icons by name, prefix, category, tag..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pl-8 pr-3 text-xs text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="max-h-72 divide-y divide-slate-800/80 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950/70">
            {filteredRows.slice(0, 300).map((row) => {
              const checked = selectedIndices.has(row.index);
              return (
                <button
                  key={row.index}
                  type="button"
                  onClick={() =>
                    setSelectedIndices((prev) => {
                      const next = new Set(prev);
                      if (next.has(row.index)) next.delete(row.index);
                      else next.add(row.index);
                      return next;
                    })
                  }
                  className={`flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs transition hover:bg-slate-800/50 ${
                    checked ? "bg-indigo-500/10" : ""
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      checked
                        ? "border-indigo-500 bg-indigo-600 text-white"
                        : "border-slate-600"
                    }`}
                  >
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-white">
                        {row.name}
                      </span>
                      <code className="font-mono text-[10px] text-indigo-400">
                        {row.qualifiedId}
                      </code>
                    </div>
                    <div className="truncate text-[10px] text-slate-400">
                      {row.categories.join(", ")}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-4">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-xs font-semibold text-slate-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            <button
              type="button"
              disabled={chosenRows.length === 0}
              onClick={() => void runBatchedImport()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/25 hover:bg-emerald-500 disabled:opacity-45"
            >
              <Play className="h-3.5 w-3.5" />
              Import ({chosenRows.length})
            </button>
          </div>
        </section>
      )}

      {/* ==================== STEP 4: LIVE BATCHED PROGRESS ==================== */}
      {step === 4 && (
        <section className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">
                {importing
                  ? `Importing (${importProgress.done}/${importProgress.total})...`
                  : "Import Complete"}
              </h2>
            </div>

            {importing ? (
              <button
                type="button"
                onClick={() => {
                  cancelRef.current = true;
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-300"
              >
                <Square className="h-3.5 w-3.5" />
                Stop
              </button>
            ) : (
              <Link
                href={`/icons?collection=${encodeURIComponent(
                  slugifyCollection(collection) || "sse"
                )}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500"
              >
                View Pack
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          <div className="space-y-3">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-indigo-500 transition-all"
                style={{
                  width: `${Math.round(
                    (importProgress.done / Math.max(1, importProgress.total)) *
                      100
                  )}%`,
                }}
              />
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                <div className="text-base font-black text-emerald-400">
                  {importProgress.created}
                </div>
                <div className="text-[9px] font-bold uppercase text-slate-400">
                  Created
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                <div className="text-base font-black text-indigo-400">
                  {importProgress.updated}
                </div>
                <div className="text-[9px] font-bold uppercase text-slate-400">
                  Updated
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                <div className="text-base font-black text-amber-400">
                  {importProgress.skipped}
                </div>
                <div className="text-[9px] font-bold uppercase text-slate-400">
                  Skipped
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                <div className="text-base font-black text-rose-400">
                  {importProgress.failed}
                </div>
                <div className="text-[9px] font-bold uppercase text-slate-400">
                  Failed
                </div>
              </div>
            </div>
          </div>

          <div className="max-h-64 divide-y divide-slate-800/80 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950/70 font-mono text-[11px]">
            {importLogs.map((entry, idx) => (
              <div
                key={`${entry.qualifiedId}-${idx}`}
                className="flex items-center justify-between gap-2 px-3 py-2"
              >
                <span className="truncate font-semibold text-white">
                  {entry.qualifiedId}
                </span>
                <span
                  className={`shrink-0 ${
                    entry.status === "created"
                      ? "text-emerald-400"
                      : entry.status === "updated"
                        ? "text-indigo-400"
                        : entry.status === "skipped"
                          ? "text-amber-400"
                          : "text-rose-400"
                  }`}
                >
                  {entry.status.toUpperCase()} · {entry.message}
                </span>
              </div>
            ))}
          </div>

          {!importing && (
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              Done ({importProgress.done}/{importProgress.total}).
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default function BulkImportPage() {
  return (
    <AdminGate nextPath="/import">
      <BulkImportWizardInner />
    </AdminGate>
  );
}
