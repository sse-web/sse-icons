// @route-desc: List all icon tags with counts, colors, descriptions, and sample SVG previews.
import { NextResponse } from "next/server";
import { isMongoConfigured } from "@/lib/mongodb";
import { listTagsWithStats } from "@/lib/taxonomy-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MONGODB_URI is not configured.", tags: [] },
      { status: 503 }
    );
  }
  const tags = await listTagsWithStats();
  return NextResponse.json(
    { tags },
    { headers: { "Cache-Control": "no-store" } }
  );
}
