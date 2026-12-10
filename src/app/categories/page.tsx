"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useIconsAuth } from "@/components/AuthProvider";
import { SearchableSelectCombobox } from "@/components/SearchableCombobox";
import { SvgPreview } from "@/components/SvgPreview";
import type { TaxonomyItem } from "@/lib/types";

const SWATCHES = [
  "#6366f1",
  "#3b82f6",
  "#0ea5e9",
  "#10b981",
  "#22c55e",
  "#f59e0b",
  "#f97316",
  "#ef4444",
  "#ec4899",
  "#8b5cf6",
];

export default function CategoriesPage() {
  const { auth } = useIconsAuth();
  const isAdmin = Boolean(auth?.isAdmin);

  const [categories, setCategories] = useState<TaxonomyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create / Edit Modal
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formColor, setFormColor] = useState("#6366f1");
  const [saving, setSaving] = useState(false);

  // Delete Modal with Reassign Option
  const [deleteTarget, setDeleteTarget] = useState<TaxonomyItem | null>(null);
  const [reassignTo, setReassignTo] = useState("Others");
  const [deleting, setDeleting] = useState(false);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/categories", { cache: "no-store" });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Could not load categories.");
      setCategories((j.categories || []) as TaxonomyItem[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCategories();
  }, [fetchCategories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [categories, search]);

  function openCreate() {
    setModalMode("create");
    setEditingSlug(null);
    setFormName("");
    setFormDesc("");
    setFormColor("#6366f1");
    setError(null);
  }

  function openEdit(cat: TaxonomyItem) {
    setModalMode("edit");
    setEditingSlug(cat.slug);
    setFormName(cat.name);
    setFormDesc(cat.description);
    setFormColor(cat.color || "#6366f1");
    setError(null);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!formName.trim()) return;
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const url =
        modalMode === "edit" && editingSlug
          ? `/api/admin/categories/${encodeURIComponent(editingSlug)}`
          : "/api/admin/categories";
      const method = modalMode === "edit" ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName.trim(),
          description: formDesc.trim(),
          color: formColor,
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Save failed.");

      setModalMode(null);
      setNotice(
        modalMode === "edit"
          ? `Category "${formName.trim()}" updated across all linked icons.`
          : `Category "${formName.trim()}" created.`
      );
      await fetchCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      const qs = reassignTo ? `?reassignTo=${encodeURIComponent(reassignTo)}` : "";
      const res = await fetch(
        `/api/admin/categories/${encodeURIComponent(deleteTarget.slug)}${qs}`,
        { method: "DELETE", credentials: "include" }
      );
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Delete failed.");

      setNotice(
        `Deleted category "${j.deletedName}" (${j.affectedIcons} icon(s) updated).`
      );
      setDeleteTarget(null);
      await fetchCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  const reassignOptions = useMemo(() => {
    const others = categories
      .filter((c) => !deleteTarget || c.slug !== deleteTarget.slug)
      .map((c) => ({ value: c.name, label: c.name }));
    if (!others.some((o) => o.value === "Others")) {
      others.push({ value: "Others", label: "Others" });
    }
    return others;
  }, [categories, deleteTarget]);

  return (
    <div className="space-y-5">
      {/* Clean Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-white">
            <FolderKanban className="h-6 w-6 text-indigo-400" />
            Categories
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Browse icon categories{isAdmin ? ", create new groups, rename across all icons, or delete cleanly." : " and jump straight into filtered icons."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter categories..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-indigo-600/25 hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" />
              New Category
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-300">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[11px] font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Categories Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="h-36 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/70"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-800 bg-slate-900/70 py-16 text-center text-xs text-slate-400">
          No categories found matching &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((cat) => (
            <div
              key={cat.slug}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-indigo-500/60"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/icons?category=${encodeURIComponent(cat.name)}`}
                    className="group flex min-w-0 items-center gap-2.5"
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="truncate text-sm font-bold text-white group-hover:text-indigo-400">
                      {cat.name}
                    </span>
                  </Link>

                  <span className="shrink-0 rounded-full border border-slate-800 bg-slate-950 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-300">
                    {cat.iconCount} icons
                  </span>
                </div>

                {cat.description && (
                  <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                    {cat.description}
                  </p>
                )}

                {/* Sample SVG Thumbnails */}
                {cat.sampleSvgs.length > 0 && (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {cat.sampleSvgs.map((s) => (
                      <Link
                        key={s.slug}
                        href={`/icons/${encodeURIComponent(s.slug)}`}
                        title={s.name}
                        className="ic-checker flex h-10 items-center justify-center rounded-xl border border-slate-800 p-2 transition hover:border-indigo-500"
                      >
                        <SvgPreview svg={s.svg} className="h-full w-full" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                <Link
                  href={`/icons?category=${encodeURIComponent(cat.name)}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-400 hover:underline"
                >
                  View Icons
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>

                {isAdmin && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-indigo-500 hover:text-white"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteTarget(cat);
                        setReassignTo("Others");
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Category Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setModalMode(null)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-md space-y-4 rounded-3xl border border-slate-800 bg-[#0b1120] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-white">
                {modalMode === "edit" ? "Edit Category" : "Create Category"}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Category Name *
                </label>
                <input
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. AI & Machine Learning"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
                {modalMode === "edit" && (
                  <p className="mt-1 text-[11px] text-slate-400">
                    Renaming updates every icon in this category automatically.
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Description (optional)
                </label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="What types of icons belong here?"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Accent Color
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setFormColor(c)}
                      style={{ backgroundColor: c }}
                      className={`h-6 w-6 rounded-full transition ${
                        formColor === c
                          ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-slate-950"
                          : "opacity-80 hover:opacity-100"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !formName.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {modalMode === "edit" ? "Save Changes" : "Create"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Category Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-md space-y-4 rounded-3xl border border-rose-500/40 bg-[#0b1120] p-6 shadow-2xl"
          >
            <h2 className="text-base font-extrabold text-white">
              Delete Category &ldquo;{deleteTarget.name}&rdquo;?
            </h2>
            <p className="text-xs leading-relaxed text-slate-400">
              {deleteTarget.iconCount > 0
                ? `${deleteTarget.iconCount} icon(s) currently use this category. Icons that only have this category will be moved to the fallback category below.`
                : "No icons currently use this category. It will be removed cleanly."}
            </p>

            {deleteTarget.iconCount > 0 && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Fallback Category for Single-Category Icons
                </label>
                <SearchableSelectCombobox
                  value={reassignTo}
                  options={reassignOptions}
                  allowCreate
                  createLabelPrefix="Move to"
                  onChange={setReassignTo}
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete Category
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
