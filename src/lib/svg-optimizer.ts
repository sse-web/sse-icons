import { optimize, type PluginConfig } from "svgo";
import type { OptimizationOptions, OptimizationPreset } from "./types";

const MAX_SVG_BYTES = 512 * 1024; // 512 KB max raw SVG upload

export interface SvgOptimizationResult {
  rawSvg: string;
  optimizedSvg: string;
  originalBytes: number;
  optimizedBytes: number;
  savedBytes: number;
  savedPercent: number;
  viewBox: string;
  presetUsed: OptimizationPreset | "none";
}

function stripDangerousMarkup(raw: string): string {
  let out = raw.trim();

  // Remove XML BOM if present
  out = out.replace(/^\uFEFF/, "");

  // Reject XML Entity Expansion / XXE bombs before parsing
  if (/<!\s*(DOCTYPE|ENTITY)\b/i.test(out)) {
    throw new Error(
      "SVG contains forbidden <!DOCTYPE> or <!ENTITY> declarations. Remove them before uploading."
    );
  }

  // Strip dangerous elements
  out = out.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  out = out.replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, "");
  out = out.replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "");
  out = out.replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, "");
  out = out.replace(/<embed\b[^>]*\/?>/gi, "");

  // Strip inline event handlers and javascript: / vbscript: URIs
  out = out.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  out = out.replace(
    /\b(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript|vbscript|data:text\/html)[^"]*"|'\s*(?:javascript|vbscript|data:text\/html)[^']*')/gi,
    ""
  );

  return out.trim();
}

function ensureSvgRootAndViewBox(svg: string): { svg: string; viewBox: string } {
  const openTagMatch = svg.match(/<svg\b([^>]*)>/i);
  if (!openTagMatch || !/<\/svg>\s*$/i.test(svg)) {
    throw new Error("Input must be a valid <svg>...</svg> document.");
  }

  let attrs = openTagMatch[1] || "";

  // Ensure xmlns is present so standalone SVG downloads and Sharp rendering work cleanly
  if (!/\bxmlns\s*=/i.test(attrs)) {
    attrs = ` xmlns="http://www.w3.org/2000/svg"${attrs}`;
  }

  const vbMatch = attrs.match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
  let viewBox = vbMatch ? vbMatch[1].trim() : "";

  if (!viewBox) {
    const wMatch = attrs.match(/\bwidth\s*=\s*["']\s*([0-9.]+)/i);
    const hMatch = attrs.match(/\bheight\s*=\s*["']\s*([0-9.]+)/i);
    const wVal = wMatch ? Number(wMatch[1]) : 24;
    const hVal = hMatch ? Number(hMatch[1]) : wVal;
    const safeW = Number.isFinite(wVal) && wVal > 0 ? wVal : 24;
    const safeH = Number.isFinite(hVal) && hVal > 0 ? hVal : 24;
    viewBox = `0 0 ${safeW} ${safeH}`;
    attrs = `${attrs} viewBox="${viewBox}"`;
  }

  const normalized = svg.replace(openTagMatch[0], `<svg${attrs}>`);
  return { svg: normalized, viewBox };
}

function applyCurrentColorConversion(svg: string): string {
  // Replace non-"none" solid hex/rgb fills/strokes with currentColor for monochrome icon packs
  return svg
    .replace(
      /\bfill\s*=\s*"(?!none|transparent|currentColor|url\()([^"]+)"/gi,
      'fill="currentColor"'
    )
    .replace(
      /\bstroke\s*=\s*"(?!none|transparent|currentColor|url\()([^"]+)"/gi,
      'stroke="currentColor"'
    );
}

