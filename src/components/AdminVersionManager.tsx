"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  FileUp,
  History,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";
import { SvgPreview } from "@/components/SvgPreview";
import { DEFAULT_ICON_CATEGORIES, formatBytes } from "@/lib/constants";
import type {
  IconDetailAdmin,
  OptimizationPreset,
  SemverBump,
} from "@/lib/types";

function previewNextVersion(current: string, bump: SemverBump): string {
  const m = current.match(/^(\d+)\.(\d+)\.(\d+)/);
  const maj = m ? Number(m[1]) : 1;
  const min = m ? Number(m[2]) : 0;
  const pat = m ? Number(m[3]) : 0;
  if (bump === "major") return `${maj + 1}.0.0`;
  if (bump === "minor") return `${maj}.${min + 1}.0`;
  return `${maj}.${min}.${pat + 1}`;
}

export function AdminVersionManager({
  slug,
  onBack,
  onChanged,
}: {
  slug: string;
  onBack: () => void;
  onChanged: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  const [icon, setIcon] = useState<IconDetailAdmin | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Metadata form
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Developer");
  const [tagsText, setTagsText] = useState("");
  const [deprecated, setDeprecated] = useState(false);
  const [deprecationReason, setDeprecationReason] = useState("");
  const [replacementSlug, setReplacementSlug] = useState("");

  // New SemVer version form
  const [newSvg, setNewSvg] = useState("");
  const [bumpType, setBumpType] = useState<SemverBump>("minor");
  const [releaseNotes, setReleaseNotes] = useState("");
  const [deprecatePrevious, setDeprecatePrevious] = useState(false);
  const [optPreset, setOptPreset] = useState<OptimizationPreset>("balanced");
  const [optEnabled, setOptEnabled] = useState(true);

  const loadIcon = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/icons/${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "include",
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Could not load icon.");
      const data = j.icon as IconDetailAdmin;
      setIcon(data);
      setName(data.name);
      setDescription(data.description);
      setCategory(data.category);
      setTagsText(data.tags.join(", "));
      setDeprecated(data.deprecated);
      setDeprecationReason(data.deprecationReason || "");
      setReplacementSlug(data.replacementSlug || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadIcon();
  }, [loadIcon]);

  async function saveMetadata(e: React.FormEvent) {
    e.preventDefault();
    setBusy("meta");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/icons/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "metadata",
          name: name.trim(),
          description: description.trim(),
          category: category.trim(),
          tags: tagsText
            .split(",")
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean),
          deprecated,
          deprecationReason: deprecated ? deprecationReason.trim() || null : null,
          replacementSlug: deprecated ? replacementSlug.trim() || null : null,
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Could not update metadata.");
      setIcon(j.icon as IconDetailAdmin);
      setNotice("Icon metadata and deprecation settings saved.");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(null);
    }
  }

  async function publishVersion(e: React.FormEvent) {
    e.preventDefault();
    if (!newSvg.trim()) {
      setError("Paste or upload the updated SVG first.");
      return;
    }
    setBusy("version");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/icons/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "new_version",
          svg: newSvg,
          bumpType,
          notes: releaseNotes.trim(),
          deprecatePrevious,
          optimization: {
            enabled: optEnabled,
            preset: optPreset,
          },
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Version publish failed.");
      const updated = j.icon as IconDetailAdmin;
      setIcon(updated);
      setNewSvg("");
      setReleaseNotes("");
      setNotice(
        `Published v${updated.currentVersion} (${bumpType.toUpperCase()} · SVGO -${updated.savedPercent}%).`
      );
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Version update failed.");
    } finally {
      setBusy(null);
    }
  }

  async function toggleVersionDep(version: string, nextDeprecated: boolean) {
    setBusy(`dep:${version}`);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/icons/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "deprecate_version",
          version,
          deprecated: nextDeprecated,
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Could not update version status.");
      setIcon(j.icon as IconDetailAdmin);
      setNotice(
        nextDeprecated
          ? `Version v${version} marked Deprecated — public downloads blocked.`
          : `Version v${version} restored for public downloads.`
      );
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(null);
    }
  }

  async function reoptimizeVersion(version: string) {
    setBusy(`opt:${version}`);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/icons/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reoptimize_version",
          version,
          optimization: { enabled: true, preset: "aggressive" },
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Re-optimization failed.");
      setIcon(j.icon as IconDetailAdmin);
      setNotice(`Re-optimized v${version} with Aggressive SVGO v4 preset.`);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Re-optimization failed.");
    } finally {
      setBusy(null);
    }
  }

  async function restoreAsNewVersion(rawSvg: string, fromVersion: string) {
    setBusy(`restore:${fromVersion}`);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/icons/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "new_version",
          svg: rawSvg,
          bumpType: "minor",
          notes: `Restored from v${fromVersion}`,
          deprecatePrevious: false,
          optimization: { enabled: true, preset: "balanced" },
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Restore failed.");
      const updated = j.icon as IconDetailAdmin;
      setIcon(updated);
      setNotice(`Restored v${fromVersion} as new release v${updated.currentVersion}.`);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restore failed.");
    } finally {
      setBusy(null);
    }
  }

  async function handleDeleteIcon() {
    if (!confirm(`Permanently delete "/${slug}" and ALL its version history?`)) {
      return;
    }
    setBusy("delete");
    try {
      const res = await fetch(`/api/admin/icons/${encodeURIComponent(slug)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "Delete failed.");
      }
      onChanged();
      onBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
      setBusy(null);
    }
  }

  if (loading || !icon) {
    return (
      <div className="ic-card flex items-center justify-center gap-2 rounded-3xl py-20 text-xs ic-text-muted">
        <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
        Loading icon details...
      </div>
    );
  }

  const allCats = Array.from(new Set([...DEFAULT_ICON_CATEGORIES, category]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="ic-inset ic-text-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold hover:border-blue-500"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to All Icons
        </button>

        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleDeleteIcon()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-400 hover:bg-rose-500/20 disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete Icon Permanently
        </button>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-400">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Publish New SemVer Version (Patch / Minor / Major) */}
        <form
          onSubmit={publishVersion}
          className="ic-card space-y-4 rounded-3xl p-5 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="ic-text-primary text-sm font-black">
                Publish New SVG Version (Current: v{icon.currentVersion})
              </h2>
              <p className="ic-text-muted text-[11px]">
                Every previous version stays archived on the server.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-500"
            >
              <FileUp className="h-3.5 w-3.5" />
              Upload .SVG
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".svg,image/svg+xml"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setNewSvg(await f.text());
                e.target.value = "";
              }}
            />
          </div>

          {/* SemVer Bump Picker */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "patch" as const, title: "Patch", desc: "Tiny tweak / fix" },
                { id: "minor" as const, title: "Minor", desc: "Visual upgrade" },
                { id: "major" as const, title: "Major", desc: "Logo redesign" },
              ] as const
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBumpType(b.id)}
                className={`rounded-xl border p-2.5 text-left transition ${
                  bumpType === b.id
                    ? "border-blue-500 bg-blue-500/15"
                    : "ic-inset hover:border-blue-500/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="ic-text-primary text-xs font-extrabold">
                    {b.title}
                  </span>
                  <span className="font-mono text-[10px] font-bold text-blue-400">
                    v{previewNextVersion(icon.currentVersion, b.id)}
                  </span>
                </div>
                <div className="ic-text-muted mt-0.5 text-[10px]">{b.desc}</div>
              </button>
            ))}
          </div>

          <textarea
            rows={7}
            required
            value={newSvg}
            onChange={(e) => setNewSvg(e.target.value)}
            placeholder="Paste updated <svg>...</svg> markup here..."
            className="ic-input w-full rounded-2xl p-3 font-mono text-[11px]"
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="ic-text-secondary mb-1 block text-xs font-bold">
                Version Changelog Note
              </label>
              <input
                value={releaseNotes}
                onChange={(e) => setReleaseNotes(e.target.value)}
                placeholder="e.g. Sharpened curves and new gradient"
                className="ic-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="ic-text-secondary mb-1 block text-xs font-bold">
                SVGO Optimization Preset
              </label>
              <select
                value={optEnabled ? optPreset : "off"}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "off") {
                    setOptEnabled(false);
                  } else {
                    setOptEnabled(true);
                    setOptPreset(v as OptimizationPreset);
                  }
                }}
                className="ic-input w-full rounded-xl px-3 py-2 text-xs font-bold"
              >
                <option value="balanced" className="bg-slate-900 text-white">
                  Balanced (Recommended)
                </option>
                <option value="aggressive" className="bg-slate-900 text-white">
                  Aggressive (Smallest Size)
                </option>
                <option value="safe" className="bg-slate-900 text-white">
                  Safe (Minimal Changes)
                </option>
                <option value="off" className="bg-slate-900 text-white">
                  Off (Sanitize Only)
                </option>
              </select>
            </div>
          </div>

          <label className="ic-text-secondary flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={deprecatePrevious}
              onChange={(e) => setDeprecatePrevious(e.target.checked)}
              className="h-4 w-4 accent-rose-500"
            />
            Automatically mark previous version (v{icon.currentVersion}) as
            Deprecated
          </label>

          <button
            type="submit"
            disabled={busy !== null}
            className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-blue-600/25 hover:bg-blue-500 disabled:opacity-50"
          >
            {busy === "version" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Publish v{previewNextVersion(icon.currentVersion, bumpType)}
          </button>
        </form>

        {/* Metadata & Whole-Icon Deprecation Controls */}
        <form
          onSubmit={saveMetadata}
          className="ic-card space-y-4 rounded-3xl p-5 lg:col-span-5"
        >
          <h2 className="ic-text-primary text-sm font-black">
            Icon Metadata &amp; Deprecation
          </h2>

          <div>
            <label className="ic-text-secondary mb-1 block text-xs font-bold">
              Name
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="ic-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="ic-text-secondary mb-1 block text-xs font-bold">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="ic-input w-full rounded-xl px-3 py-2 text-xs font-bold"
            >
              {allCats.map((c) => (
                <option key={c} value={c} className="bg-slate-900 text-white">
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="ic-text-secondary mb-1 block text-xs font-bold">
              Tags (comma separated)
            </label>
            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              className="ic-input w-full rounded-xl px-3 py-2 font-mono text-xs"
            />
          </div>

          <div>
            <label className="ic-text-secondary mb-1 block text-xs font-bold">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="ic-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div className="ic-inset space-y-2.5 rounded-2xl p-3.5">
            <label className="flex items-center gap-2 text-xs font-bold text-rose-400">
              <input
                type="checkbox"
                checked={deprecated}
                onChange={(e) => setDeprecated(e.target.checked)}
                className="h-4 w-4 accent-rose-500"
              />
              <Ban className="h-3.5 w-3.5" />
              Icon Deprecated (Disables All Downloads)
            </label>
            {deprecated && (
              <div className="space-y-2">
                <input
                  value={deprecationReason}
                  onChange={(e) => setDeprecationReason(e.target.value)}
                  placeholder="Deprecation reason..."
                  className="ic-input w-full rounded-xl px-3 py-2 text-xs"
                />
                <input
                  value={replacementSlug}
                  onChange={(e) => setReplacementSlug(e.target.value)}
                  placeholder="Replacement slug (optional)"
                  className="ic-input w-full rounded-xl px-3 py-2 font-mono text-xs"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={busy !== null}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {busy === "meta" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Changes
          </button>
        </form>
      </div>

      {/* Full Previous Version History Table */}
      <section className="ic-card overflow-hidden rounded-3xl">
        <div className="ic-divider flex items-center justify-between border-b px-5 py-4">
          <h2 className="ic-text-primary flex items-center gap-2 text-sm font-black">
            <History className="h-4 w-4 text-blue-400" />
            All Versions ({icon.versions.length})
          </h2>
          <span className="ic-text-muted text-[11px]">
            Deprecate individual versions or re-optimize anytime
          </span>
        </div>

        <div className="ic-divider divide-y">
          {icon.versions.map((v, idx) => (
            <div
              key={v.version}
              className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="ic-checker flex h-12 w-12 shrink-0 items-center justify-center rounded-xl p-2">
                  <SvgPreview svg={v.svg} className="h-full w-full" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="ic-text-primary font-mono text-xs font-black">
                      v{v.version}
                    </span>
                    {idx === 0 && (
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-400">
                        Latest
                      </span>
                    )}
                    <span className="ic-inset ic-text-muted rounded px-1.5 py-0.5 text-[9px] font-bold uppercase">
                      {v.bumpType}
                    </span>
                    <span className="rounded bg-blue-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-blue-400">
                      {formatBytes(v.originalBytes)} →{" "}
                      {formatBytes(v.optimizedBytes)} (-{v.savedPercent}%)
                    </span>
                    {v.deprecated && (
                      <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-400">
                        Deprecated
                      </span>
                    )}
                  </div>
                  <div className="ic-text-muted mt-0.5 text-[11px]">
                    {v.notes || "No changelog note"} · by {v.createdBy}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void reoptimizeVersion(v.version)}
                  className="ic-inset ic-text-secondary inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold hover:border-emerald-500 hover:text-emerald-400"
                >
                  {busy === `opt:${v.version}` ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Zap className="h-3 w-3 text-emerald-400" />
                  )}
                  Re-Optimize
                </button>

                {idx > 0 && (
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void restoreAsNewVersion(v.rawSvg, v.version)}
                    className="ic-inset ic-text-secondary inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold hover:border-blue-500 hover:text-blue-400"
                  >
                    {busy === `restore:${v.version}` ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RotateCcw className="h-3 w-3 text-blue-400" />
                    )}
                    Restore
                  </button>
                )}

                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void toggleVersionDep(v.version, !v.deprecated)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${
                    v.deprecated
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                      : "border-rose-500/40 bg-rose-500/10 text-rose-400"
                  }`}
                >
                  <Ban className="h-3 w-3" />
                  {v.deprecated ? "Un-Deprecate" : "Deprecate"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
