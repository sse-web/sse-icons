// @route-desc: Create a new managed icon tag (SSE Admin only).
import { NextResponse } from "next/server";
import { z } from "zod";
import { isMongoConfigured } from "@/lib/mongodb";
import { requireSseAdmin } from "@/lib/sse-session";
import { createTagRecord, listTagsWithStats } from "@/lib/taxonomy-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().trim().min(1, "Tag name is required.").max(40),
  description: z.string().trim().max(240).optional().default(""),
  color: z.string().trim().max(20).optional(),
});

export async function GET() {
  const admin = await requireSseAdmin();
  if (!admin.ok) return admin.response;
  if (!isMongoConfigured()) {
    return NextResponse.json({ error: "MONGODB_URI is not configured." }, { status: 503 });
  }
  const tags = await listTagsWithStats();
  return NextResponse.json({ tags }, { headers: { "Cache-Control": "no-store" } });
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
      { error: parsed.error.issues[0]?.message || "Invalid tag payload." },
      { status: 400 }
    );
  }

  try {
    const tag = await createTagRecord(parsed.data);
    return NextResponse.json({ ok: true, tag }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create tag." },
      { status: 400 }
    );
  }
}
