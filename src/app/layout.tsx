import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { AuthProvider } from "@/components/AuthProvider";
import { ThemeProvider } from "@/components/ThemeProvider";

export const metadata: Metadata = {
  title: "SSE Icons — Versioned SVG Studio, Collections & Multi-Format Exporter",
  description:
    "Browse optimized SVG icon packs (vscode:, material-ui:, developer-icons:), inspect SemVer versions, and export SVG, WebP, PNG, AVIF, JPG, ICO, or All-Formats ZIP.",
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
            <AppShell>{children}</AppShell>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
