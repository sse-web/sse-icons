// @route-desc: Preview SVGO v4 server-side optimization savings before creating or updating an icon (SSE Admin only).
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSseAdmin } from "@/lib/sse-session";
import { sanitizeAndOptimizeSvg } from "@/lib/svg-optimizer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const optimizeSchema = z.object({
  svg: z.string().min(10, "Paste or upload a valid SVG first."),
  enabled: z.boolean().optional().default(true),
  preset: z.enum(["safe", "balanced", "aggressive"]).optional().default("balanced"),
  floatPrecision: z.number().int().min(0).max(5).optional(),
  removeDimensions: z.boolean().optional().default(false),
  removeTitle: z.boolean().optional().default(false),
  convertToCurrentColor: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  const admin = await requireSseAdmin();
  if (!admin.ok) return admin.response;

  const body = await req.json().catch(() => null);
  const parsed = optimizeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid SVG payload." },
      { status: 400 }
    );
  }

  try {
    const result = sanitizeAndOptimizeSvg(parsed.data.svg, parsed.data);
    return NextResponse.json(
      { ok: true, result },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "SVG optimization failed." },
      { status: 400 }
    );
  }
}
