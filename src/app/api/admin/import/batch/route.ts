// @route-desc: Fetch, SVGO-optimize, and save a batch of mapped icons into MongoDB (SSE Admin only).
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildCanonicalSlug,
  buildQualifiedId,
  slugifyCollection,
  slugifyIconName,
} from "@/lib/constants";
import {
  createNewIcon,
  getIconBySlugAdmin,
  publishNewIconVersion,
  updateIconMetadata,
} from "@/lib/icons-store";
import { isMongoConfigured } from "@/lib/mongodb";
import { requireSseAdmin } from "@/lib/sse-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const batchItemSchema = z.object({
  shortId: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(80),
  svgUrl: z.string().trim().optional().default(""),
  inlineSvg: z.string().optional().default(""),
  categories: z.array(z.string().trim().max(60)).max(12).optional().default([]),
  tags: z.array(z.string().trim().max(40)).max(25).optional().default([]),
  url: z.string().trim().max(300).nullable().optional(),
  description: z.string().trim().max(400).optional().default(""),
});

const batchSchema = z.object({
  collection: z.string().trim().min(1).max(40),
  conflictPolicy: z
    .enum(["skip", "patch", "minor", "major", "metadata_only"])
    .default("skip"),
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
  items: z.array(batchItemSchema).min(1).max(20),
});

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
  const parsed = batchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid batch payload." },
      { status: 400 }
    );
  }

  const { collection, conflictPolicy, optimization, items } = parsed.data;
  const cleanCollection = slugifyCollection(collection) || "sse";
  const actor = admin.user.username
    ? `@${admin.user.username}`
    : admin.user.name;

  const results = await Promise.all(
    items.map(async (item) => {
      const cleanShortId = slugifyIconName(item.shortId);
      const qualifiedId = buildQualifiedId(cleanCollection, cleanShortId);
      const canonicalSlug = buildCanonicalSlug(cleanCollection, cleanShortId);

      try {
        const existing = await getIconBySlugAdmin(qualifiedId);

        if (existing && conflictPolicy === "skip") {
          return {
            qualifiedId,
            slug: existing.slug,
            status: "skipped" as const,
            message: "Already exists",
          };
        }

        if (existing && conflictPolicy === "metadata_only") {
          await updateIconMetadata(existing.slug, {
            name: item.name,
            categories: item.categories,
            tags: item.tags,
            url: item.url ?? null,
            description: item.description,
          });
          return {
            qualifiedId,
            slug: existing.slug,
            status: "updated" as const,
            message: "Metadata updated",
          };
        }

        // Resolve SVG content (inline or fetched from GitHub raw URL)
        let rawSvg = (item.inlineSvg || "").trim();
        if (!rawSvg) {
          if (!item.svgUrl || !/^https?:\/\//i.test(item.svgUrl)) {
            throw new Error("Missing SVG content or valid SVG URL.");
          }
          const svgRes = await fetch(item.svgUrl, {
            cache: "no-store",
            headers: { "User-Agent": "SSE-Icons-Importer/2.0" },
            signal: AbortSignal.timeout(15_000),
          });
          if (!svgRes.ok) {
            throw new Error(`HTTP ${svgRes.status} fetching ${item.svgUrl}`);
          }
          rawSvg = (await svgRes.text()).trim();
        }

        if (existing) {
          const bump =
            conflictPolicy === "major" || conflictPolicy === "minor"
              ? conflictPolicy
              : "patch";
          await updateIconMetadata(existing.slug, {
            name: item.name,
            categories: item.categories,
            tags: item.tags,
            url: item.url ?? null,
            description: item.description,
          });
          const updated = await publishNewIconVersion(existing.slug, {
            svg: rawSvg,
            bumpType: bump,
            notes: `Imported ${bump} update (${cleanCollection})`,
            optimization,
            createdBy: actor,
          });
          return {
            qualifiedId,
            slug: existing.slug,
            status: "updated" as const,
            message: `Published v${updated?.currentVersion || ""}`,
          };
        }

        const created = await createNewIcon({
          name: item.name,
          collection: cleanCollection,
          shortId: cleanShortId,
          slug: canonicalSlug,
          description: item.description,
          categories: item.categories,
          tags: item.tags,
          url: item.url ?? null,
          svg: rawSvg,
          optimization,
          notes: `Imported from ${cleanCollection}`,
          createdBy: actor,
        });

        return {
          qualifiedId: created.qualifiedId,
          slug: created.slug,
          status: "created" as const,
          message: `v1.0.0 (-${created.savedPercent}%)`,
        };
      } catch (err) {
        return {
          qualifiedId,
          slug: canonicalSlug,
          status: "failed" as const,
          message: err instanceof Error ? err.message : "Import failed",
        };
      }
    })
  );

  return NextResponse.json(
    { ok: true, results },
    { headers: { "Cache-Control": "no-store" } }
  );
}
