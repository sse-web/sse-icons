import JSZip from "jszip";
import sharp from "sharp";
import { convertUnitToPixels } from "./constants";
import type { ExportFormat, SizeUnit } from "./types";

export interface ExportIconOptions {
  svg: string;
  slug: string;
  version: string;
  format: ExportFormat;
  widthValue: number;
  heightValue: number;
  unit: SizeUnit;
  rootFontSize: number;
  dpi: number;
  scale: number;
  quality: number;
  paddingPercent: number;
  background: string; // "transparent" or "#rrggbb"
  borderRadiusPercent: number; // 0..50
  colorOverride: string; // "" or "#rrggbb"
}

export interface ExportIconResult {
  buffer: Buffer;
  contentType: string;
  filename: string;
  pixelWidth: number;
  pixelHeight: number;
}

function isHexColor(val: string): boolean {
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(val.trim());
}

function parseHexToRgba(hex: string): { r: number; g: number; b: number; alpha: number } {
  const clean = hex.trim().replace(/^#/, "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const n = parseInt(full, 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
    alpha: 1,
  };
}

function tintSvgMarkup(svg: string, hexColor: string): string {
  if (!isHexColor(hexColor)) return svg;
  const color = hexColor.trim();
  let out = svg
    .replace(/\bcurrentColor\b/gi, color)
    .replace(/\bfill\s*=\s*"(?!none|transparent|url\()([^"]+)"/gi, `fill="${color}"`)
    .replace(/\bstroke\s*=\s*"(?!none|transparent|url\()([^"]+)"/gi, `stroke="${color}"`);

  // Also ensure root <svg> carries color & fill fallback for path-only SVGs
  out = out.replace(/<svg\b([^>]*)>/i, (_full, attrs: string) => {
    const cleaned = attrs.replace(/\sstyle\s*=\s*"[^"]*"/gi, "");
    return `<svg${cleaned} style="color:${color}">`;
  });
  return out;
}

/**
 * Wraps the sanitized SVG inside a clean outer SVG viewport with exact target
 * width/height, padding, optional solid background, and rounded corners.
 */
