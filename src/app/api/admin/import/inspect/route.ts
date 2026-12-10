// @route-desc: Inspect a GitHub TS/JSON metadata file, GitHub SVG folder, or pasted array for field mapping (SSE Admin only).
import { NextResponse } from "next/server";
import { z } from "zod";
import { slugifyCollection, slugifyIconName } from "@/lib/constants";
import {
  detectFieldsAndSuggestMapping,
  parseGitHubLocation,
  parseIconMetadataSource,
  resolveSvgUrl,
} from "@/lib/metadata-parser";
import { requireSseAdmin } from "@/lib/sse-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const inspectSchema = z.object({
  mode: z.enum(["metadata_url", "github_dir", "paste"]),
  metadataUrl: z.string().trim().optional().default(""),
  iconsDirUrl: z.string().trim().optional().default(""),
  rawText: z.string().optional().default(""),
});

function buildGitHubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "SSE-Icons-Importer/2.0",
  };
  const tok = (process.env.GITHUB_IMPORT_TOKEN || "").trim();
  if (tok) headers.Authorization = `Bearer ${tok}`;
  return headers;
}

function humanizeFilename(filename: string): string {
  return filename
    .replace(/\.svg$/i, "")
    .replace(/^(file_type_|folder_type_|default_)/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export async function POST(req: Request) {
  const admin = await requireSseAdmin();
  if (!admin.ok) return admin.response;

  const body = await req.json().catch(() => null);
  const parsed = inspectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid inspect request." },
      { status: 400 }
    );
  }

  const { mode, metadataUrl, iconsDirUrl, rawText } = parsed.data;

  try {
    let records: Array<Record<string, unknown>> = [];
    let inferredBaseUrl = "";
    let suggestedCollection = "";

    // Compute SVG Base URL if iconsDirUrl or metadataUrl points to GitHub
    const dirLoc = iconsDirUrl ? parseGitHubLocation(iconsDirUrl) : null;
    const metaLoc = metadataUrl ? parseGitHubLocation(metadataUrl) : null;

    if (dirLoc) {
      inferredBaseUrl = dirLoc.rawRepoRoot;
      suggestedCollection = slugifyCollection(dirLoc.repo);
    } else if (metaLoc) {
      inferredBaseUrl = metaLoc.rawRepoRoot;
      suggestedCollection = slugifyCollection(metaLoc.repo);
    }

    if (mode === "github_dir") {
      if (!dirLoc) {
        return NextResponse.json(
          {
            error:
              "Enter a valid GitHub directory URL (e.g. https://github.com/owner/repo/tree/main/icons).",
          },
          { status: 400 }
        );
      }

      const treeRes = await fetch(
        `https://api.github.com/repos/${dirLoc.owner}/${dirLoc.repo}/git/trees/${encodeURIComponent(
          dirLoc.branch
        )}?recursive=1`,
        {
          headers: buildGitHubHeaders(),
          cache: "no-store",
          signal: AbortSignal.timeout(25_000),
        }
      );

      if (!treeRes.ok) {
        const msg =
          treeRes.status === 403
            ? "GitHub API rate limit hit. Add GITHUB_IMPORT_TOKEN in Vercel env vars for 5,000 req/hr."
            : `GitHub returned HTTP ${treeRes.status} for that repository/branch.`;
        return NextResponse.json({ error: msg }, { status: treeRes.status });
      }

      const treeJson = (await treeRes.json()) as {
        tree?: Array<{ path?: string; type?: string }>;
      };
      const prefix = dirLoc.path ? `${dirLoc.path.replace(/\/+$/, "")}/` : "";
      const svgPaths = (treeJson.tree || [])
        .filter(
          (it) =>
            it.type === "blob" &&
            typeof it.path === "string" &&
            it.path.toLowerCase().endsWith(".svg") &&
            (!prefix || it.path.startsWith(prefix))
        )
        .map((it) => String(it.path))
        .slice(0, 1500);

      if (svgPaths.length === 0) {
        return NextResponse.json(
          { error: "No .svg files were found inside that GitHub directory." },
          { status: 404 }
        );
      }

      records = svgPaths.map((fullPath) => {
        const fileName = fullPath.split("/").pop() || fullPath;
        const folderParts = fullPath
          .slice(prefix.length)
          .split("/")
          .slice(0, -1)
          .filter(Boolean);
        return {
          id: slugifyIconName(fileName),
          name: humanizeFilename(fileName),
          path: fullPath,
          categories:
            folderParts.length > 0
              ? folderParts.map((f) => humanizeFilename(f))
              : ["Developer"],
          keywords: slugifyIconName(fileName)
            .split("-")
            .filter((w) => w.length > 1),
        };
      });
    } else if (mode === "metadata_url") {
      if (!metadataUrl) {
        return NextResponse.json(
          { error: "Paste a GitHub metadata file URL (.ts, .js, or .json)." },
          { status: 400 }
        );
      }

      const fetchUrl = metaLoc ? metaLoc.rawFileUrl : metadataUrl;
      const res = await fetch(fetchUrl, {
        cache: "no-store",
        headers: { "User-Agent": "SSE-Icons-Importer/2.0" },
        signal: AbortSignal.timeout(25_000),
      });
      if (!res.ok) {
        return NextResponse.json(
          { error: `Could not fetch metadata URL (HTTP ${res.status}).` },
          { status: res.status }
        );
      }
      const text = await res.text();
      records = parseIconMetadataSource(text);
    } else {
      records = parseIconMetadataSource(rawText);
    }

    if (records.length === 0) {
      return NextResponse.json(
        { error: "No icon entries were found in that source." },
        { status: 400 }
      );
    }

    const { fields, suggested } = detectFieldsAndSuggestMapping(records);

    // Try fetching a live preview of the very first SVG so the admin can verify Base URL + path mapping!
    let sampleSvgPreview: string | null = null;
    let sampleResolvedUrl: string | null = null;
    const first = records[0];
    if (first) {
      if (suggested.svgField && typeof first[suggested.svgField] === "string") {
        sampleSvgPreview = String(first[suggested.svgField]);
      } else if (
        suggested.pathField &&
        typeof first[suggested.pathField] === "string"
      ) {
        sampleResolvedUrl = resolveSvgUrl(
          inferredBaseUrl,
          String(first[suggested.pathField])
        );
        if (/^https?:\/\//i.test(sampleResolvedUrl)) {
          try {
            const svgRes = await fetch(sampleResolvedUrl, {
              cache: "no-store",
              signal: AbortSignal.timeout(10_000),
            });
            if (svgRes.ok) {
              const txt = await svgRes.text();
              if (txt.includes("<svg")) sampleSvgPreview = txt;
            }
          } catch {
            /* non-fatal preview failure */
          }
        }
      }
    }

    return NextResponse.json(
      {
        ok: true,
        totalRecords: records.length,
        fields,
        suggestedMapping: suggested,
        inferredBaseUrl,
        suggestedCollection,
        sampleResolvedUrl,
        sampleSvgPreview,
        records: records.slice(0, 1500),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not inspect import source.",
      },
      { status: 400 }
    );
  }
}
