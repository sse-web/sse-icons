// @route-desc: Fetch full public metadata and all SemVer versions for an icon by slug.
import { NextResponse } from "next/server";
import { getIconBySlugPublic } from "@/lib/icons-store";
import { isMongoConfigured } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MONGODB_URI is not configured." },
      { status: 503 }
    );
  }

  const { slug } = await context.params;
  const icon = await getIconBySlugPublic(slug);
  if (!icon) {
    return NextResponse.json({ error: "Icon not found." }, { status: 404 });
  }

  return NextResponse.json(
    { icon },
    { headers: { "Cache-Control": "no-store" } }
  );
}
