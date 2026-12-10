"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CloudDownload,
  ExternalLink,
  FolderKanban,
  Grid2x2,
  Home,
  Layers,
  LogIn,
  LogOut,
  Menu,
  Monitor,
  Moon,
  PlusCircle,
  Search,
  Settings2,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  Tag,
  X,
} from "lucide-react";
import { useIconsAuth } from "@/components/AuthProvider";
import { ThemeCustomizer } from "@/components/ThemeCustomizer";
import {
  DEFAULT_THEME_STATE,
  PRIMARY_COLORS,
  THEME_PRESETS,
  type ThemeState,
  applyThemeToDocument,
  loadSavedTheme,
  saveThemeState,
} from "@/lib/theme-config";

interface NavItem {
  href: string;
  label: string;
  icon: typeof Home;
  exact?: boolean;
  keywords: string;
}

const EXPLORE_LINKS: NavItem[] = [
  { href: "/", label: "Overview", icon: Home, exact: true, keywords: "home overview start" },
  { href: "/icons", label: "Icons Library", icon: Grid2x2, keywords: "icons svg download webp png search" },
  { href: "/collections", label: "Collections", icon: Layers, keywords: "collections packs vscode material-ui developer-icons prefix" },
  { href: "/categories", label: "Categories", icon: FolderKanban, keywords: "categories organize edit delete" },
  { href: "/tags", label: "Tags", icon: Tag, keywords: "tags keywords labels edit delete" },
];

