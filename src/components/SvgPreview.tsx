"use client";

import { useMemo } from "react";

function applyPreviewTint(svg: string, colorOverride?: string): string {
  const c = (colorOverride || "").trim();
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c)) return svg;
  return svg
    .replace(/\bcurrentColor\b/gi, c)
    .replace(/\bfill\s*=\s*"(?!none|transparent|url\()([^"]+)"/gi, `fill="${c}"`)
    .replace(/\bstroke\s*=\s*"(?!none|transparent|url\()([^"]+)"/gi, `stroke="${c}"`);
}

export function SvgPreview({
  svg,
  colorOverride,
  background,
  paddingPercent = 0,
  borderRadiusPercent = 0,
  className = "h-12 w-12",
}: {
  svg: string;
  colorOverride?: string;
  background?: string;
  paddingPercent?: number;
  borderRadiusPercent?: number;
  className?: string;
}) {
  const renderedSvg = useMemo(
    () => applyPreviewTint(svg, colorOverride),
    [svg, colorOverride]
  );

  const hasSolidBg = Boolean(
    background && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(background.trim())
  );

  return (
    <div
      className={`ic-svg-box flex items-center justify-center overflow-hidden ${className}`}
      style={{
        backgroundColor: hasSolidBg ? background : undefined,
        padding: paddingPercent > 0 ? `${paddingPercent}%` : undefined,
        borderRadius:
          borderRadiusPercent > 0 ? `${borderRadiusPercent}%` : undefined,
        color: colorOverride || undefined,
      }}
      dangerouslySetInnerHTML={{ __html: renderedSvg }}
    />
  );
}
