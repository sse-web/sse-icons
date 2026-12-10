// @route-desc: Rename/merge or delete a tag across all icons (SSE Admin only).
import { NextResponse } from "next/server";
import { z } from "zod";
import { isMongoConfigured } from "@/lib/mongodb";
import { requireSseAdmin } from "@/lib/sse-session";
import { deleteTagRecord, updateTagRecord } from "@/lib/taxonomy-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(40).optional(),
  description: z.string().trim().max(240).optional(),
  color: z.string().trim().max(20).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const admin = await requireSseAdmin();
  if (!admin.ok) return admin.response;
  if (!isMongoConfigured()) {
    return NextResponse.json({ error: "MONGODB_URI is not configured." }, { status: 503 });
  }

  const { slug } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid tag update." },
      { status: 400 }
    );
  }

  try {
    const tag = await updateTagRecord(slug, parsed.data);
    return NextResponse.json({ ok: true, tag });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not update tag." },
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
    return NextResponse.json({ error: "MONGODB_URI is not configured." }, { status: 503 });
  }

  const { slug } = await context.params;
  try {
    const result = await deleteTagRecord(slug);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not delete tag." },
      { status: 400 }
    );
  }
}
