import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { TopNav } from "@/components/TopNav";

export const metadata: Metadata = {
  title: "SSE Icons — Versioned SVG Registry, Optimizer & Multi-Format Exporter",
  description:
    "Browse optimized SVG icons by category and tags, inspect SemVer version history, and download in SVG, WebP, PNG, AVIF, JPG, ICO, or All-Formats ZIP at any size.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <ThemeProvider>
          <AuthProvider>
            <TopNav />
            {children}
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
