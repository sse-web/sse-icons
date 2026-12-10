// @route-desc: Browse and filter public SVG icons by collection prefix, categories, tags, and search query.
import { NextResponse } from "next/server";
import { listIcons } from "@/lib/icons-store";
import { isMongoConfigured } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isMongoConfigured()) {
    return NextResponse.json(
      {
        error: "MONGODB_URI is not configured on the server yet.",
        icons: [],
        collections: [],
        categories: [],
        popularTags: [],
        totalCount: 0,
        deprecatedCount: 0,
        totalDownloads: 0,
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  const collection = searchParams.get("collection") || "all";
  const category = searchParams.get("category") || "all";
  const tag = searchParams.get("tag") || "";
  const rawSort = searchParams.get("sort");
  const sort: "newest" | "downloads" | "name" =
    rawSort === "downloads" || rawSort === "name" ? rawSort : "newest";
  const includeDeprecated = searchParams.get("includeDeprecated") !== "0";

  try {
    const data = await listIcons({
      q,
      collection,
      category,
      tag,
      sort,
      includeDeprecated,
    });
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Could not load icons.",
      },
      { status: 500 }
    );
  }
}
