// @route-desc: List all icons and create new namespaced, SVGO-optimized icons (SSE Admin only).
import { NextResponse } from "next/server";
import { z } from "zod";
import { createNewIcon, listIcons } from "@/lib/icons-store";
import { isMongoConfigured } from "@/lib/mongodb";
import { requireSseAdmin } from "@/lib/sse-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createIconSchema = z.object({
  name: z.string().trim().min(1, "Icon name is required.").max(80),
  collection: z.string().trim().max(40).optional().default("sse"),
  shortId: z.string().trim().max(80).optional(),
  slug: z.string().trim().max(100).optional(),
  description: z.string().trim().max(400).optional().default(""),
  category: z.string().trim().max(60).optional(),
  categories: z.array(z.string().trim().max(60)).max(12).optional().default([]),
  tags: z.array(z.string().trim().max(40)).max(25).optional().default([]),
  url: z.string().trim().max(300).nullable().optional(),
  svg: z.string().min(10, "Valid SVG markup is required."),
  notes: z.string().trim().max(300).optional().default("Initial release"),
  deprecated: z.boolean().optional().default(false),
  deprecationReason: z.string().trim().max(240).nullable().optional(),
  replacementSlug: z.string().trim().max(80).nullable().optional(),
  optimization: z
    .object({
      enabled: z.boolean().optional().default(true),
      preset: z
        .enum(["safe", "balanced", "aggressive"])
        .optional()
        .default("balanced"),
      floatPrecision: z.number().int().min(0).max(5).optional(),
      removeDimensions: z.boolean().optional().default(false),
      removeTitle: z.boolean().optional().default(false),
      convertToCurrentColor: z.boolean().optional().default(false),
    })
    .optional()
    .default({
      enabled: true,
      preset: "balanced",
      removeDimensions: false,
      removeTitle: false,
      convertToCurrentColor: false,
    }),
});

export async function GET(req: Request) {
  const admin = await requireSseAdmin();
  if (!admin.ok) return admin.response;

  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MONGODB_URI is not configured." },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(req.url);
  const data = await listIcons({
    q: searchParams.get("q") || "",
    collection: searchParams.get("collection") || "all",
    category: searchParams.get("category") || "all",
    includeDeprecated: true,
    sort: "newest",
  });

  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const admin = await requireSseAdmin();
  if (!admin.ok) return admin.response;

  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MONGODB_URI is not configured." },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = createIconSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid icon payload." },
      { status: 400 }
    );
  }

  try {
    const icon = await createNewIcon({
      ...parsed.data,
      createdBy: admin.user.username
        ? `@${admin.user.username}`
        : admin.user.name,
    });
    return NextResponse.json(
      { ok: true, icon },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create icon." },
      { status: 400 }
    );
  }
}
