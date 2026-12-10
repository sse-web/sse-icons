// @route-desc: Health and MongoDB connectivity check for SSE Icons v2.0.
import { NextResponse } from "next/server";
import { getDb, isMongoConfigured } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isMongoConfigured()) {
    return NextResponse.json(
      { ok: false, service: "SSE Icons", version: "2.0.0", db: "not_configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    return NextResponse.json(
      { ok: true, service: "SSE Icons", version: "2.0.0", db: "connected" },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        service: "SSE Icons",
        version: "2.0.0",
        db: "error",
        error: err instanceof Error ? err.message : "Database error",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
