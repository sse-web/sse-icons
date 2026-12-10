"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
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
import type { ImportFieldMapping, OptimizationPreset } from "@/lib/types";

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
      { value: "", label: "— None / Skip —" },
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

  const categoryOptions = useMemo(
    () => DEFAULT_ICON_CATEGORIES.map((c) => ({ value: c, label: c })),
    []
  );

  // Transform all rawRecords using the admin's live field mapping!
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

      let baseId = rawId || rawName || rawPath.split("/").pop() || `icon-${index + 1}`;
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

      const urlVal = mapping.urlField ? String(rec[mapping.urlField] ?? "").trim() : "";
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
    setImportProgress({ done: 0, total, created: 0, updated: 0, skipped: 0, failed: 0 });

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
            optimization: {
              enabled: true,
              preset: optPreset,
            },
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
    { num: 2 as const, label: "Field Mapper" },
    { num: 3 as const, label: "Filter & SVGO" },
    { num: 4 as const, label: "Import Progress" },
  ];

  const firstMapped = mappedRows[0];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="ic-text-primary flex items-center gap-2 text-xl font-black sm:text-2xl">
            <CloudDownload className="h-5 w-5 text-emerald-400" />
            GitHub &amp; Multi-Library Bulk Importer
          </h1>
          <p className="ic-text-muted text-xs">
            Map fields from any GitHub repo (<code>developer-icons</code>,{" "}
            <code>vscode</code>, <code>material-ui</code>, JSON/TS files) and
            SVGO-optimize on the server.
          </p>
        </div>
        <Link
          href="/admin"
          className="ic-inset ic-text-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold hover:border-indigo-500"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Admin
        </Link>
      </div>

      {/* Stepper */}
      <div className="ic-card rounded-2xl p-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {steps.map((s) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                disabled={s.num > 1 && rawRecords.length === 0}
                onClick={() => setStep(s.num)}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition disabled:opacity-45 ${
                  active
                    ? "border-indigo-500 bg-indigo-500/15"
                    : done
                      ? "border-emerald-500/40 bg-emerald-500/10"
                      : "ic-inset"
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

      {/* ==================== STEP 1: CHOOSE SOURCE ==================== */}
      {step === 1 && (
        <section className="ic-card space-y-5 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-400">
                Step 1 of 4
              </div>
              <h2 className="ic-text-primary mt-0.5 text-lg font-black">
                Connect Icon Library Source
              </h2>
            </div>

            {/* 1-Click Presets */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={applyDeveloperIconsPreset}
                className="ic-inset inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold text-indigo-400 hover:border-indigo-500"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Preset: developer-icons
              </button>
              <button
                type="button"
                onClick={applyVsCodePreset}
                className="ic-inset inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold text-emerald-400 hover:border-emerald-500"
              >
                <FolderGit2 className="h-3.5 w-3.5" />
                Preset: vscode-icons Folder
              </button>
            </div>
          </div>

          {/* 3 Source Modes */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {(
              [
                {
                  id: "metadata_url" as const,
                  icon: GitBranch,
                  title: "GitHub Data File + Icons Dir",
                  desc: "e.g. iconsData.ts / JSON + icons/ folder",
                },
                {
                  id: "github_dir" as const,
                  icon: FolderGit2,
                  title: "GitHub SVG Folder Only",
                  desc: "Scan all .svg files in any repo (vscode, material-ui)",
                },
                {
                  id: "paste" as const,
                  icon: Code2,
                  title: "Paste JSON / TS Array",
                  desc: "Paste export const iconsData = [...] directly",
                },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSourceMode(m.id)}
                  className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-left transition ${
                    sourceMode === m.id
                      ? "border-indigo-500 bg-indigo-500/15"
                      : "ic-inset hover:border-indigo-500/50"
                  }`}
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                  <div>
                    <div className="ic-text-primary text-xs font-extrabold">
                      {m.title}
                    </div>
                    <div className="ic-text-muted mt-0.5 text-[10px]">
                      {m.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {sourceMode === "metadata_url" && (
            <div className="space-y-4">
              <div>
                <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
                  Metadata File URL (GitHub `.ts` / `.js` / `.json` or Raw URL) *
                </label>
                <input
                  value={metadataUrl}
                  onChange={(e) => setMetadataUrl(e.target.value)}
                  placeholder="https://github.com/xandemon/developer-icons/blob/main/lib/iconsData.ts"
                  className="ic-input w-full rounded-xl px-3.5 py-2.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
                  Icons Directory URL (GitHub folder where `.svg` files live)
                </label>
                <input
                  value={iconsDirUrl}
                  onChange={(e) => setIconsDirUrl(e.target.value)}
                  placeholder="https://github.com/xandemon/developer-icons/tree/main/icons"
                  className="ic-input w-full rounded-xl px-3.5 py-2.5 font-mono text-xs"
                />
              </div>
            </div>
          )}

          {sourceMode === "github_dir" && (
            <div>
              <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
                GitHub SVG Directory URL *
              </label>
              <input
                value={iconsDirUrl}
                onChange={(e) => setIconsDirUrl(e.target.value)}
                placeholder="https://github.com/vscode-icons/vscode-icons/tree/master/icons"
                className="ic-input w-full rounded-xl px-3.5 py-2.5 font-mono text-xs"
              />
              <p className="ic-text-muted mt-1.5 text-[11px]">
                Scans every <code>.svg</code> recursively inside that GitHub
                folder and auto-generates <code>id</code>, <code>name</code>,
                and <code>path</code> fields for mapping.
              </p>
            </div>
          )}

          {sourceMode === "paste" && (
            <div className="space-y-4">
              <div>
                <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
                  Paste TypeScript (`export const iconsData = [...]`) or JSON Array *
                </label>
                <textarea
                  rows={8}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={`export const iconsData = [\n  { id: "xd", name: "Adobe XD", path: "icons/xd.svg", categories: ["Design"], keywords: ["xd", "adobe"] }\n];`}
                  className="ic-input w-full rounded-2xl p-3.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
                  Icons Directory / Base Raw URL (if entries use relative paths)
                </label>
                <input
                  value={iconsDirUrl}
                  onChange={(e) => setIconsDirUrl(e.target.value)}
                  placeholder="https://github.com/xandemon/developer-icons/tree/main/icons"
                  className="ic-input w-full rounded-xl px-3.5 py-2.5 font-mono text-xs"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={inspecting}
              onClick={() => void handleInspect()}
              className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-xs font-extrabold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 disabled:opacity-50"
            >
              {inspecting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Inspect &amp; Detect Fields
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* ==================== STEP 2: VISUAL FIELD MAPPER ==================== */}
      {step === 2 && (
        <section className="ic-card space-y-5 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-400">
                Step 2 of 4 — Found {rawRecords.length} Icons
              </div>
              <h2 className="ic-text-primary mt-0.5 text-lg font-black">
                Map Source Fields &amp; Set Collection Prefix
              </h2>
            </div>
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-400">
              {detectedFields.length} fields detected
            </span>
          </div>

          {/* Collection / Prefix + Base URL Settings */}
          <div className="ic-inset grid grid-cols-1 gap-4 rounded-2xl p-4 sm:grid-cols-2">
            <div>
              <label className="ic-text-secondary mb-1.5 flex items-center gap-1.5 text-xs font-bold">
                <Layers className="h-3.5 w-3.5 text-indigo-400" />
                Collection Prefix (e.g. vscode, material-ui, developer-icons) *
              </label>
              <SearchableSelectCombobox
                value={collection}
                options={collectionOptions}
                allowCreate
                createLabelPrefix="New prefix"
                searchPlaceholder="Pick or type prefix..."
                onChange={(v) => setCollection(slugifyCollection(v) || "sse")}
              />
            </div>

            <div>
              <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
                Raw SVG Base URL
              </label>
              <input
                value={svgBaseUrl}
                onChange={(e) => setSvgBaseUrl(e.target.value)}
                placeholder="https://raw.githubusercontent.com/owner/repo/main"
                className="ic-input w-full rounded-xl px-3.5 py-2.5 font-mono text-xs"
              />
            </div>

            <div>
              <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
                Strip Filename Prefix (optional, e.g. <code>file_type_</code>)
              </label>
              <input
                value={stripIdPrefix}
                onChange={(e) => setStripIdPrefix(e.target.value)}
                placeholder="Leave blank or e.g. file_type_"
                className="ic-input w-full rounded-xl px-3.5 py-2.5 font-mono text-xs"
              />
            </div>

            <div>
              <label className="ic-text-secondary mb-1.5 block text-xs font-bold">
                Fallback Category + Extra Global Tags
              </label>
              <div className="grid grid-cols-2 gap-2">
                <SearchableSelectCombobox
                  value={defaultCategory}
                  options={categoryOptions}
                  allowCreate
                  searchPlaceholder="Default category..."
                  onChange={setDefaultCategory}
                />
                <SearchableMultiCombobox
                  values={extraTags}
                  options={[]}
                  prefix="#"
                  placeholder="Extra tags..."
                  searchPlaceholder="Type tag + Enter..."
                  onChange={setExtraTags}
                />
              </div>
            </div>
          </div>

          {/* Field Mapping Grid (Target -> Source Field Combobox) */}
          <div className="space-y-3">
            <h3 className="ic-text-secondary text-xs font-extrabold uppercase tracking-wider">
              Field Mapping (SSE Icons Field ← Source Key)
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(
                [
                  { key: "idField" as const, label: "Icon ID (shortId) *", hint: "e.g. id, slug" },
                  { key: "nameField" as const, label: "Display Name *", hint: "e.g. name, title" },
                  { key: "pathField" as const, label: "SVG File Path / URL", hint: "e.g. path (icons/xd.svg)" },
                  { key: "svgField" as const, label: "Inline SVG Markup (optional)", hint: "If SVG text is embedded in JSON" },
                  { key: "categoriesField" as const, label: "Categories", hint: "e.g. categories, category" },
                  { key: "tagsField" as const, label: "Tags / Keywords", hint: "e.g. keywords, tags" },
                  { key: "urlField" as const, label: "Website URL", hint: "e.g. url, homepage" },
                  { key: "descriptionField" as const, label: "Description", hint: "e.g. description, desc" },
                ] as const
              ).map((row) => (
                <div key={row.key} className="ic-inset space-y-1.5 rounded-xl p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="ic-text-primary text-xs font-bold">
                      {row.label}
                    </span>
                    <span className="ic-text-muted text-[10px]">{row.hint}</span>
                  </div>
                  <SearchableSelectCombobox
                    value={mapping[row.key]}
                    options={fieldOptions}
                    placeholder="— None / Skip —"
                    searchPlaceholder="Choose source field..."
                    onChange={(val) =>
                      setMapping((prev) => ({ ...prev, [row.key]: val }))
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Live Row #1 Mapping Preview */}
          {firstMapped && (
            <div className="ic-inset flex flex-col gap-3 rounded-2xl border-indigo-500/35 p-4 sm:flex-row sm:items-center">
              {sampleSvgPreview && (
                <div className="ic-checker flex h-16 w-16 shrink-0 items-center justify-center rounded-xl p-2.5">
                  <SvgPreview svg={sampleSvgPreview} className="h-full w-full" />
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-400">
                    Row 1 Live Preview
                  </span>
                  <strong className="ic-text-primary">{firstMapped.name}</strong>
                  <code className="font-mono font-bold text-indigo-400">
                    {firstMapped.qualifiedId}
                  </code>
                </div>
                <div className="ic-text-muted truncate font-mono text-[11px]">
                  SVG URL: {firstMapped.svgUrl || "(inline SVG)"}
                </div>
                <div className="ic-text-muted text-[11px]">
                  Categories: <strong>{firstMapped.categories.join(", ")}</strong> ·
                  Tags:{" "}
                  <code>
                    {firstMapped.tags.map((t) => `#${t}`).join(" ") || "none"}
                  </code>
                </div>
              </div>
            </div>
          )}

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
              Next: Preview &amp; Select Icons
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* ==================== STEP 3: FILTER, SELECT & SVGO OPTIONS ==================== */}
      {step === 3 && (
        <section className="ic-card space-y-5 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-400">
                Step 3 of 4
              </div>
              <h2 className="ic-text-primary mt-0.5 text-lg font-black">
                Select Icons ({chosenRows.length} / {mappedRows.length}) &amp;
                Configure Import
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setSelectedIndices(new Set(filteredRows.map((r) => r.index)))
                }
                className="ic-inset ic-text-primary rounded-xl px-3 py-1.5 text-xs font-bold hover:border-indigo-500"
              >
                Select All ({filteredRows.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedIndices(new Set())}
                className="ic-inset ic-text-muted rounded-xl px-3 py-1.5 text-xs font-bold hover:text-rose-400"
              >
                Clear
              </button>
            </div>
          </div>

          {/* SVGO + Conflict Policy */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="ic-text-secondary mb-1 block text-xs font-bold">
                SVGO v4 Optimization Preset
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
              <label className="ic-text-secondary mb-1 block text-xs font-bold">
                If Icon Already Exists in Database
              </label>
              <SearchableSelectCombobox
                value={conflictPolicy}
                options={[
                  { value: "skip", label: "Skip Existing (Fastest)" },
                  { value: "metadata_only", label: "Update Metadata Only (Categories/Tags)" },
                  { value: "patch", label: "Publish New Patch Version (+0.0.1)" },
                  { value: "minor", label: "Publish New Minor Version (+0.1.0)" },
                  { value: "major", label: "Publish New Major Version (+1.0.0)" },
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
            <Search className="ic-text-muted pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5" />
            <input
              value={previewFilter}
              onChange={(e) => setPreviewFilter(e.target.value)}
              placeholder="Filter mapped icons by name, prefix, category, or tag..."
              className="ic-input w-full rounded-xl py-2 pl-8 pr-3 text-xs"
            />
          </div>

          <div className="ic-inset ic-divider max-h-80 divide-y overflow-y-auto rounded-2xl">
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
                  className={`ic-row flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs ${
                    checked ? "bg-indigo-500/8" : ""
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? "border-indigo-500 bg-indigo-600 text-white"
                          : "border-slate-600"
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="ic-text-primary font-bold">
                          {row.name}
                        </span>
                        <code className="font-mono text-[11px] font-semibold text-indigo-400">
                          {row.qualifiedId}
                        </code>
                      </div>
                      <div className="ic-text-muted truncate text-[10px]">
                        {row.categories.join(", ")}
                        {row.tags.length > 0
                          ? ` · ${row.tags.slice(0, 5).map((t) => `#${t}`).join(" ")}`
                          : ""}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="ic-inset ic-text-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Mapper
            </button>

            <button
              type="button"
              disabled={chosenRows.length === 0}
              onClick={() => void runBatchedImport()}
              className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-xs font-extrabold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-500 disabled:opacity-45"
            >
              <Play className="h-4 w-4" />
              Start Server Import ({chosenRows.length} Icons)
            </button>
          </div>
        </section>
      )}

      {/* ==================== STEP 4: LIVE BATCHED PROGRESS ==================== */}
      {step === 4 && (
        <section className="ic-card space-y-5 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                Step 4 of 4 — Server Import
              </div>
              <h2 className="ic-text-primary mt-0.5 text-lg font-black">
                {importing
                  ? `Importing & Optimizing (${importProgress.done}/${importProgress.total})...`
                  : "Import Complete!"}
              </h2>
            </div>

            {importing ? (
              <button
                type="button"
                onClick={() => {
                  cancelRef.current = true;
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-400"
              >
                <Square className="h-3.5 w-3.5" />
                Stop After Batch
              </button>
            ) : (
              <Link
                href={`/icons?collection=${encodeURIComponent(
                  slugifyCollection(collection) || "sse"
                )}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-indigo-500"
              >
                Open {slugifyCollection(collection)}: Pack
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800/80">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all"
                style={{
                  width: `${Math.round(
                    (importProgress.done / Math.max(1, importProgress.total)) *
                      100
                  )}%`,
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="ic-inset rounded-xl p-3 text-center">
                <div className="text-lg font-black text-emerald-400">
                  {importProgress.created}
                </div>
                <div className="ic-text-muted text-[10px] font-bold uppercase">
                  Created
                </div>
              </div>
              <div className="ic-inset rounded-xl p-3 text-center">
                <div className="text-lg font-black text-indigo-400">
                  {importProgress.updated}
                </div>
                <div className="ic-text-muted text-[10px] font-bold uppercase">
                  Updated
                </div>
              </div>
              <div className="ic-inset rounded-xl p-3 text-center">
                <div className="text-lg font-black text-amber-400">
                  {importProgress.skipped}
                </div>
                <div className="ic-text-muted text-[10px] font-bold uppercase">
                  Skipped
                </div>
              </div>
              <div className="ic-inset rounded-xl p-3 text-center">
                <div className="text-lg font-black text-rose-400">
                  {importProgress.failed}
                </div>
                <div className="ic-text-muted text-[10px] font-bold uppercase">
                  Failed
                </div>
              </div>
            </div>
          </div>

          {/* Live Log */}
          <div className="ic-inset ic-divider max-h-72 divide-y overflow-y-auto rounded-2xl font-mono text-[11px]">
            {importLogs.map((entry, idx) => (
              <div
                key={`${entry.qualifiedId}-${idx}`}
                className="flex items-center justify-between gap-2 px-3.5 py-2"
              >
                <span className="ic-text-primary truncate font-bold">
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
              Processed {importProgress.done} of {importProgress.total} icons.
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
