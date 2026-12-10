// @route-desc: Convert and download an icon (or specific version) in SVG, WebP, PNG, AVIF, JPG, ICO, or All-Formats ZIP.
import { NextResponse } from "next/server";
import {
  incrementIconDownloads,
  resolveDownloadableIcon,
} from "@/lib/icons-store";
import { exportIconToFormat } from "@/lib/image-converter";
import { isMongoConfigured } from "@/lib/mongodb";
import type { ExportFormat, SizeUnit } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_FORMATS = new Set<ExportFormat>([
  "svg",
  "webp",
  "png",
  "avif",
  "jpeg",
  "ico",
  "all",
]);

const ALLOWED_UNITS = new Set<SizeUnit>([
  "px",
  "rem",
  "em",
  "pt",
  "in",
  "cm",
  "mm",
]);

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MONGODB_URI is not configured." },
      { status: 503 }
    );
  }

  const { slug } = await context.params;
  const { searchParams } = new URL(req.url);

  const rawFmt = (searchParams.get("format") || "svg").toLowerCase();
  const normalizedFmt = (rawFmt === "jpg" ? "jpeg" : rawFmt) as ExportFormat;
  if (!ALLOWED_FORMATS.has(normalizedFmt)) {
    return NextResponse.json(
      {
        error:
          "Unsupported format. Allowed: svg, webp, png, avif, jpeg, ico, all.",
      },
      { status: 400 }
    );
  }

  const rawUnit = (searchParams.get("unit") || "px").toLowerCase() as SizeUnit;
  const unit: SizeUnit = ALLOWED_UNITS.has(rawUnit) ? rawUnit : "px";
  const version = searchParams.get("version") || undefined;

  // Strictly enforce deprecation lock on server!
  const resolved = await resolveDownloadableIcon(slug, version);
  if (!resolved.ok) {
    return NextResponse.json(
      {
        error: resolved.error,
        deprecated: resolved.status === 410,
        replacementSlug: resolved.replacementSlug ?? null,
      },
      { status: resolved.status, headers: { "Cache-Control": "no-store" } }
    );
  }

  const widthValue = Number(searchParams.get("width") || 256);
  const heightValue = Number(searchParams.get("height") || widthValue);
  const rootFontSize = Number(searchParams.get("rootFontSize") || 16);
  const dpi = Number(searchParams.get("dpi") || 96);
  const scale = Number(searchParams.get("scale") || 1);
  const quality = Number(searchParams.get("quality") || 90);
  const paddingPercent = Number(searchParams.get("padding") || 0);
  const borderRadiusPercent = Number(searchParams.get("radius") || 0);
  const background = (searchParams.get("bg") || "transparent").trim();
  const colorOverride = (searchParams.get("color") || "").trim();
  const inline = searchParams.get("inline") === "1";

  try {
    const exported = await exportIconToFormat({
      svg: resolved.svg,
      slug: resolved.slug,
      version: resolved.version,
      format: normalizedFmt,
      widthValue: Number.isFinite(widthValue) && widthValue > 0 ? widthValue : 256,
      heightValue: Number.isFinite(heightValue) && heightValue > 0 ? heightValue : 256,
      unit,
      rootFontSize: Number.isFinite(rootFontSize) && rootFontSize > 0 ? rootFontSize : 16,
      dpi: Number.isFinite(dpi) && dpi > 0 ? dpi : 96,
      scale: Number.isFinite(scale) && scale > 0 ? scale : 1,
      quality: Number.isFinite(quality) ? quality : 90,
      paddingPercent: Number.isFinite(paddingPercent) ? paddingPercent : 0,
      borderRadiusPercent: Number.isFinite(borderRadiusPercent)
        ? borderRadiusPercent
        : 0,
      background,
      colorOverride,
    });

    if (!inline) {
      void incrementIconDownloads(resolved.slug);
    }

    return new NextResponse(new Uint8Array(exported.buffer), {
      status: 200,
      headers: {
        "Content-Type": exported.contentType,
        "Content-Disposition": `${
          inline ? "inline" : "attachment"
        }; filename="${exported.filename}"`,
        "X-SSE-Icon-Version": resolved.version,
        "X-SSE-Icon-Dimensions": `${exported.pixelWidth}x${exported.pixelHeight}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not convert icon to requested format.",
      },
      { status: 500 }
    );
  }
}
