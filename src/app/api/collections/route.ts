// @route-desc: List all icon collections / prefix packs (e.g. vscode:, material-ui:, developer-icons:) with previews.
import { NextResponse } from "next/server";
import { listCollectionsSummary } from "@/lib/icons-store";
import { isMongoConfigured } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MONGODB_URI is not configured.", collections: [] },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const collections = await listCollectionsSummary();
    return NextResponse.json(
      { collections },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Could not load collections.",
      },
      { status: 500 }
    );
  }
}
