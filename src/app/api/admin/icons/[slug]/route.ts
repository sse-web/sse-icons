// @route-desc: Inspect, update metadata/collection/categories, publish SemVer versions, deprecate, or delete an icon (SSE Admin only).
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  deleteIconBySlug,
  getIconBySlugAdmin,
  publishNewIconVersion,
  reoptimizeVersionInPlace,
  toggleVersionDeprecation,
  updateIconMetadata,
} from "@/lib/icons-store";
import { isMongoConfigured } from "@/lib/mongodb";
import { requireSseAdmin } from "@/lib/sse-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const optimizationSchema = z.object({
  enabled: z.boolean().optional().default(true),
  preset: z
    .enum(["safe", "balanced", "aggressive"])
    .optional()
    .default("balanced"),
  floatPrecision: z.number().int().min(0).max(5).optional(),
  removeDimensions: z.boolean().optional().default(false),
  removeTitle: z.boolean().optional().default(false),
  convertToCurrentColor: z.boolean().optional().default(false),
});

const patchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("metadata"),
    name: z.string().trim().min(1).max(80).optional(),
    collection: z.string().trim().min(1).max(40).optional(),
    description: z.string().trim().max(400).optional(),
    category: z.string().trim().min(1).max(60).optional(),
    categories: z.array(z.string().trim().max(60)).max(12).optional(),
    tags: z.array(z.string().trim().max(40)).max(25).optional(),
    url: z.string().trim().max(300).nullable().optional(),
    deprecated: z.boolean().optional(),
    deprecationReason: z.string().trim().max(240).nullable().optional(),
    replacementSlug: z.string().trim().max(80).nullable().optional(),
  }),
  z.object({
    action: z.literal("new_version"),
    svg: z.string().min(10, "Valid SVG is required."),
    bumpType: z.enum(["patch", "minor", "major"]),
    notes: z.string().trim().max(300).optional().default(""),
    deprecatePrevious: z.boolean().optional().default(false),
    optimization: optimizationSchema.optional().default({
      enabled: true,
      preset: "balanced",
      removeDimensions: false,
      removeTitle: false,
      convertToCurrentColor: false,
    }),
  }),
  z.object({
    action: z.literal("deprecate_version"),
    version: z.string().trim().min(1).max(40),
    deprecated: z.boolean(),
    reason: z.string().trim().max(240).nullable().optional(),
  }),
  z.object({
    action: z.literal("reoptimize_version"),
    version: z.string().trim().min(1).max(40),
    optimization: optimizationSchema,
  }),
]);

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const admin = await requireSseAdmin();
  if (!admin.ok) return admin.response;

  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MONGODB_URI is not configured." },
      { status: 503 }
    );
  }

  const { slug } = await context.params;
  const icon = await getIconBySlugAdmin(slug);
  if (!icon) {
    return NextResponse.json({ error: "Icon not found." }, { status: 404 });
  }
  return NextResponse.json({ icon }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const admin = await requireSseAdmin();
  if (!admin.ok) return admin.response;

  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MONGODB_URI is not configured." },
      { status: 503 }
    );
  }

  const { slug } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  try {
    const actor = admin.user.username
      ? `@${admin.user.username}`
      : admin.user.name;

    let updated = null;
    const d = parsed.data;
    if (d.action === "metadata") {
      updated = await updateIconMetadata(slug, d);
    } else if (d.action === "new_version") {
      updated = await publishNewIconVersion(slug, {
        svg: d.svg,
        bumpType: d.bumpType,
        notes: d.notes,
        optimization: d.optimization,
        deprecatePrevious: d.deprecatePrevious,
        createdBy: actor,
      });
    } else if (d.action === "deprecate_version") {
      updated = await toggleVersionDeprecation(
        slug,
        d.version,
        d.deprecated,
        d.reason
      );
    } else if (d.action === "reoptimize_version") {
      updated = await reoptimizeVersionInPlace(slug, d.version, d.optimization);
    }

    if (!updated) {
      return NextResponse.json({ error: "Icon not found." }, { status: 404 });
    }
    return NextResponse.json(
      { ok: true, icon: updated },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const admin = await requireSseAdmin();
  if (!admin.ok) return admin.response;

  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MONGODB_URI is not configured." },
      { status: 503 }
    );
  }

  const { slug } = await context.params;
  const deleted = await deleteIconBySlug(slug);
  if (!deleted) {
    return NextResponse.json({ error: "Icon not found." }, { status: 404 });
  }
  return NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } }
  );
}
