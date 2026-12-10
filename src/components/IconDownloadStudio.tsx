"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  Ban,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  History,
  Link2,
  Loader2,
  Lock,
  Sparkles,
  Unlock,
  X,
} from "lucide-react";
import { SearchableSelectCombobox } from "@/components/SearchableCombobox";
import { SvgPreview } from "@/components/SvgPreview";
import {
  EXPORT_FORMAT_META,
  QUICK_PIXEL_SIZES,
  SIZE_UNITS,
  convertUnitToPixels,
  formatBytes,
} from "@/lib/constants";
import type {
  ExportFormat,
  IconDetailPublic,
  SizeUnit,
} from "@/lib/types";

function svgToJsx(svg: string, componentName: string): string {
  const safeName =
    componentName
      .replace(/[^a-zA-Z0-9]+(.)/g, (_m, c: string) => c.toUpperCase())
      .replace(/^[^a-zA-Z]+/, "")
      .replace(/^(.)/, (c) => c.toUpperCase()) || "SseIcon";

  const jsxBody = svg
    .replace(/\bclass=/g, "className=")
    .replace(/\bstroke-width=/g, "strokeWidth=")
    .replace(/\bstroke-linecap=/g, "strokeLinecap=")
    .replace(/\bstroke-linejoin=/g, "strokeLinejoin=")
    .replace(/\bfill-rule=/g, "fillRule=")
    .replace(/\bclip-rule=/g, "clipRule=")
    .replace(/\bclip-path=/g, "clipPath=")
    .replace(/\bstop-color=/g, "stopColor=")
    .replace(/\bstop-opacity=/g, "stopOpacity=")
    .replace(/<svg\b([^>]*)>/i, "<svg$1 {...props}>");

  return `import type { SVGProps } from "react";\n\nexport function ${safeName}Icon(props: SVGProps<SVGSVGElement>) {\n  return (\n    ${jsxBody}\n  );\n}\n`;
}

