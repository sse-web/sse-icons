"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CloudDownload,
  ExternalLink,
  Grid2x2,
  Home,
  Layers,
  LogIn,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useIconsAuth } from "@/components/AuthProvider";
import { useThemeMode } from "@/components/ThemeProvider";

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
  { href: "/collections", label: "Collections / Packs", icon: Layers, keywords: "collections packs vscode material-ui developer-icons prefix" },
];

const ADMIN_LINKS: NavItem[] = [
  { href: "/admin", label: "Manage Icons", icon: Settings2, exact: true, keywords: "admin dashboard manage icons versions deprecate" },
  { href: "/new", label: "New Icon Wizard", icon: PlusCircle, keywords: "new upload paste svg create optimize" },
  { href: "/import", label: "GitHub / Bulk Importer", icon: CloudDownload, keywords: "import github bulk mapper json ts iconsData" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { auth, loading: authLoading, logout } = useIconsAuth();
  const { mode, toggleMode } = useThemeMode();

  const [dockOpen, setDockOpen] = useState(false);
  const [quickFilter, setQuickFilter] = useState("");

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

  const isFocusedAuth = pathname.startsWith("/sign-in");
  const q = quickFilter.trim().toLowerCase();

  const filteredExplore = EXPLORE_LINKS.filter(
    (l) => !q || l.label.toLowerCase().includes(q) || l.keywords.includes(q)
  );
  const filteredAdmin = auth?.isAdmin
    ? ADMIN_LINKS.filter(
        (l) => !q || l.label.toLowerCase().includes(q) || l.keywords.includes(q)
      )
    : [];

  const user = auth?.user ?? null;
  const currentPath =
    typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}`
      : pathname || "/icons";

  function isActiveLink(href: string, exact?: boolean): boolean {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function renderNavLink(item: NavItem) {
    const active = isActiveLink(item.href, item.exact);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setDockOpen(false)}
        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
          active
            ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25"
            : "ic-row ic-text-secondary hover:text-indigo-400"
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  }

  if (isFocusedAuth) {
    return <div className="min-h-screen">{children}</div>;
  }

  return (
    <div className="min-h-screen lg:flex">
      {/* ==================== DESKTOP FIXED LEFT SIDEBAR ==================== */}
      <aside className="ic-sidebar fixed inset-y-0 left-0 z-40 hidden w-64 flex-col lg:flex">
        {/* Brand Header */}
        <div className="ic-divider flex h-16 items-center justify-between gap-2 border-b px-4">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/25">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0 leading-tight">
              <div className="ic-text-primary truncate text-sm font-black tracking-tight">
                SSE ICONS
              </div>
              <div className="ic-text-muted truncate text-[10px]">
                SVG Studio &amp; Packs
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={toggleMode}
            title="Toggle Dark / Light theme"
            className="ic-inset ic-text-secondary flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition hover:border-indigo-500"
          >
            {mode === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-500" />
            )}
          </button>
        </div>

        {/* Sidebar Quick Filter */}
        <div className="p-3 pb-1">
          <div className="relative">
            <Search className="ic-text-muted pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5" />
            <input
              value={quickFilter}
              onChange={(e) => setQuickFilter(e.target.value)}
              placeholder="Find page... (Ctrl+K)"
              className="ic-input w-full rounded-xl py-2 pl-8 pr-3 text-xs"
            />
          </div>
        </div>

        {/* Scrollable Navigation Sections */}
        <div className="flex-1 space-y-5 overflow-y-auto px-3 py-3">
          <div>
            <div className="ic-text-muted px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider">
              Explore
            </div>
            <nav className="space-y-1">
              {filteredExplore.map(renderNavLink)}
            </nav>
          </div>

          {filteredAdmin.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-3 pb-1.5">
                <span className="ic-text-muted text-[10px] font-bold uppercase tracking-wider">
                  Icon Studio
                </span>
                <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[9px] font-bold text-indigo-400">
                  ADMIN
                </span>
              </div>
              <nav className="space-y-1">
                {filteredAdmin.map(renderNavLink)}
              </nav>
            </div>
          )}

          {auth?.accountsUrl && (!q || "accounts sse".includes(q)) && (
            <div>
              <div className="flex items-center justify-between px-3 pb-1.5">
                <span className="ic-text-muted text-[10px] font-bold uppercase tracking-wider">
                  Platform
                </span>
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-400">
                  SSE
                </span>
              </div>
              <a
                href={`${auth.accountsUrl}/account`}
                target="_blank"
                rel="noreferrer"
                className="ic-row ic-text-secondary flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:text-indigo-400"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  SSE Accounts
                </span>
                <ExternalLink className="ic-text-muted h-3 w-3" />
              </a>
            </div>
          )}
        </div>

        {/* Sidebar Footer Account Card */}
        <div className="ic-divider border-t p-3">
          {authLoading ? (
            <div className="ic-inset h-12 animate-pulse rounded-xl" />
          ) : user ? (
            <div className="ic-inset flex items-center justify-between gap-2 rounded-xl p-2">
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
                  <div className="ic-text-primary truncate text-xs font-bold">
                    {user.name}
                  </div>
                  <div className="ic-text-muted truncate text-[10px]">
                    {user.isAdmin ? "SSE Admin" : user.email}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                title="Sign Out"
                className="ic-text-muted shrink-0 rounded-lg p-1.5 transition hover:bg-rose-500/15 hover:text-rose-400"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              href={`/sign-in?next=${encodeURIComponent(currentPath)}`}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-600/25 transition hover:bg-indigo-500"
            >
              <LogIn className="h-4 w-4" />
              Sign In with SSE
            </Link>
          )}
        </div>
      </aside>

      {/* ==================== MOBILE FIXED TOP HEADER (ZERO OVERLAP!) ==================== */}
      <header className="ic-mobile-header flex items-center justify-between gap-2 lg:hidden">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0 leading-tight">
            <span className="ic-text-primary block truncate text-sm font-black tracking-tight">
              SSE ICONS
            </span>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleMode}
            aria-label="Toggle theme"
            className="ic-inset flex h-8 w-8 items-center justify-center rounded-xl"
          >
            {mode === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-500" />
            )}
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => setDockOpen(true)}
              className="ic-inset flex h-8 items-center gap-1.5 rounded-xl pl-1 pr-2 text-xs font-bold"
            >
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.image}
                  alt={user.name}
                  className="h-6 w-6 rounded-lg object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-600 text-[10px] font-black text-white">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
              )}
              {user.isAdmin && (
                <span className="text-[10px] font-extrabold text-indigo-400">
                  Admin
                </span>
              )}
            </button>
          ) : (
            <Link
              href={`/sign-in?next=${encodeURIComponent(currentPath)}`}
              className="inline-flex h-8 items-center gap-1 rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </Link>
          )}
        </div>
      </header>

      {/* ==================== MAIN CONTENT AREA ==================== */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col pt-14 lg:pl-64 lg:pt-0">
        <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
          {children}
        </div>
      </div>

      {/* ==================== MOBILE SLIDE-UP SHEET MENU ==================== */}
      {dockOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 pb-20 backdrop-blur-sm lg:hidden"
          onClick={() => setDockOpen(false)}
        >
          <div
            className="ic-card-solid animate-sheet-up max-h-[75vh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="ic-text-muted px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider">
                Explore
              </div>
              <nav className="space-y-1">
                {filteredExplore.map(renderNavLink)}
              </nav>
            </div>

            {filteredAdmin.length > 0 && (
              <div>
                <div className="flex items-center justify-between px-2 pb-1.5">
                  <span className="ic-text-muted text-[10px] font-bold uppercase tracking-wider">
                    Icon Studio
                  </span>
                  <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[9px] font-bold text-indigo-400">
                    ADMIN
                  </span>
                </div>
                <nav className="space-y-1">
                  {filteredAdmin.map(renderNavLink)}
                </nav>
              </div>
            )}

            <div className="ic-divider border-t pt-3">
              {user ? (
                <div className="ic-inset flex items-center justify-between gap-2 rounded-2xl p-2.5">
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
                      <div className="ic-text-primary truncate text-xs font-bold">
                        {user.name}
                      </div>
                      <div className="ic-text-muted truncate text-[10px]">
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
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-400"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <Link
                  href={`/sign-in?next=${encodeURIComponent(currentPath)}`}
                  onClick={() => setDockOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-2.5 text-xs font-bold text-white"
                >
                  <LogIn className="h-4 w-4" />
                  Sign In with SSE Accounts
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MOBILE FLOATING PILL DOCK (SSE ACCOUNTS STYLE) ==================== */}
      <div className="ic-mobile-dock fixed left-1/2 z-[60] -translate-x-1/2 lg:hidden">
        <div className="ic-card-solid flex items-center rounded-2xl border-slate-700/80 p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-md">
          {dockOpen ? (
            <div className="flex items-center gap-2 px-2">
              <Search className="ic-text-muted h-4 w-4 shrink-0" />
              <input
                autoFocus
                value={quickFilter}
                onChange={(e) => setQuickFilter(e.target.value)}
                placeholder="Find page..."
                className="ic-text-primary w-36 bg-transparent text-xs placeholder:text-slate-500 focus:outline-none"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setDockOpen(true)}
              className="ic-row ic-text-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-95"
            >
              <Search className="h-3.5 w-3.5 text-indigo-400" />
              <span>Find</span>
            </button>
          )}

          <div className="ic-divider mx-1 h-5 w-px border-r" />

          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            aria-label="Toggle Menu"
            className="ic-row ic-text-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition active:scale-95"
          >
            {dockOpen ? (
              <X className="h-4 w-4 text-rose-400" />
            ) : (
              <Menu className="h-4 w-4 text-indigo-400" />
            )}
            <span>Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