export function sanitizeAndOptimizeSvg(
  inputSvg: string,
  opts?: Partial<OptimizationOptions>
): SvgOptimizationResult {
  const rawInput = (inputSvg || "").trim();
  if (!rawInput) {
    throw new Error("SVG content cannot be empty.");
  }

  const rawBytes = Buffer.byteLength(rawInput, "utf8");
  if (rawBytes > MAX_SVG_BYTES) {
    throw new Error("SVG exceeds the 512 KB maximum size limit.");
  }

  const sanitized = stripDangerousMarkup(rawInput);
  const { svg: cleanRawSvg, viewBox: initialViewBox } =
    ensureSvgRootAndViewBox(sanitized);

  const originalBytes = Buffer.byteLength(cleanRawSvg, "utf8");
  const enabled = opts?.enabled !== false;
  const preset: OptimizationPreset = opts?.preset || "balanced";

  if (!enabled) {
    const finalSvg = opts?.convertToCurrentColor
      ? applyCurrentColorConversion(cleanRawSvg)
      : cleanRawSvg;
    const finalBytes = Buffer.byteLength(finalSvg, "utf8");
    return {
      rawSvg: cleanRawSvg,
      optimizedSvg: finalSvg,
      originalBytes,
      optimizedBytes: finalBytes,
      savedBytes: Math.max(0, originalBytes - finalBytes),
      savedPercent:
        originalBytes > 0
          ? Number(
              (((originalBytes - finalBytes) / originalBytes) * 100).toFixed(1)
            )
          : 0,
      viewBox: initialViewBox,
      presetUsed: "none",
    };
  }

  const precision =
    typeof opts?.floatPrecision === "number" &&
    opts.floatPrecision >= 0 &&
    opts.floatPrecision <= 5
      ? Math.round(opts.floatPrecision)
      : preset === "aggressive"
        ? 1
        : preset === "safe"
          ? 3
          : 2;

  const plugins: PluginConfig[] = [];

  // Strip scripts and other executable markup before SVGO runs. This is also
  // retained as a pre-SVGO sanitization step for SVGO versions without a
  // removeScripts plugin.

  if (preset === "safe") {
    plugins.push(
      {
        name: "preset-default",
        params: {
          floatPrecision: precision,
          overrides: {
            cleanupIds: false,
            mergePaths: false,
            collapseGroups: false,
            convertShapeToPath: false,
          },
        },
      },
      "sortAttrs"
    );
  } else if (preset === "balanced") {
    plugins.push(
      {
        name: "preset-default",
        params: {
          floatPrecision: precision,
        },
      },
      "sortAttrs",
      "removeUselessStrokeAndFill",
      "reusePaths"
    );
  } else {
    // Aggressive: maximum compression while still keeping viewBox intact in SVGO v4!
    plugins.push(
      {
        name: "preset-default",
        params: {
          floatPrecision: precision,
        },
      },
      "sortAttrs",
      "removeUselessStrokeAndFill",
      "reusePaths",
      "removeDimensions",
      "removeStyleElement",
      "convertStyleToAttrs"
    );
  }

  if (opts?.removeDimensions && preset !== "aggressive") {
    plugins.push("removeDimensions");
  }
  if (opts?.removeTitle) {
    plugins.push("removeTitle");
  }

  const svgoResult = optimize(cleanRawSvg, {
    multipass: preset !== "safe",
    floatPrecision: precision,
    plugins,
  });

  let optimizedSvg = (svgoResult.data || cleanRawSvg).trim();
  if (opts?.convertToCurrentColor) {
    optimizedSvg = applyCurrentColorConversion(optimizedSvg);
  }

  const checked = ensureSvgRootAndViewBox(optimizedSvg);
  optimizedSvg = checked.svg;

  const optimizedBytes = Buffer.byteLength(optimizedSvg, "utf8");
  const savedBytes = Math.max(0, originalBytes - optimizedBytes);
  const savedPercent =
    originalBytes > 0
      ? Number((((originalBytes - optimizedBytes) / originalBytes) * 100).toFixed(1))
      : 0;

  return {
    rawSvg: cleanRawSvg,
    optimizedSvg,
    originalBytes,
    optimizedBytes,
    savedBytes,
    savedPercent,
    viewBox: checked.viewBox,
    presetUsed: preset,
  };
}