export function IconDownloadStudio({
  slug,
  initialIcon,
  isModal = false,
  onClose,
}: {
  slug: string;
  initialIcon?: IconDetailPublic | null;
  isModal?: boolean;
  onClose?: () => void;
}) {
  const [icon, setIcon] = useState<IconDetailPublic | null>(initialIcon || null);
  const [loading, setLoading] = useState(!initialIcon);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedVersion, setSelectedVersion] = useState<string>(
    initialIcon?.currentVersion || ""
  );
  const [backdrop, setBackdrop] = useState<"checker" | "dark" | "light">("checker");

  const [format, setFormat] = useState<ExportFormat>("svg");
  const [unit, setUnit] = useState<SizeUnit>("px");
  const [widthInput, setWidthInput] = useState<number>(256);
  const [heightInput, setHeightInput] = useState<number>(256);
  const [aspectLocked, setAspectLocked] = useState<boolean>(true);
  const [rootFontSize, setRootFontSize] = useState<number>(16);
  const [dpi, setDpi] = useState<number>(96);
  const [scale, setScale] = useState<number>(1);
  const [quality, setQuality] = useState<number>(92);
  const [padding, setPadding] = useState<number>(0);
  const [radius, setRadius] = useState<number>(0);
  const [bgMode, setBgMode] = useState<"transparent" | "solid">("transparent");
  const [bgColor, setBgColor] = useState<string>("#090c12");
  const [tintEnabled, setTintEnabled] = useState<boolean>(false);
  const [tintColor, setTintColor] = useState<string>("#6366f1");

  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<"svg" | "jsx" | "id" | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    fetch(`/api/icons/${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Could not load icon.");
        return j.icon as IconDetailPublic;
      })
      .then((data) => {
        if (cancelled) return;
        setIcon(data);
        setSelectedVersion(data.currentVersion);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Load failed.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const activeVersionObj = useMemo(() => {
    if (!icon) return null;
    return (
      icon.versions.find((v) => v.version === selectedVersion) ||
      icon.versions[0] ||
      null
    );
  }, [icon, selectedVersion]);

  const isDeprecatedBlocked = Boolean(
    icon?.deprecated || activeVersionObj?.deprecated
  );
  const deprecationMessage = icon?.deprecated
    ? icon.deprecationReason ||
      "This icon has been marked deprecated. Downloads are disabled."
    : activeVersionObj?.deprecated
      ? activeVersionObj.deprecationReason ||
        `Version v${activeVersionObj.version} is deprecated and cannot be downloaded.`
      : null;

  const computedPxW = useMemo(
    () =>
      Math.min(
        4096,
        convertUnitToPixels(widthInput, unit, rootFontSize, dpi) * scale
      ),
    [widthInput, unit, rootFontSize, dpi, scale]
  );
  const computedPxH = useMemo(
    () =>
      Math.min(
        4096,
        convertUnitToPixels(heightInput, unit, rootFontSize, dpi) * scale
      ),
    [heightInput, unit, rootFontSize, dpi, scale]
  );

  const selectedFmtMeta = useMemo(
    () =>
      EXPORT_FORMAT_META.find((f) => f.id === format) || EXPORT_FORMAT_META[0],
    [format]
  );

  function handleWidthChange(val: number) {
    setWidthInput(val);
    if (aspectLocked) setHeightInput(val);
  }

  function handleHeightChange(val: number) {
    setHeightInput(val);
    if (aspectLocked) setWidthInput(val);
  }

  function buildDownloadUrl(): string {
    if (!icon || !activeVersionObj) return "";
    const qs = new URLSearchParams({
      format,
      version: activeVersionObj.version,
      width: String(widthInput || 256),
      height: String(heightInput || widthInput || 256),
      unit,
      rootFontSize: String(rootFontSize),
      dpi: String(dpi),
      scale: String(scale),
      quality: String(quality),
      padding: String(padding),
      radius: String(radius),
      bg: bgMode === "solid" ? bgColor : "transparent",
    });
    if (tintEnabled && tintColor) {
      qs.set("color", tintColor);
    }
    return `/api/icons/${encodeURIComponent(icon.slug)}/download?${qs.toString()}`;
  }

  async function handleDownload() {
    if (!icon || !activeVersionObj || isDeprecatedBlocked || downloading) return;
    setDownloading(true);
    setDownloadError(null);

    try {
      const url = buildDownloadUrl();
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `Download blocked (HTTP ${res.status})`);
      }

      const blob = await res.blob();
      const disp = res.headers.get("Content-Disposition") || "";
      const fnMatch = disp.match(/filename="([^"]+)"/i);
      const filename =
        fnMatch?.[1] ||
        `${icon.slug}-v${activeVersionObj.version}.${selectedFmtMeta.ext}`;

      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);

      setIcon((prev) =>
        prev ? { ...prev, downloads: prev.downloads + 1 } : prev
      );
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : "Could not generate download."
      );
    } finally {
      setDownloading(false);
    }
  }

  async function handleCopy(kind: "svg" | "jsx" | "id") {
    if (!icon || !activeVersionObj) return;
    if (kind !== "id" && isDeprecatedBlocked) return;
    const text =
      kind === "id"
        ? icon.qualifiedId
        : kind === "svg"
          ? activeVersionObj.svg
          : svgToJsx(activeVersionObj.svg, icon.name);
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedType(kind);
    window.setTimeout(() => setCopiedType(null), 1800);
  }

  if (loading) {
    return (
      <div className="ic-card-solid flex items-center justify-center gap-2 rounded-3xl py-24 text-xs ic-text-muted">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
        Loading icon studio...
      </div>
    );
  }

  if (loadError || !icon || !activeVersionObj) {
    return (
      <div className="ic-card-solid space-y-3 rounded-3xl p-8 text-center">
        <AlertTriangle className="mx-auto h-9 w-9 text-amber-400" />
        <p className="ic-text-primary text-sm font-bold">
          {loadError || "Icon not found."}
        </p>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="ic-inset ic-text-primary rounded-xl px-4 py-2 text-xs font-bold"
          >
            Close
          </button>
        )}
      </div>
    );
  }

  const unitOptions = SIZE_UNITS.map((u) => ({
    value: u.id,
    label: u.label,
    hint: u.hint,
  }));

  return (
    <div className="ic-card-solid overflow-hidden rounded-3xl shadow-2xl">
      {/* Header */}
      <div className="ic-divider flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="ic-text-primary truncate text-lg font-black">
              {icon.name}
            </h2>
            <button
              type="button"
              onClick={() => void handleCopy("id")}
              title="Copy qualified icon ID"
              className="ic-inset inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-400 hover:border-indigo-500"
            >
              {icon.qualifiedId}
              {copiedType === "id" ? (
                <Check className="h-3 w-3 text-emerald-400" />
              ) : (
                <Copy className="h-2.5 w-2.5 opacity-70" />
              )}
            </button>
            <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-indigo-400">
              v{activeVersionObj.version}
            </span>
            {icon.deprecated && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-bold text-rose-400">
                <Ban className="h-3 w-3" />
                Deprecated
              </span>
            )}
          </div>
          <div className="ic-text-muted flex flex-wrap items-center gap-2 text-[11px]">
            <Link
              href={`/icons?collection=${encodeURIComponent(icon.collection)}`}
              onClick={onClose}
              className="font-mono font-semibold text-indigo-400 hover:underline"
            >
              {icon.collection}:
            </Link>
            <span>·</span>
            <span>{icon.categories.join(", ")}</span>
            <span>·</span>
            <span>{icon.downloads} downloads</span>
            {activeVersionObj.savedPercent > 0 && (
              <>
                <span>·</span>
                <span className="font-semibold text-emerald-400">
                  SVGO -{activeVersionObj.savedPercent}% (
                  {formatBytes(activeVersionObj.optimizedBytes)})
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {icon.url && (
            <a
              href={icon.url}
              target="_blank"
              rel="noreferrer"
              className="ic-inset ic-text-secondary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold hover:border-indigo-500 hover:text-indigo-400"
            >
              <Globe className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Website</span>
            </a>
          )}
          {isModal && (
            <Link
              href={`/icons/${encodeURIComponent(icon.slug)}`}
              className="ic-inset ic-text-secondary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold hover:border-indigo-500 hover:text-indigo-400"
            >
              Full Page
              <ExternalLink className="h-3 w-3" />
            </Link>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="ic-inset ic-text-muted rounded-xl p-1.5 hover:text-rose-400"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Deprecation Lock Banner */}
      {isDeprecatedBlocked && (
        <div className="ic-divider flex flex-col justify-between gap-3 border-b bg-rose-500/10 px-5 py-3.5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5 text-xs text-rose-300">
            <Ban className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>
              <div className="font-extrabold text-rose-400">
                Downloads Disabled — Deprecated Asset
              </div>
              <p className="mt-0.5 text-[11px]">{deprecationMessage}</p>
            </div>
          </div>
          {icon.replacementSlug && (
            <Link
              href={`/icons/${encodeURIComponent(icon.replacementSlug)}`}
              onClick={onClose}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-500"
            >
              Use /{icon.replacementSlug}
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}

      {/* Main 2-Column Studio Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left Pane: Preview + Tags + SemVer History */}
        <div className="ic-divider space-y-5 border-b p-5 lg:col-span-5 lg:border-b-0 lg:border-r">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="ic-text-muted font-bold uppercase tracking-wider">
                Live Preview
              </span>
              <div className="ic-inset inline-flex rounded-xl p-0.5">
                {(["checker", "dark", "light"] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBackdrop(b)}
                    className={`rounded-lg px-2.5 py-1 text-[10px] font-bold capitalize transition ${
                      backdrop === b
                        ? "bg-indigo-600 text-white"
                        : "ic-text-muted hover:text-indigo-400"
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`ic-divider flex h-52 items-center justify-center rounded-2xl border p-6 ${
                backdrop === "checker"
                  ? "ic-checker"
                  : backdrop === "dark"
                    ? "bg-[#050811]"
                    : "bg-white"
              }`}
            >
              <SvgPreview
                svg={activeVersionObj.svg}
                colorOverride={tintEnabled ? tintColor : undefined}
                background={bgMode === "solid" ? bgColor : undefined}
                paddingPercent={padding}
                borderRadiusPercent={radius}
                className="h-32 w-32 shadow-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isDeprecatedBlocked}
                onClick={() => void handleCopy("svg")}
                className="ic-inset ic-text-secondary inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition hover:border-indigo-500 disabled:opacity-40"
              >
                {copiedType === "svg" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Copied SVG</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-indigo-400" />
                    Copy SVG
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isDeprecatedBlocked}
                onClick={() => void handleCopy("jsx")}
                className="ic-inset ic-text-secondary inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition hover:border-indigo-500 disabled:opacity-40"
              >
                {copiedType === "jsx" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Copied JSX</span>
                  </>
                ) : (
                  <>
                    <Code2 className="h-3.5 w-3.5 text-indigo-400" />
                    Copy JSX
                  </>
                )}
              </button>
            </div>
          </div>

          {icon.description && (
            <p className="ic-text-secondary text-xs leading-relaxed">
              {icon.description}
            </p>
          )}

          {icon.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {icon.tags.map((t) => (
                <Link
                  key={t}
                  href={`/icons?tag=${encodeURIComponent(t)}`}
                  onClick={onClose}
                  className="ic-inset ic-text-muted rounded-lg px-2 py-0.5 font-mono text-[10px] hover:border-indigo-500 hover:text-indigo-400"
                >
                  #{t}
                </Link>
              ))}
            </div>
          )}

          {/* SemVer Version Switcher */}
          <div className="space-y-2">
            <div className="ic-text-muted flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
              <span className="flex items-center gap-1.5">
                <History className="h-3.5 w-3.5 text-indigo-400" />
                Versions ({icon.versions.length})
              </span>
              <span>All Releases</span>
            </div>

            <div className="ic-inset ic-divider max-h-52 divide-y overflow-y-auto rounded-2xl">
              {icon.versions.map((v, idx) => {
                const isSelected = v.version === activeVersionObj.version;
                return (
                  <button
                    key={v.version}
                    type="button"
                    onClick={() => setSelectedVersion(v.version)}
                    className={`ic-row flex w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left transition ${
                      isSelected ? "bg-indigo-500/15" : ""
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="ic-card flex h-8 w-8 shrink-0 items-center justify-center rounded-lg p-1.5">
                        <SvgPreview svg={v.svg} className="h-full w-full" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="ic-text-primary font-mono text-xs font-extrabold">
                            v{v.version}
                          </span>
                          {idx === 0 && (
                            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-400">
                              Latest
                            </span>
                          )}
                          <span className="ic-card ic-text-muted rounded px-1.5 py-0.5 text-[9px] font-bold uppercase">
                            {v.bumpType}
                          </span>
                          {v.deprecated && (
                            <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-400">
                              Deprecated
                            </span>
                          )}
                        </div>
                        <div className="ic-text-muted truncate text-[10px]">
                          {v.notes || "Updated SVG"} ·{" "}
                          {formatBytes(v.optimizedBytes)}
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Pane: Export Format, Unit/Size & Image Customization */}
        <div className="space-y-5 p-5 lg:col-span-7">
          {downloadError && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{downloadError}</span>
            </div>
          )}

          {/* 1. Export Format */}
          <div className="space-y-2">
            <label className="ic-text-secondary block text-xs font-extrabold">
              1. Output Format
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {EXPORT_FORMAT_META.map((f) => {
                const active = format === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormat(f.id)}
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      f.isBundle ? "col-span-2" : ""
                    } ${
                      active
                        ? "border-indigo-500 bg-indigo-500/15"
                        : "ic-inset hover:border-indigo-500/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="ic-text-primary text-xs font-extrabold">
                        {f.label}
                      </span>
                      {f.isBundle && (
                        <Archive className="h-3.5 w-3.5 text-indigo-400" />
                      )}
                    </div>
                    <div className="ic-text-muted truncate text-[10px]">
                      {f.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Size & Unit */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="ic-text-secondary text-xs font-extrabold">
                2. Dimensions &amp; Unit
              </label>
              <span className="ic-inset ic-text-muted rounded-lg px-2 py-0.5 font-mono text-[10px]">
                Output: {computedPxW} × {computedPxH} px
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div>
                <label className="ic-text-muted mb-1 block text-[10px] font-bold uppercase">
                  Width
                </label>
                <input
                  type="number"
                  min={0.1}
                  step="any"
                  value={widthInput}
                  onChange={(e) => handleWidthChange(Number(e.target.value))}
                  className="ic-input w-full rounded-xl px-3 py-2.5 font-mono text-xs"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="ic-text-muted text-[10px] font-bold uppercase">
                    Height
                  </label>
                  <button
                    type="button"
                    onClick={() => setAspectLocked((v) => !v)}
                    title={aspectLocked ? "Unlock ratio" : "Lock ratio"}
                    className="text-indigo-400 hover:underline"
                  >
                    {aspectLocked ? (
                      <Lock className="h-3 w-3" />
                    ) : (
                      <Unlock className="h-3 w-3" />
                    )}
                  </button>
                </div>
                <input
                  type="number"
                  min={0.1}
                  step="any"
                  value={heightInput}
                  onChange={(e) => handleHeightChange(Number(e.target.value))}
                  className="ic-input w-full rounded-xl px-3 py-2.5 font-mono text-xs"
                />
              </div>

              <div>
                <label className="ic-text-muted mb-1 block text-[10px] font-bold uppercase">
                  Unit
                </label>
                <SearchableSelectCombobox
                  value={unit}
                  options={unitOptions}
                  searchPlaceholder="Unit..."
                  onChange={(val) => setUnit(val as SizeUnit)}
                />
              </div>

              <div>
                <label className="ic-text-muted mb-1 block text-[10px] font-bold uppercase">
                  Density
                </label>
                <div className="ic-inset grid h-[40px] grid-cols-3 rounded-xl p-0.5">
                  {[1, 2, 3].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setScale(s)}
                      className={`rounded-lg font-mono text-[11px] font-bold transition ${
                        scale === s
                          ? "bg-indigo-600 text-white"
                          : "ic-text-muted hover:text-indigo-400"
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {(unit === "rem" || unit === "em") && (
              <div className="ic-inset flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs">
                <span className="ic-text-muted">
                  Root font-size (1 {unit} = {rootFontSize}px)
                </span>
                <input
                  type="number"
                  min={8}
                  max={64}
                  value={rootFontSize}
                  onChange={(e) => setRootFontSize(Number(e.target.value) || 16)}
                  className="ic-input w-20 rounded-lg px-2 py-1 font-mono text-xs"
                />
              </div>
            )}

            {(unit === "in" || unit === "cm" || unit === "mm" || unit === "pt") && (
              <div className="ic-inset flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs">
                <span className="ic-text-muted">Print DPI</span>
                <div className="flex items-center gap-1.5">
                  {[72, 96, 150, 300].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDpi(d)}
                      className={`rounded-lg px-2 py-1 font-mono text-[11px] font-bold ${
                        dpi === d
                          ? "bg-indigo-600 text-white"
                          : "ic-card ic-text-secondary"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {QUICK_PIXEL_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => {
                    setUnit("px");
                    setWidthInput(sz);
                    setHeightInput(sz);
                  }}
                  className={`rounded-lg border px-2 py-1 font-mono text-[10px] font-bold transition ${
                    unit === "px" && widthInput === sz && heightInput === sz
                      ? "border-indigo-500 bg-indigo-500/15 text-indigo-400"
                      : "ic-inset ic-text-muted hover:border-indigo-500/50"
                  }`}
                >
                  {sz}px
                </button>
              ))}
            </div>
          </div>

          {/* 3. Photo & Styling */}
          <div className="space-y-3">
            <label className="ic-text-secondary block text-xs font-extrabold">
              3. Image Customization
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="ic-inset space-y-1.5 rounded-xl p-3">
                <div className="flex justify-between text-[11px]">
                  <span className="ic-text-secondary font-semibold">Padding</span>
                  <span className="ic-text-muted font-mono">{padding}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={35}
                  value={padding}
                  onChange={(e) => setPadding(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div className="ic-inset space-y-1.5 rounded-xl p-3">
                <div className="flex justify-between text-[11px]">
                  <span className="ic-text-secondary font-semibold">
                    Corner Radius
                  </span>
                  <span className="ic-text-muted font-mono">{radius}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={radius}
                  onChange={(e) => setRadius(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>

              <div className="ic-inset space-y-2 rounded-xl p-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="ic-text-secondary font-semibold">
                    Background
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setBgMode("transparent")}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        bgMode === "transparent"
                          ? "bg-indigo-600 text-white"
                          : "ic-card ic-text-muted"
                      }`}
                    >
                      None
                    </button>
                    <button
                      type="button"
                      onClick={() => setBgMode("solid")}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        bgMode === "solid"
                          ? "bg-indigo-600 text-white"
                          : "ic-card ic-text-muted"
                      }`}
                    >
                      Solid
                    </button>
                  </div>
                </div>
                {bgMode === "solid" && (
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                    />
                    <input
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="ic-input flex-1 rounded-lg px-2 py-1 font-mono text-[11px]"
                    />
                  </div>
                )}
              </div>

              <div className="ic-inset space-y-2 rounded-xl p-3">
                <label className="flex items-center justify-between text-[11px]">
                  <span className="ic-text-secondary font-semibold">
                    Color Tint
                  </span>
                  <input
                    type="checkbox"
                    checked={tintEnabled}
                    onChange={(e) => setTintEnabled(e.target.checked)}
                    className="h-4 w-4 accent-indigo-500"
                  />
                </label>
                {tintEnabled && (
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={tintColor}
                      onChange={(e) => setTintColor(e.target.value)}
                      className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                    />
                    <input
                      value={tintColor}
                      onChange={(e) => setTintColor(e.target.value)}
                      className="ic-input flex-1 rounded-lg px-2 py-1 font-mono text-[11px]"
                    />
                  </div>
                )}
              </div>
            </div>

            {selectedFmtMeta.supportsQuality && (
              <div className="ic-inset space-y-1.5 rounded-xl p-3">
                <div className="flex justify-between text-[11px]">
                  <span className="ic-text-secondary font-semibold">
                    Compression Quality
                  </span>
                  <span className="ic-text-muted font-mono">{quality}%</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <button
              type="button"
              disabled={isDeprecatedBlocked || downloading}
              onClick={() => void handleDownload()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3.5 text-xs font-extrabold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isDeprecatedBlocked ? (
                <Ban className="h-4 w-4" />
              ) : format === "all" ? (
                <Archive className="h-4 w-4" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {isDeprecatedBlocked
                ? "Download Disabled (Deprecated)"
                : downloading
                  ? "Generating on Server..."
                  : format === "all"
                    ? `Download All Formats (.ZIP · ${computedPxW}×${computedPxH}px)`
                    : `Download ${selectedFmtMeta.label} (${computedPxW}×${computedPxH}px)`}
            </button>

            {!isDeprecatedBlocked && (
              <button
                type="button"
                onClick={async () => {
                  const abs = `${window.location.origin}${buildDownloadUrl()}`;
                  await navigator.clipboard.writeText(abs).catch(() => {});
                }}
                title="Copy direct download API URL"
                className="ic-inset ic-text-secondary inline-flex items-center justify-center gap-1.5 rounded-2xl px-4 py-3 text-xs font-bold hover:border-indigo-500"
              >
                <Link2 className="h-4 w-4 text-indigo-400" />
                <span>API Link</span>
              </button>
            )}
          </div>

          <div className="ic-text-muted flex items-center gap-1.5 text-[10px]">
            <Sparkles className="h-3 w-3 text-indigo-400" />
            Server-rendered with SVGO v4 + Sharp ·{" "}
            <code>{icon.qualifiedId}</code> · <code>v{activeVersionObj.version}</code>
          </div>
        </div>
      </div>
    </div>
  );
}
