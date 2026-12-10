"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  ExternalLink,
  Grid2x2,
  LogIn,
  LogOut,
  Moon,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { useIconsAuth } from "@/components/AuthProvider";
import { useThemeMode } from "@/components/ThemeProvider";

export function TopNav() {
  const pathname = usePathname();
  const { auth, loading, logout } = useIconsAuth();
  const { mode, toggleMode } = useThemeMode();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const currentPath =
    typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}`
      : pathname || "/icons";

  const user = auth?.user ?? null;

  return (
    <header className="ic-nav sticky top-0 z-40">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand + Primary Nav */}
        <div className="flex min-w-0 items-center gap-4">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md shadow-blue-600/25">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <span className="ic-text-primary block text-sm font-black tracking-tight">
                SSE ICONS
              </span>
              <span className="ic-text-muted hidden text-[10px] sm:block">
                Versioned SVG Registry
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-1">
            <Link
              href="/icons"
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                pathname.startsWith("/icons")
                  ? "bg-blue-500/15 text-blue-400"
                  : "ic-text-secondary hover:text-blue-400"
              }`}
            >
              <Grid2x2 className="h-3.5 w-3.5" />
              Icons
            </Link>

            {auth?.isAdmin && (
              <Link
                href="/admin"
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  pathname.startsWith("/admin")
                    ? "bg-blue-500/15 text-blue-400"
                    : "ic-text-secondary hover:text-blue-400"
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}
          </nav>
        </div>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleMode}
            aria-label="Toggle theme"
            className="ic-inset ic-text-secondary flex h-8 w-8 items-center justify-center rounded-xl transition hover:border-blue-500/60"
          >
            {mode === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-blue-600" />
            )}
          </button>

          {loading ? (
            <div className="ic-inset h-8 w-20 animate-pulse rounded-xl" />
          ) : user ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="ic-inset ic-text-primary flex h-8 items-center gap-1.5 rounded-xl pl-1 pr-2 text-xs font-bold transition hover:border-blue-500/60"
              >
                {user.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.image}
                    alt={user.name}
                    className="h-6 w-6 rounded-lg object-cover"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-600/20 text-[10px] font-black text-blue-400">
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="hidden max-w-[110px] truncate sm:inline">
                  {user.username ? `@${user.username}` : user.name}
                </span>
                <ChevronDown
                  className={`ic-text-muted h-3.5 w-3.5 transition-transform ${
                    menuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {menuOpen && (
                <div className="ic-card absolute right-0 top-10 z-50 w-64 rounded-2xl p-2 shadow-2xl">
                  <div className="ic-divider border-b px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="ic-text-primary truncate text-xs font-extrabold">
                        {user.name}
                      </span>
                      {user.isAdmin && (
                        <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[9px] font-bold uppercase text-blue-400">
                          SSE Admin
                        </span>
                      )}
                    </div>
                    <div className="ic-text-muted mt-0.5 truncate text-[10px]">
                      {user.email}
                    </div>
                  </div>

                  <div className="mt-1.5 space-y-1">
                    <Link
                      href="/icons"
                      onClick={() => setMenuOpen(false)}
                      className="ic-row ic-text-secondary flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold"
                    >
                      <Grid2x2 className="h-3.5 w-3.5 text-blue-400" />
                      Browse Icons
                    </Link>

                    {user.isAdmin && (
                      <Link
                        href="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="ic-row ic-text-secondary flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold"
                      >
                        <Shield className="h-3.5 w-3.5 text-emerald-400" />
                        Admin Panel
                      </Link>
                    )}

                    {auth?.accountsUrl && (
                      <a
                        href={`${auth.accountsUrl}/account`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => setMenuOpen(false)}
                        className="ic-row ic-text-secondary flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold"
                      >
                        <span className="flex items-center gap-2">
                          <ShieldCheck className="h-3.5 w-3.5 text-blue-400" />
                          SSE Accounts
                        </span>
                        <ExternalLink className="ic-text-muted h-3 w-3" />
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        void logout();
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href={`/sign-in?next=${encodeURIComponent(currentPath)}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-bold text-white shadow-sm shadow-blue-600/25 transition hover:bg-blue-500"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
