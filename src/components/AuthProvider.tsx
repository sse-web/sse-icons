"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import type { AuthStateResponse } from "@/lib/types";

interface AuthContextValue {
  auth: AuthStateResponse | null;
  loading: boolean;
  refreshAuth: () => Promise<AuthStateResponse | null>;
  logout: () => Promise<void>;
}

const AuthCtx = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [auth, setAuth] = useState<AuthStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const ssoTriggeredRef = useRef(false);

  const refreshAuth = useCallback(async (): Promise<AuthStateResponse | null> => {
    try {
      const res = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "include",
      });
      if (!res.ok) return null;
      const data = (await res.json()) as AuthStateResponse;
      setAuth(data);

      // Only triggers if server explicitly has NEXT_PUBLIC_AUTO_SSO="true"
      if (
        !data.loggedIn &&
        data.autoSsoEligible &&
        !ssoTriggeredRef.current &&
        typeof window !== "undefined" &&
        !window.location.pathname.startsWith("/sign-in")
      ) {
        const tried = window.sessionStorage.getItem("sse_icons_auto_sso_tried");
        if (!tried) {
          ssoTriggeredRef.current = true;
          window.sessionStorage.setItem("sse_icons_auto_sso_tried", "1");
          const current = `${window.location.pathname}${window.location.search}`;
          window.location.replace(
            `/api/auth/sse/login?silent=1&next=${encodeURIComponent(current)}`
          );
          return data;
        }
      }

      if (data.loggedIn && typeof window !== "undefined") {
        window.sessionStorage.removeItem("sse_icons_auto_sso_tried");
      }

      return data;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [pathname, refreshAuth]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => {});
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("sse_icons_auto_sso_tried", "1");
    }
    await refreshAuth();
  }, [refreshAuth]);

  return (
    <AuthCtx.Provider value={{ auth, loading, refreshAuth, logout }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useIconsAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useIconsAuth must be used inside AuthProvider");
  return ctx;
}
