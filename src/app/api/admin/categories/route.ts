// @route-desc: Create a new managed icon category (SSE Admin only).
import { NextResponse } from "next/server";
import { z } from "zod";
import { isMongoConfigured } from "@/lib/mongodb";
import { requireSseAdmin } from "@/lib/sse-session";
import {
  createCategoryRecord,
  listCategoriesWithStats,
} from "@/lib/taxonomy-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().trim().min(1, "Category name is required.").max(60),
  description: z.string().trim().max(240).optional().default(""),
  color: z.string().trim().max(20).optional(),
});

export async function GET() {
  const admin = await requireSseAdmin();
  if (!admin.ok) return admin.response;
  if (!isMongoConfigured()) {
    return NextResponse.json({ error: "MONGODB_URI is not configured." }, { status: 503 });
  }
  const categories = await listCategoriesWithStats();
  return NextResponse.json({ categories }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const admin = await requireSseAdmin();
  if (!admin.ok) return admin.response;
  if (!isMongoConfigured()) {
    return NextResponse.json({ error: "MONGODB_URI is not configured." }, { status: 503 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid category payload." },
      { status: 400 }
    );
  }

  try {
    const category = await createCategoryRecord(parsed.data);
    return NextResponse.json({ ok: true, category }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create category." },
      { status: 400 }
    );
  }
}