function buildStyledSvg(params: {
  svg: string;
  widthPx: number;
  heightPx: number;
  paddingPercent: number;
  background: string;
  borderRadiusPercent: number;
  colorOverride: string;
  forceSolidBg?: string;
}): string {
  const tinted = params.colorOverride
    ? tintSvgMarkup(params.svg, params.colorOverride)
    : params.svg;

  const w = params.widthPx;
  const h = params.heightPx;
  const padFrac = Math.max(0, Math.min(40, params.paddingPercent)) / 100;
  const padX = Math.round(w * padFrac);
  const padY = Math.round(h * padFrac);
  const innerW = Math.max(4, w - padX * 2);
  const innerH = Math.max(4, h - padY * 2);

  const bgColor = isHexColor(params.background)
    ? params.background.trim()
    : params.forceSolidBg || "";
  const radiusFrac = Math.max(0, Math.min(50, params.borderRadiusPercent)) / 100;
  const rx = Math.round(Math.min(w, h) * radiusFrac);

  // If no background, no padding, no corner radius, and no forced bg, return clean resized root SVG
  if (!bgColor && padX === 0 && padY === 0 && rx === 0) {
    return tinted.replace(/<svg\b([^>]*)>/i, (_m, attrs: string) => {
      const stripped = attrs
        .replace(/\swidth\s*=\s*["'][^"']*["']/gi, "")
        .replace(/\sheight\s*=\s*["'][^"']*["']/gi, "");
      return `<svg${stripped} width="${w}" height="${h}">`;
    });
  }

  // Strip outer <svg ...> wrapper attributes for nested <svg> placement
  const innerSvg = tinted.replace(/<svg\b([^>]*)>/i, (_m, attrs: string) => {
    const stripped = attrs
      .replace(/\swidth\s*=\s*["'][^"']*["']/gi, "")
      .replace(/\sheight\s*=\s*["'][^"']*["']/gi, "")
      .replace(/\sx\s*=\s*["'][^"']*["']/gi, "")
      .replace(/\sy\s*=\s*["'][^"']*["']/gi, "");
    return `<svg${stripped} x="${padX}" y="${padY}" width="${innerW}" height="${innerH}">`;
  });

  const clipId = "sse-icon-clip";
  const clipDefs =
    rx > 0
      ? `<defs><clipPath id="${clipId}"><rect x="0" y="0" width="${w}" height="${h}" rx="${rx}" ry="${rx}"/></clipPath></defs>`
      : "";
  const bgRect = bgColor
    ? `<rect x="0" y="0" width="${w}" height="${h}"${rx > 0 ? ` rx="${rx}" ry="${rx}"` : ""} fill="${bgColor}"/>`
    : "";
  const groupOpen = rx > 0 ? `<g clip-path="url(#${clipId})">` : "<g>";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${clipDefs}${groupOpen}${bgRect}${innerSvg}</g></svg>`;
}

async function renderSvgToPng(
  styledSvg: string,
  widthPx: number,
  heightPx: number
): Promise<Buffer> {
  // Choose high SVG render density so small viewBoxes rasterize razor-sharp at large sizes
  const targetMax = Math.max(widthPx, heightPx);
  const density = Math.max(144, Math.min(600, Math.round((targetMax / 24) * 36)));

  return sharp(Buffer.from(styledSvg, "utf8"), { density })
    .resize(widthPx, heightPx, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/**
 * Builds a standards-compliant multi-resolution Windows/Browser `.ico` binary
 * containing PNG-encoded frames (16, 32, 48, and up to 256px).
 */
function buildIcoFromPngFrames(
  frames: Array<{ size: number; png: Buffer }>
): Buffer {
  const count = frames.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  let offset = headerSize + count * dirEntrySize;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(count, 4);

  const dirEntries: Buffer[] = [];
  for (const frame of frames) {
    const entry = Buffer.alloc(dirEntrySize);
    const dim = frame.size >= 256 ? 0 : frame.size;
    entry.writeUInt8(dim, 0); // width (0 = 256)
    entry.writeUInt8(dim, 1); // height (0 = 256)
    entry.writeUInt8(0, 2); // color palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(frame.png.length, 8); // bytes in resource
    entry.writeUInt32LE(offset, 12); // offset
    offset += frame.png.length;
    dirEntries.push(entry);
  }

  return Buffer.concat([header, ...dirEntries, ...frames.map((f) => f.png)]);
}

async function generateMultiSizeIco(
  baseOpts: Omit<Parameters<typeof buildStyledSvg>[0], "widthPx" | "heightPx">,
  requestedMaxPx: number
): Promise<Buffer> {
  const baseSizes = [16, 32, 48];
  const clampedReq = Math.min(256, Math.max(16, requestedMaxPx));
  const uniqueSizes = Array.from(new Set([...baseSizes, clampedReq])).sort(
    (a, b) => a - b
  );

  const frames = await Promise.all(
    uniqueSizes.map(async (sz) => {
      const svgForSize = buildStyledSvg({
        ...baseOpts,
        widthPx: sz,
        heightPx: sz,
      });
      const png = await renderSvgToPng(svgForSize, sz, sz);
      return { size: sz, png };
    })
  );

  return buildIcoFromPngFrames(frames);
}

export async function exportIconToFormat(
  opts: ExportIconOptions
): Promise<ExportIconResult> {
  const safeScale = Math.max(1, Math.min(4, Math.round(opts.scale || 1)));
  const baseW = convertUnitToPixels(
    opts.widthValue,
    opts.unit,
    opts.rootFontSize,
    opts.dpi
  );
  const baseH = convertUnitToPixels(
    opts.heightValue,
    opts.unit,
    opts.rootFontSize,
    opts.dpi
  );
  const pixelWidth = Math.min(4096, baseW * safeScale);
  const pixelHeight = Math.min(4096, baseH * safeScale);
  const quality = Math.max(10, Math.min(100, Math.round(opts.quality || 90)));

  const baseName = `${opts.slug}-v${opts.version}-${pixelWidth}x${pixelHeight}`;
  const commonStyle = {
    svg: opts.svg,
    paddingPercent: opts.paddingPercent,
    background: opts.background,
    borderRadiusPercent: opts.borderRadiusPercent,
    colorOverride: opts.colorOverride,
  };

  if (opts.format === "svg") {
    const outSvg = buildStyledSvg({
      ...commonStyle,
      widthPx: pixelWidth,
      heightPx: pixelHeight,
    });
    return {
      buffer: Buffer.from(outSvg, "utf8"),
      contentType: "image/svg+xml; charset=utf-8",
      filename: `${baseName}.svg`,
      pixelWidth,
      pixelHeight,
    };
  }

  const styledSvg = buildStyledSvg({
    ...commonStyle,
    widthPx: pixelWidth,
    heightPx: pixelHeight,
  });

  if (opts.format === "png") {
    const pngBuf = await renderSvgToPng(styledSvg, pixelWidth, pixelHeight);
    return {
      buffer: pngBuf,
      contentType: "image/png",
      filename: `${baseName}.png`,
      pixelWidth,
      pixelHeight,
    };
  }

  if (opts.format === "webp") {
    const pngBuf = await renderSvgToPng(styledSvg, pixelWidth, pixelHeight);
    const webpBuf = await sharp(pngBuf)
      .webp({ quality, effort: 5 })
      .toBuffer();
    return {
      buffer: webpBuf,
      contentType: "image/webp",
      filename: `${baseName}.webp`,
      pixelWidth,
      pixelHeight,
    };
  }

  if (opts.format === "avif") {
    const pngBuf = await renderSvgToPng(styledSvg, pixelWidth, pixelHeight);
    const avifBuf = await sharp(pngBuf)
      .avif({ quality, effort: 4 })
      .toBuffer();
    return {
      buffer: avifBuf,
      contentType: "image/avif",
      filename: `${baseName}.avif`,
      pixelWidth,
      pixelHeight,
    };
  }

  if (opts.format === "jpeg") {
    const jpegBgHex = isHexColor(opts.background) ? opts.background : "#ffffff";
    const jpegSvg = buildStyledSvg({
      ...commonStyle,
      widthPx: pixelWidth,
      heightPx: pixelHeight,
      forceSolidBg: jpegBgHex,
    });
    const pngBuf = await renderSvgToPng(jpegSvg, pixelWidth, pixelHeight);
    const bgRgba = parseHexToRgba(jpegBgHex);
    const jpgBuf = await sharp(pngBuf)
      .flatten({ background: { r: bgRgba.r, g: bgRgba.g, b: bgRgba.b } })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer();
    return {
      buffer: jpgBuf,
      contentType: "image/jpeg",
      filename: `${baseName}.jpg`,
      pixelWidth,
      pixelHeight,
    };
  }

  if (opts.format === "ico") {
    const icoBuf = await generateMultiSizeIco(
      commonStyle,
      Math.max(pixelWidth, pixelHeight)
    );
    return {
      buffer: icoBuf,
      contentType: "image/x-icon",
      filename: `${opts.slug}-v${opts.version}.ico`,
      pixelWidth: Math.min(256, pixelWidth),
      pixelHeight: Math.min(256, pixelHeight),
    };
  }

  // format === "all": Bundle EVERY format into a single ZIP archive!
  const pngBuf = await renderSvgToPng(styledSvg, pixelWidth, pixelHeight);
  const jpegBgHex = isHexColor(opts.background) ? opts.background : "#ffffff";
  const bgRgba = parseHexToRgba(jpegBgHex);

  const [webpBuf, avifBuf, jpgBuf, icoBuf] = await Promise.all([
    sharp(pngBuf).webp({ quality, effort: 5 }).toBuffer(),
    sharp(pngBuf).avif({ quality, effort: 4 }).toBuffer(),
    sharp(pngBuf)
      .flatten({ background: { r: bgRgba.r, g: bgRgba.g, b: bgRgba.b } })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer(),
    generateMultiSizeIco(commonStyle, Math.max(pixelWidth, pixelHeight)),
  ]);

  const zip = new JSZip();
  zip.file(`${baseName}.svg`, styledSvg);
  zip.file(`${baseName}.png`, pngBuf);
  zip.file(`${baseName}.webp`, webpBuf);
  zip.file(`${baseName}.avif`, avifBuf);
  zip.file(`${baseName}.jpg`, jpgBuf);
  zip.file(`${opts.slug}-v${opts.version}.ico`, icoBuf);
  zip.file(
    "manifest.json",
    JSON.stringify(
      {
        slug: opts.slug,
        version: opts.version,
        dimensionsPx: { width: pixelWidth, height: pixelHeight },
        requestedInput: {
          width: opts.widthValue,
          height: opts.heightValue,
          unit: opts.unit,
          scale: safeScale,
          quality,
          paddingPercent: opts.paddingPercent,
          borderRadiusPercent: opts.borderRadiusPercent,
          background: opts.background,
          colorOverride: opts.colorOverride || null,
        },
        files: [
          `${baseName}.svg`,
          `${baseName}.png`,
          `${baseName}.webp`,
          `${baseName}.avif`,
          `${baseName}.jpg`,
          `${opts.slug}-v${opts.version}.ico`,
        ],
        generatedBy: "SSE Icons",
        generatedAt: new Date().toISOString(),
      },
      null,
      2
    )
  );

  const zipBuf = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  return {
    buffer: zipBuf,
    contentType: "application/zip",
    filename: `${baseName}-all-formats.zip`,
    pixelWidth,
    pixelHeight,
  };
}
