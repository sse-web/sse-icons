// @route-desc: List all categories with icon counts, colors, descriptions, and SVG previews.
import { NextResponse } from "next/server";
import { isMongoConfigured } from "@/lib/mongodb";
import { listCategoriesWithStats } from "@/lib/taxonomy-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MONGODB_URI is not configured.", categories: [] },
      { status: 503 }
    );
  }
  const categories = await listCategoriesWithStats();
  return NextResponse.json(
    { categories },
    { headers: { "Cache-Control": "no-store" } }
  );
}
