"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Plus, Search, X } from "lucide-react";

export interface ComboboxOption {
  value: string;
  label: string;
  hint?: string;
}

export function SearchableSelectCombobox({
  value,
  options,
  placeholder = "Select an option...",
  searchPlaceholder = "Search...",
  allowCreate = false,
  createLabelPrefix = "Use custom",
  onChange,
}: {
  value: string;
  options: ComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  allowCreate?: boolean;
  createLabelPrefix?: string;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.hint || "").toLowerCase().includes(q)
    );
  }, [options, query]);

  const selectedObj = options.find((o) => o.value === value);
  const trimmedQ = query.trim();
  const canCreate =
    allowCreate &&
    trimmedQ.length > 0 &&
    !options.some(
      (o) =>
        o.value.toLowerCase() === trimmedQ.toLowerCase() ||
        o.label.toLowerCase() === trimmedQ.toLowerCase()
    );

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setQuery("");
        }}
        className={`ic-input flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs transition ${
          open ? "border-indigo-500 ring-2 ring-indigo-500/20" : ""
        }`}
      >
        <span
          className={`truncate ${
            value ? "ic-text-primary font-semibold" : "ic-text-muted"
          }`}
        >
          {selectedObj ? selectedObj.label : value || placeholder}
        </span>
        <ChevronDown
          className={`ic-text-muted h-4 w-4 shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="ic-card-solid absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-2xl p-2 shadow-2xl">
          <div className="relative mb-2">
            <Search className="ic-text-muted pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && canCreate) {
                  e.preventDefault();
                  onChange(trimmedQ);
                  setOpen(false);
                }
              }}
              placeholder={searchPlaceholder}
              className="ic-input w-full rounded-xl py-1.5 pl-8 pr-3 text-xs"
            />
          </div>

          <div className="max-h-56 space-y-0.5 overflow-y-auto">
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  onChange(trimmedQ);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-xl bg-indigo-500/15 px-2.5 py-2 text-left text-xs font-bold text-indigo-400 hover:bg-indigo-500/25"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {createLabelPrefix}: &ldquo;{trimmedQ}&rdquo;
                </span>
              </button>
            )}

            {filtered.length === 0 && !canCreate ? (
              <div className="ic-text-muted py-4 text-center text-[11px]">
                No matches found
              </div>
            ) : (
              filtered.map((opt) => {
                const active = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`ic-row flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                      active
                        ? "bg-indigo-500/15 font-bold text-indigo-400"
                        : "ic-text-secondary"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.hint && (
                        <div className="ic-text-muted truncate text-[10px]">
                          {opt.hint}
                        </div>
                      )}
                    </div>
                    {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function SearchableMultiCombobox({
  values,
  options,
  placeholder = "Select options...",
  searchPlaceholder = "Search or type to add...",
  allowCreate = true,
  prefix = "",
  maxItems = 20,
  onChange,
}: {
  values: string[];
  options: ComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  allowCreate?: boolean;
  prefix?: string;
  maxItems?: number;
  onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const mergedOptions = useMemo(() => {
    const map = new Map<string, ComboboxOption>();
    for (const o of options) map.set(o.value.toLowerCase(), o);
    for (const v of values) {
      if (!map.has(v.toLowerCase())) {
        map.set(v.toLowerCase(), { value: v, label: v });
      }
    }
    return Array.from(map.values());
  }, [options, values]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return mergedOptions;
    return mergedOptions.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q)
    );
  }, [mergedOptions, query]);

  const trimmedQ = query.trim();
  const exactExists = mergedOptions.some(
    (o) => o.value.toLowerCase() === trimmedQ.toLowerCase()
  );
  const canCreate = allowCreate && trimmedQ.length > 0 && !exactExists;

  function toggleValue(val: string) {
    const exists = values.some((v) => v.toLowerCase() === val.toLowerCase());
    if (exists) {
      onChange(values.filter((v) => v.toLowerCase() !== val.toLowerCase()));
    } else if (values.length < maxItems) {
      onChange([...values, val]);
    }
  }

  function addCustom(raw: string) {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const next = [...values];
    for (const p of parts) {
      if (
        next.length < maxItems &&
        !next.some((v) => v.toLowerCase() === p.toLowerCase())
      ) {
        next.push(p);
      }
    }
    onChange(next);
    setQuery("");
  }

  return (
    <div ref={rootRef} className="relative">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((v) => !v);
          }
        }}
        className={`ic-input flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
          open ? "border-indigo-500 ring-2 ring-indigo-500/20" : ""
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {values.length === 0 ? (
            <span className="ic-text-muted">{placeholder}</span>
          ) : (
            values.map((v) => (
              <span
                key={v}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-400"
              >
                {prefix}
                {v}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleValue(v);
                  }}
                  className="hover:text-rose-400"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))
          )}
        </div>
        <ChevronDown
          className={`ic-text-muted h-4 w-4 shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </div>

      {open && (
        <div className="ic-card-solid absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-2xl p-2 shadow-2xl">
          <div className="relative mb-2">
            <Search className="ic-text-muted pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === ",") && trimmedQ) {
                  e.preventDefault();
                  addCustom(trimmedQ);
                }
              }}
              placeholder={searchPlaceholder}
              className="ic-input w-full rounded-xl py-1.5 pl-8 pr-3 text-xs"
            />
          </div>

          <div className="max-h-56 space-y-0.5 overflow-y-auto">
            {canCreate && (
              <button
                type="button"
                onClick={() => addCustom(trimmedQ)}
                className="flex w-full items-center gap-2 rounded-xl bg-emerald-500/15 px-2.5 py-2 text-left text-xs font-bold text-emerald-400 hover:bg-emerald-500/25"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  Add &ldquo;{prefix}
                  {trimmedQ}&rdquo;
                </span>
              </button>
            )}

            {filtered.length === 0 && !canCreate ? (
              <div className="ic-text-muted py-4 text-center text-[11px]">
                No matches
              </div>
            ) : (
              filtered.map((opt) => {
                const checked = values.some(
                  (v) => v.toLowerCase() === opt.value.toLowerCase()
                );
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleValue(opt.value)}
                    className={`ic-row flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                      checked
                        ? "bg-indigo-500/15 font-bold text-indigo-400"
                        : "ic-text-secondary"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          checked
                            ? "border-indigo-500 bg-indigo-600 text-white"
                            : "border-slate-600"
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <span className="truncate">
                        {prefix}
                        {opt.label}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
