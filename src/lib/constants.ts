import type { ExportFormat, SizeUnit } from "./types";

export const DEFAULT_ICON_CATEGORIES = [
  "AI",
  "Backend",
  "Browser",
  "Build Tools",
  "Cloud & DevOps",
  "Companies",
  "Database",
  "Design",
  "Developer",
  "DevOps",
  "Frontend",
  "Gaming",
  "Languages",
  "ML & Data",
  "Native App",
  "Productivity",
  "Security",
  "Social",
  "UI & Navigation",
  "Others",
] as const;

export const DEFAULT_ICON_COLLECTIONS = [
  { slug: "sse", label: "sse: (SSE Official)" },
  { slug: "developer-icons", label: "developer-icons: (Developer Logos)" },
  { slug: "vscode", label: "vscode: (VS Code Icons)" },
  { slug: "material-ui", label: "material-ui: (Material UI Icons)" },
  { slug: "lucide", label: "lucide: (UI Line Icons)" },
  { slug: "brands", label: "brands: (Brand Logos)" },
] as const;

export const EXPORT_FORMAT_META: Array<{
  id: ExportFormat;
  label: string;
  ext: string;
  desc: string;
  supportsQuality: boolean;
  isVector?: boolean;
  isBundle?: boolean;
}> = [
  {
    id: "svg",
    label: "SVG",
    ext: "svg",
    desc: "Scalable optimized vector",
    supportsQuality: false,
    isVector: true,
  },
  {
    id: "webp",
    label: "WebP",
    ext: "webp",
    desc: "Modern fast web image with alpha",
    supportsQuality: true,
  },
  {
    id: "png",
    label: "PNG",
    ext: "png",
    desc: "Lossless raster with transparency",
    supportsQuality: false,
  },
  {
    id: "avif",
    label: "AVIF",
    ext: "avif",
    desc: "Ultra-small next-gen format",
    supportsQuality: true,
  },
  {
    id: "jpeg",
    label: "JPG",
    ext: "jpg",
    desc: "Compressed photo with solid background",
    supportsQuality: true,
  },
  {
    id: "ico",
    label: "ICO",
    ext: "ico",
    desc: "Multi-size favicon (16/32/48/256)",
    supportsQuality: false,
  },
  {
    id: "all",
    label: "All Formats (.ZIP)",
    ext: "zip",
    desc: "SVG + WebP + PNG + AVIF + JPG + ICO",
    supportsQuality: true,
    isBundle: true,
  },
];

export const SIZE_UNITS: Array<{
  id: SizeUnit;
  label: string;
  hint: string;
}> = [
  { id: "px", label: "px", hint: "Pixels (standard web)" },
  { id: "rem", label: "rem", hint: "Root em (default 16px)" },
  { id: "em", label: "em", hint: "Relative em (default 16px)" },
  { id: "pt", label: "pt", hint: "Print points (1pt = 1.333px)" },
  { id: "in", label: "in", hint: "Inches (at DPI)" },
  { id: "cm", label: "cm", hint: "Centimeters (at DPI)" },
  { id: "mm", label: "mm", hint: "Millimeters (at DPI)" },
];

export const QUICK_PIXEL_SIZES = [16, 24, 32, 48, 64, 128, 256, 512, 1024] as const;

export function slugifyIconName(raw: string): string {
  return (raw || "")
    .trim()
    .toLowerCase()
    .replace(/\.svg$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function slugifyCollection(raw: string): string {
  return (raw || "")
    .trim()
    .toLowerCase()
    .replace(/:+$/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function buildQualifiedId(collection: string, shortId: string): string {
  const c = slugifyCollection(collection);
  const s = slugifyIconName(shortId);
  return c ? `${c}:${s}` : s;
}

export function buildCanonicalSlug(collection: string, shortId: string): string {
  const c = slugifyCollection(collection);
  const s = slugifyIconName(shortId);
  if (!c) return s;
  return s.startsWith(`${c}-`) ? s : `${c}-${s}`;
}

export function convertUnitToPixels(
  value: number,
  unit: SizeUnit,
  rootFontSize = 16,
  dpi = 96
): number {
  const safeVal = Number.isFinite(value) && value > 0 ? value : 128;
  const safeRoot = Number.isFinite(rootFontSize) && rootFontSize > 0 ? rootFontSize : 16;
  const safeDpi = Number.isFinite(dpi) && dpi > 0 ? dpi : 96;

  let px = safeVal;
  switch (unit) {
    case "px":
      px = safeVal;
      break;
    case "rem":
    case "em":
      px = safeVal * safeRoot;
      break;
    case "pt":
      px = safeVal * (safeDpi / 72);
      break;
    case "in":
      px = safeVal * safeDpi;
      break;
    case "cm":
      px = (safeVal / 2.54) * safeDpi;
      break;
    case "mm":
      px = (safeVal / 25.4) * safeDpi;
      break;
  }

  return Math.max(8, Math.min(4096, Math.round(px)));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