const ADMIN_LINKS: NavItem[] = [
  { href: "/admin", label: "Manage Icons", icon: Settings2, exact: true, keywords: "admin dashboard manage icons versions deprecate" },
  { href: "/new", label: "New Icon", icon: PlusCircle, keywords: "new upload paste svg create optimize" },
  { href: "/import", label: "Bulk Importer", icon: CloudDownload, keywords: "import github bulk mapper json ts iconsData" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { auth, loading: authLoading, logout } = useIconsAuth();

  const [dockOpen, setDockOpen] = useState(false);
  const [quickFilter, setQuickFilter] = useState("");
  const [theme, setTheme] = useState<ThemeState>(DEFAULT_THEME_STATE);

  useEffect(() => {
    const initial = loadSavedTheme();
    setTheme(initial);
    applyThemeToDocument(initial);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    function handleSystemChange() {
      const latest = loadSavedTheme();
      if (latest.mode === "system") {
        applyThemeToDocument(latest);
      }
    }
    media.addEventListener("change", handleSystemChange);
    return () => media.removeEventListener("change", handleSystemChange);
  }, []);

  function updateTheme(next: ThemeState) {
    setTheme(next);
    saveThemeState(next);
    applyThemeToDocument(next);
  }

  useEffect(() => {
    setDockOpen(false);
    setQuickFilter("");
  }, [pathname]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setDockOpen((v) => !v);
      }
      if (e.key === "Escape") {
        setDockOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const isFocusedAuthFlow = pathname.startsWith("/sign-in");
  const q = quickFilter.trim().toLowerCase();

  const filteredExplore = q
    ? EXPLORE_LINKS.filter(
        (l) => l.label.toLowerCase().includes(q) || l.keywords.includes(q)
      )
    : EXPLORE_LINKS;

  const filteredAdmin = auth?.isAdmin
    ? q
      ? ADMIN_LINKS.filter(
          (l) => l.label.toLowerCase().includes(q) || l.keywords.includes(q)
        )
      : ADMIN_LINKS
    : [];

  const activePrimaryColor =
    PRIMARY_COLORS.find((c) => c.id === theme.primary) || PRIMARY_COLORS[12];
  const activePresetLabel =
    THEME_PRESETS.find((p) => p.id === theme.preset)?.label || "Custom";

  const user = auth?.user ?? null;
  const currentPath =
    typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}`
      : pathname || "/icons";

  function renderNavLink(item: NavItem, staggerIdx = 0) {
    const active = item.exact
      ? pathname === item.href
      : pathname === item.href ||
        (item.href !== "/" && pathname.startsWith(`${item.href}/`));
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setDockOpen(false)}
        style={{ animationDelay: `${Math.min(staggerIdx * 28, 280)}ms` }}
        className={`animate-menu-item flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
          active
            ? "bg-indigo-600/20 text-indigo-300"
            : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#07090e] text-slate-100 lg:flex">
      {/* ==================== DESKTOP FIXED LEFT SIDEBAR (EXACT SSE ACCOUNTS) ==================== */}
      <aside className="hidden border-slate-800/80 bg-[#0a0d14] lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-800/80 lg:bg-[#0a0d14]">
        <div className="flex h-16 items-center justify-between gap-1 border-b border-slate-800/80 px-3.5">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-extrabold text-white shadow-lg shadow-indigo-500/25">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-bold text-white">
                SSE Icons
              </div>
              <div className="truncate text-[11px] text-slate-400">
                SVG Registry &amp; Studio
              </div>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-1">
            <ThemeCustomizer theme={theme} onChange={updateTheme} align="left" />
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              value={quickFilter}
              onChange={(e) => setQuickFilter(e.target.value)}
              placeholder="Quick jump (Ctrl+K)..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950/90 py-2 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Explore
            </div>
            <nav className="space-y-1">
              {filteredExplore.map((item, i) => renderNavLink(item, i))}
            </nav>
          </div>

          {filteredAdmin.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-3 pb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Icon Studio
                </span>
                <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[9px] font-bold text-indigo-300">
                  ADMIN
                </span>
              </div>
              <nav className="space-y-1">
                {filteredAdmin.map((item, i) => renderNavLink(item, i))}
              </nav>
            </div>
          )}

          {auth?.accountsUrl && (!q || "accounts sse".includes(q)) && (
            <div>
              <div className="flex items-center justify-between px-3 pb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Platform
                </span>
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                  SSE
                </span>
              </div>
              <a
                href={`${auth.accountsUrl}/account`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800/70 hover:text-white"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span className="truncate">SSE Accounts</span>
                </span>
                <ExternalLink className="h-3 w-3 shrink-0 text-slate-500" />
              </a>
            </div>
          )}
        </div>

        {/* Sidebar Account Footer */}
        <div className="space-y-3 border-t border-slate-800/80 p-3">
          {authLoading ? (
            <div className="h-11 animate-pulse rounded-xl bg-slate-800/70" />
          ) : user ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-2">
              <div className="flex min-w-0 items-center gap-2.5">
                {user.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.image}
                    alt={user.name}
                    className="h-8 w-8 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    {user.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-white">
                    {user.name}
                  </div>
                  <div className="truncate text-[10px] text-slate-400">
                    {user.isAdmin ? "SSE Admin" : user.email}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                title="Sign Out"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              href={`/sign-in?next=${encodeURIComponent(currentPath)}`}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              <LogIn className="h-4 w-4" />
              Sign In
            </Link>
          )}
        </div>
      </aside>

      {/* ==================== FIXED MOBILE TOP HEADER (EXACT SSE ACCOUNTS) ==================== */}
      <header className="sse-mobile-header flex items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0a0d14]/90 backdrop-blur-md lg:hidden">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-[11px] font-extrabold text-white shadow-md shadow-indigo-500/25">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-sm font-extrabold tracking-tight text-white">
              SSE Icons
            </div>
            <div className="flex items-center gap-1 text-[10px] text-slate-400">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: activePrimaryColor.c500 }}
              />
              <span className="truncate">
                {user ? user.name : activePresetLabel}
              </span>
            </div>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5">
          <ThemeCustomizer theme={theme} onChange={updateTheme} align="right" />

          <button
            type="button"
            onClick={() =>
              updateTheme({
                ...theme,
                mode: theme.mode === "light" ? "dark" : "light",
              })
            }
            aria-label="Toggle Dark or Light Mode"
            className="rounded-xl border border-slate-800 bg-slate-900/90 p-2 text-slate-200 transition hover:border-indigo-500 active:scale-95"
          >
            {theme.mode === "light" ? (
              <Moon className="h-4 w-4 text-indigo-400" />
            ) : (
              <Sun className="h-4 w-4 text-amber-400" />
            )}
          </button>
        </div>
      </header>

      {/* ==================== MAIN CONTENT WRAPPER ==================== */}
      <div className="sse-main-shell flex min-w-0 flex-1 flex-col lg:pl-64">
        <main
          className={`mx-auto w-full max-w-5xl flex-1 pt-5 sm:px-6 lg:px-8 lg:pt-8 ${
            isFocusedAuthFlow ? "sse-main-content-compact" : "sse-main-content"
          }`}
        >
          {children}
        </main>
      </div>

      {/* ==================== MOBILE SLIDE-UP SHEET (EXACT SSE ACCOUNTS) ==================== */}
      {dockOpen && !isFocusedAuthFlow && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden">
          <div
            className="animate-backdrop-in fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={() => setDockOpen(false)}
          />
          <div className="animate-sheet-up sse-mobile-sheet relative z-10 overflow-y-auto rounded-t-3xl border-t border-slate-800 bg-[#0b0e16] pt-4 shadow-2xl">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-700" />

            {/* Theme Status + Light / Dark / System Switcher Strip */}
            <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-extrabold text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-white">
                    SSE Icons
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {activePresetLabel} · {activePrimaryColor.label}
                  </div>
                </div>
              </div>

              <div className="flex items-center rounded-xl border border-slate-800 bg-slate-900 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => updateTheme({ ...theme, mode: "light" })}
                  className={`rounded-lg p-1.5 transition ${
                    theme.mode === "light"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-400"
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateTheme({ ...theme, mode: "dark" })}
                  className={`rounded-lg p-1.5 transition ${
                    theme.mode === "dark"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-400"
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateTheme({ ...theme, mode: "system" })}
                  className={`rounded-lg p-1.5 transition ${
                    theme.mode === "system"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-400"
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Account Box */}
            <div className="mb-4">
              {authLoading ? (
                <div className="h-12 animate-pulse rounded-2xl bg-slate-900/70" />
              ) : user ? (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {user.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.image}
                        alt={user.name}
                        className="h-8 w-8 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                        {user.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">
                        {user.name}
                      </div>
                      <div className="truncate text-[10px] text-slate-400">
                        {user.isAdmin ? "SSE Admin" : user.email}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDockOpen(false);
                      void logout();
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-3">
                  <div className="text-xs text-slate-300">
                    Sign in to SSE Icons
                  </div>
                  <Link
                    href={`/sign-in?next=${encodeURIComponent(currentPath)}`}
                    onClick={() => setDockOpen(false)}
                    className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    Sign In
                  </Link>
                </div>
              )}
            </div>

            {/* Explore Links */}
            <div className="space-y-1">
              {filteredExplore.map((item, i) => renderNavLink(item, i))}
            </div>

            {/* Admin Studio Links */}
            {filteredAdmin.length > 0 && (
              <div className="mt-4 border-t border-slate-800/80 pt-4">
                <div className="flex items-center gap-1.5 px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <Shield className="h-3 w-3 text-indigo-400" />
                  Icon Studio (Admin)
                </div>
                <div className="space-y-1">
                  {filteredAdmin.map((item, i) =>
                    renderNavLink(item, i + filteredExplore.length)
                  )}
                </div>
              </div>
            )}

            {/* Platform Link */}
            {auth?.accountsUrl && (
              <div className="mt-4 border-t border-slate-800/80 pt-4">
                <a
                  href={`${auth.accountsUrl}/account`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800/70 hover:text-white"
                >
                  <span className="flex items-center gap-2.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    SSE Accounts
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MOBILE FLOATING DOCK (ZERO AUTOFOCUS!) ==================== */}
      {!isFocusedAuthFlow && (
        <div className="sse-mobile-dock fixed left-1/2 z-[60] -translate-x-1/2 lg:hidden">
          <div className="flex items-center rounded-2xl border border-slate-700/80 bg-[#111520]/95 p-1.5 shadow-[0_10px_35px_rgba(0,0,0,0.65)] backdrop-blur-md">
            {dockOpen ? (
              <div className="flex items-center gap-2 px-2">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  value={quickFilter}
                  onChange={(e) => setQuickFilter(e.target.value)}
                  placeholder="Find page..."
                  className="w-36 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setDockOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800/80 active:scale-95"
              >
                <Search className="h-3.5 w-3.5 text-indigo-400" />
                <span>Find</span>
              </button>
            )}

            <div className="mx-1 h-5 w-px bg-slate-700/80" />

            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800/80 active:scale-95"
            >
              <span
                className={`inline-flex transition-transform duration-300 ${
                  dockOpen ? "rotate-90" : "rotate-0"
                }`}
              >
                {dockOpen ? (
                  <X className="h-4 w-4 text-rose-400" />
                ) : (
                  <Menu className="h-4 w-4 text-indigo-400" />
                )}
              </span>
              <span>Menu</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
