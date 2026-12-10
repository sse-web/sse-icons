import type { Document, Filter } from "mongodb";
import { slugifyIconName } from "./constants";
import { getIconsCollection } from "./mongodb";
import { sanitizeAndOptimizeSvg } from "./svg-optimizer";
import type {
  IconDetailAdmin,
  IconDetailPublic,
  IconListItem,
  IconVersionAdmin,
  IconVersionPublic,
  OptimizationOptions,
  OptimizationPreset,
  SemverBump,
} from "./types";

interface StoredVersionDoc {
  version: string;
  bumpType: "initial" | SemverBump;
  notes: string;
  rawSvg: string;
  optimizedSvg: string;
  originalBytes: number;
  optimizedBytes: number;
  savedPercent: number;
  optimizationPreset: OptimizationPreset | "none";
  viewBox: string;
  deprecated: boolean;
  deprecationReason: string | null;
  createdAt: string;
  createdBy: string;
}

export function bumpSemver(current: string, bump: SemverBump): string {
  const m = current.trim().match(/^(\d+)\.(\d+)\.(\d+)/);
  const major = m ? Number(m[1]) : 1;
  const minor = m ? Number(m[2]) : 0;
  const patch = m ? Number(m[3]) : 0;

  if (bump === "major") return `${major + 1}.0.0`;
  if (bump === "minor") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

function toPublicVersion(v: StoredVersionDoc): IconVersionPublic {
  return {
    version: v.version,
    bumpType: v.bumpType,
    notes: v.notes || "",
    svg: v.optimizedSvg,
    originalBytes: Number(v.originalBytes || 0),
    optimizedBytes: Number(v.optimizedBytes || 0),
    savedPercent: Number(v.savedPercent || 0),
    optimizationPreset: v.optimizationPreset || "balanced",
    viewBox: v.viewBox || "0 0 24 24",
    deprecated: Boolean(v.deprecated),
    deprecationReason: v.deprecationReason || null,
    createdAt: v.createdAt,
    createdBy: v.createdBy || "SSE Admin",
  };
}

function toAdminVersion(v: StoredVersionDoc): IconVersionAdmin {
  return {
    ...toPublicVersion(v),
    rawSvg: v.rawSvg || v.optimizedSvg,
  };
}

function toListItem(doc: Document): IconListItem {
  const versions = Array.isArray(doc.versions)
    ? (doc.versions as StoredVersionDoc[])
    : [];
  const latest = versions[0];
  return {
    id: String(doc._id),
    slug: String(doc.slug),
    name: String(doc.name),
    description: String(doc.description || ""),
    category: String(doc.category || "Developer"),
    tags: Array.isArray(doc.tags) ? doc.tags.map(String) : [],
    currentVersion: String(doc.currentVersion || latest?.version || "1.0.0"),
    versionCount: versions.length,
    svg: String(doc.latestSvg || latest?.optimizedSvg || ""),
    viewBox: String(doc.latestViewBox || latest?.viewBox || "0 0 24 24"),
    originalBytes: Number(doc.originalBytes ?? latest?.originalBytes ?? 0),
    optimizedBytes: Number(doc.optimizedBytes ?? latest?.optimizedBytes ?? 0),
    savedPercent: Number(doc.savedPercent ?? latest?.savedPercent ?? 0),
    deprecated: Boolean(doc.deprecated),
    deprecationReason:
      typeof doc.deprecationReason === "string" && doc.deprecationReason.trim()
        ? doc.deprecationReason.trim()
        : null,
    replacementSlug:
      typeof doc.replacementSlug === "string" && doc.replacementSlug.trim()
        ? doc.replacementSlug.trim()
        : null,
    downloads: Number(doc.downloads || 0),
    createdAt: doc.createdAt
      ? new Date(doc.createdAt as string | Date).toISOString()
      : new Date().toISOString(),
    updatedAt: doc.updatedAt
      ? new Date(doc.updatedAt as string | Date).toISOString()
      : new Date().toISOString(),
  };
}

export async function listIcons(params?: {
  q?: string;
  category?: string;
  tag?: string;
  sort?: "newest" | "downloads" | "name";
  includeDeprecated?: boolean;
}): Promise<{
  icons: IconListItem[];
  categories: string[];
  popularTags: string[];
  totalCount: number;
  deprecatedCount: number;
}> {
  const col = await getIconsCollection();
  const filter: Filter<Document> = {};

  if (!params?.includeDeprecated) {
    // Public `/icons` shows deprecated icons when requested; by default let's allow
    // callers to decide explicitly.
    filter.deprecated = { $ne: true };
  }

  if (params?.category && params.category !== "all") {
    filter.category = params.category;
  }

  if (params?.tag) {
    filter.tags = params.tag.toLowerCase();
  }

  const q = (params?.q || "").trim();
  if (q) {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [
      { name: regex },
      { slug: regex },
      { description: regex },
      { category: regex },
      { tags: regex },
    ];
  }

  const sortSpec: Record<string, 1 | -1> =
    params?.sort === "downloads"
      ? { downloads: -1, updatedAt: -1 }
      : params?.sort === "name"
        ? { name: 1 }
        : { updatedAt: -1 };

  const [docs, allMetaDocs] = await Promise.all([
    col
      .find(filter, {
        projection: { "versions.rawSvg": 0, "versions.optimizedSvg": 0 },
      })
      .sort(sortSpec)
      .limit(300)
      .toArray(),
    col
      .find(
        {},
        { projection: { category: 1, tags: 1, deprecated: 1 } }
      )
      .toArray(),
  ]);

  const catSet = new Set<string>();
  const tagCounts = new Map<string, number>();
  let deprecatedCount = 0;

  for (const m of allMetaDocs) {
    if (typeof m.category === "string" && m.category.trim()) {
      catSet.add(m.category.trim());
    }
    if (Array.isArray(m.tags)) {
      for (const t of m.tags) {
        const clean = String(t).trim().toLowerCase();
        if (clean) tagCounts.set(clean, (tagCounts.get(clean) || 0) + 1);
      }
    }
    if (m.deprecated) deprecatedCount += 1;
  }

  const popularTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map(([t]) => t);

  return {
    icons: docs.map(toListItem),
    categories: Array.from(catSet).sort((a, b) => a.localeCompare(b)),
    popularTags,
    totalCount: allMetaDocs.length,
    deprecatedCount,
  };
}

export async function getIconBySlugPublic(
  slug: string
): Promise<IconDetailPublic | null> {
  const col = await getIconsCollection();
  const doc = await col.findOne({ slug: slugifyIconName(slug) });
  if (!doc) return null;
  const versions = Array.isArray(doc.versions)
    ? (doc.versions as StoredVersionDoc[])
    : [];
  return {
    ...toListItem(doc),
    versions: versions.map(toPublicVersion),
  };
}

export async function getIconBySlugAdmin(
  slug: string
): Promise<IconDetailAdmin | null> {
  const col = await getIconsCollection();
  const doc = await col.findOne({ slug: slugifyIconName(slug) });
  if (!doc) return null;
  const versions = Array.isArray(doc.versions)
    ? (doc.versions as StoredVersionDoc[])
    : [];
  return {
    ...toListItem(doc),
    versions: versions.map(toAdminVersion),
  };
}

export async function createNewIcon(params: {
  name: string;
  slug?: string;
  description?: string;
  category: string;
  tags: string[];
  svg: string;
  optimization: Partial<OptimizationOptions>;
  deprecated?: boolean;
  deprecationReason?: string | null;
  replacementSlug?: string | null;
  notes?: string;
  createdBy: string;
}): Promise<IconDetailAdmin> {
  const col = await getIconsCollection();
  const cleanSlug = slugifyIconName(params.slug || params.name);
  if (!cleanSlug) {
    throw new Error("A valid name or slug is required.");
  }

  const existing = await col.findOne({ slug: cleanSlug }, { projection: { _id: 1 } });
  if (existing) {
    throw new Error(`An icon with slug "${cleanSlug}" already exists.`);
  }

  const opt = sanitizeAndOptimizeSvg(params.svg, params.optimization);
  const nowIso = new Date().toISOString();
  const nowDate = new Date();
  const cleanTags = Array.from(
    new Set(
      params.tags
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 0 && t.length <= 40)
    )
  ).slice(0, 20);

  const initialVersion: StoredVersionDoc = {
    version: "1.0.0",
    bumpType: "initial",
    notes: (params.notes || "Initial release").trim(),
    rawSvg: opt.rawSvg,
    optimizedSvg: opt.optimizedSvg,
    originalBytes: opt.originalBytes,
    optimizedBytes: opt.optimizedBytes,
    savedPercent: opt.savedPercent,
    optimizationPreset: opt.presetUsed,
    viewBox: opt.viewBox,
    deprecated: false,
    deprecationReason: null,
    createdAt: nowIso,
    createdBy: params.createdBy,
  };

  const doc = {
    slug: cleanSlug,
    name: params.name.trim(),
    description: (params.description || "").trim(),
    category: params.category.trim() || "Developer",
    tags: cleanTags,
    currentVersion: "1.0.0",
    latestSvg: opt.optimizedSvg,
    latestViewBox: opt.viewBox,
    originalBytes: opt.originalBytes,
    optimizedBytes: opt.optimizedBytes,
    savedPercent: opt.savedPercent,
    deprecated: Boolean(params.deprecated),
    deprecationReason: params.deprecated
      ? (params.deprecationReason || "This icon has been deprecated.").trim()
      : null,
    replacementSlug: params.deprecated && params.replacementSlug
      ? slugifyIconName(params.replacementSlug) || null
      : null,
    downloads: 0,
    versions: [initialVersion],
    createdAt: nowDate,
    updatedAt: nowDate,
  };

  const insertRes = await col.insertOne(doc);
  return {
    ...toListItem({ ...doc, _id: insertRes.insertedId }),
    versions: [toAdminVersion(initialVersion)],
  };
}

export async function updateIconMetadata(
  slug: string,
  patch: {
    name?: string;
    description?: string;
    category?: string;
    tags?: string[];
    deprecated?: boolean;
    deprecationReason?: string | null;
    replacementSlug?: string | null;
  }
): Promise<IconDetailAdmin | null> {
  const col = await getIconsCollection();
  const cleanSlug = slugifyIconName(slug);
  const setFields: Record<string, unknown> = { updatedAt: new Date() };

  if (typeof patch.name === "string" && patch.name.trim()) {
    setFields.name = patch.name.trim();
  }
  if (typeof patch.description === "string") {
    setFields.description = patch.description.trim();
  }
  if (typeof patch.category === "string" && patch.category.trim()) {
    setFields.category = patch.category.trim();
  }
  if (Array.isArray(patch.tags)) {
    setFields.tags = Array.from(
      new Set(
        patch.tags
          .map((t) => t.trim().toLowerCase())
          .filter((t) => t.length > 0 && t.length <= 40)
      )
    ).slice(0, 20);
  }
  if (typeof patch.deprecated === "boolean") {
    setFields.deprecated = patch.deprecated;
    if (!patch.deprecated) {
      setFields.deprecationReason = null;
      setFields.replacementSlug = null;
    } else {
      setFields.deprecationReason =
        (patch.deprecationReason || "This icon has been deprecated.").trim();
      setFields.replacementSlug = patch.replacementSlug
        ? slugifyIconName(patch.replacementSlug) || null
        : null;
    }
  } else {
    if (patch.deprecationReason !== undefined) {
      setFields.deprecationReason = patch.deprecationReason
        ? patch.deprecationReason.trim()
        : null;
    }
    if (patch.replacementSlug !== undefined) {
      setFields.replacementSlug = patch.replacementSlug
        ? slugifyIconName(patch.replacementSlug) || null
        : null;
    }
  }

  const res = await col.updateOne({ slug: cleanSlug }, { $set: setFields });
  if (res.matchedCount === 0) return null;
  return getIconBySlugAdmin(cleanSlug);
}

export async function publishNewIconVersion(
  slug: string,
  params: {
    svg: string;
    bumpType: SemverBump;
    notes?: string;
    optimization: Partial<OptimizationOptions>;
    deprecatePrevious?: boolean;
    createdBy: string;
  }
): Promise<IconDetailAdmin | null> {
  const col = await getIconsCollection();
  const cleanSlug = slugifyIconName(slug);
  const existing = await col.findOne({ slug: cleanSlug });
  if (!existing) return null;

  const versions = Array.isArray(existing.versions)
    ? (existing.versions as StoredVersionDoc[])
    : [];
  const currentVersion = String(
    existing.currentVersion || versions[0]?.version || "1.0.0"
  );
  const nextVersion = bumpSemver(currentVersion, params.bumpType);

  const opt = sanitizeAndOptimizeSvg(params.svg, params.optimization);
  const nowIso = new Date().toISOString();

  const updatedPrior = params.deprecatePrevious
    ? versions.map((v, idx) =>
        idx === 0
          ? {
              ...v,
              deprecated: true,
              deprecationReason:
                v.deprecationReason || `Superseded by v${nextVersion}`,
            }
          : v
      )
    : versions;

  const nextVerDoc: StoredVersionDoc = {
    version: nextVersion,
    bumpType: params.bumpType,
    notes: (
      params.notes ||
      `${params.bumpType.toUpperCase()} update to v${nextVersion}`
    ).trim(),
    rawSvg: opt.rawSvg,
    optimizedSvg: opt.optimizedSvg,
    originalBytes: opt.originalBytes,
    optimizedBytes: opt.optimizedBytes,
    savedPercent: opt.savedPercent,
    optimizationPreset: opt.presetUsed,
    viewBox: opt.viewBox,
    deprecated: false,
    deprecationReason: null,
    createdAt: nowIso,
    createdBy: params.createdBy,
  };

  const nextVersions = [nextVerDoc, ...updatedPrior];

  await col.updateOne(
    { slug: cleanSlug },
    {
      $set: {
        currentVersion: nextVersion,
        latestSvg: opt.optimizedSvg,
        latestViewBox: opt.viewBox,
        originalBytes: opt.originalBytes,
        optimizedBytes: opt.optimizedBytes,
        savedPercent: opt.savedPercent,
        versions: nextVersions,
        updatedAt: new Date(),
      },
    }
  );

  return getIconBySlugAdmin(cleanSlug);
}

export async function toggleVersionDeprecation(
  slug: string,
  targetVersion: string,
  deprecated: boolean,
  reason?: string | null
): Promise<IconDetailAdmin | null> {
  const col = await getIconsCollection();
  const cleanSlug = slugifyIconName(slug);
  const existing = await col.findOne({ slug: cleanSlug });
  if (!existing) return null;

  const versions = Array.isArray(existing.versions)
    ? (existing.versions as StoredVersionDoc[])
    : [];

  let found = false;
  const nextVersions = versions.map((v) => {
    if (v.version !== targetVersion) return v;
    found = true;
    return {
      ...v,
      deprecated,
      deprecationReason: deprecated
        ? (reason || `Version v${targetVersion} has been deprecated.`).trim()
        : null,
    };
  });

  if (!found) {
    throw new Error(`Version "${targetVersion}" was not found.`);
  }

  await col.updateOne(
    { slug: cleanSlug },
    {
      $set: {
        versions: nextVersions,
        updatedAt: new Date(),
      },
    }
  );

  return getIconBySlugAdmin(cleanSlug);
}

export async function reoptimizeVersionInPlace(
  slug: string,
  targetVersion: string,
  optimization: Partial<OptimizationOptions>
): Promise<IconDetailAdmin | null> {
  const col = await getIconsCollection();
  const cleanSlug = slugifyIconName(slug);
  const existing = await col.findOne({ slug: cleanSlug });
  if (!existing) return null;

  const versions = Array.isArray(existing.versions)
    ? (existing.versions as StoredVersionDoc[])
    : [];

  let foundIndex = -1;
  const nextVersions = versions.map((v, idx) => {
    if (v.version !== targetVersion) return v;
    foundIndex = idx;
    const opt = sanitizeAndOptimizeSvg(v.rawSvg || v.optimizedSvg, {
      ...optimization,
      enabled: true,
    });
    return {
      ...v,
      optimizedSvg: opt.optimizedSvg,
      originalBytes: opt.originalBytes,
      optimizedBytes: opt.optimizedBytes,
      savedPercent: opt.savedPercent,
      optimizationPreset: opt.presetUsed,
      viewBox: opt.viewBox,
    };
  });

  if (foundIndex === -1) {
    throw new Error(`Version "${targetVersion}" was not found.`);
  }

  const setFields: Record<string, unknown> = {
    versions: nextVersions,
    updatedAt: new Date(),
  };

  if (foundIndex === 0) {
    const latest = nextVersions[0];
    setFields.latestSvg = latest.optimizedSvg;
    setFields.latestViewBox = latest.viewBox;
    setFields.originalBytes = latest.originalBytes;
    setFields.optimizedBytes = latest.optimizedBytes;
    setFields.savedPercent = latest.savedPercent;
  }

  await col.updateOne({ slug: cleanSlug }, { $set: setFields });
  return getIconBySlugAdmin(cleanSlug);
}

export async function deleteIconBySlug(slug: string): Promise<boolean> {
  const col = await getIconsCollection();
  const res = await col.deleteOne({ slug: slugifyIconName(slug) });
  return res.deletedCount > 0;
}

export type DownloadResolution =
  | {
      ok: true;
      slug: string;
      name: string;
      version: string;
      svg: string;
    }
  | {
      ok: false;
      status: 404 | 410;
      error: string;
      replacementSlug?: string | null;
    };

/**
 * Resolves a requested icon & version for public download.
 * Strictly blocks download (HTTP 410 Gone) if EITHER the entire icon OR the
 * specific version is marked deprecated!
 */
export async function resolveDownloadableIcon(
  slug: string,
  requestedVersion?: string | null
): Promise<DownloadResolution> {
  const col = await getIconsCollection();
  const cleanSlug = slugifyIconName(slug);
  const doc = await col.findOne({ slug: cleanSlug });
  if (!doc) {
    return { ok: false, status: 404, error: "Icon not found." };
  }

  if (doc.deprecated) {
    return {
      ok: false,
      status: 410,
      error:
        (typeof doc.deprecationReason === "string" && doc.deprecationReason) ||
        `Icon "${cleanSlug}" is deprecated and downloads are disabled.`,
      replacementSlug:
        typeof doc.replacementSlug === "string" ? doc.replacementSlug : null,
    };
  }

  const versions = Array.isArray(doc.versions)
    ? (doc.versions as StoredVersionDoc[])
    : [];
  const chosen = requestedVersion
    ? versions.find((v) => v.version === requestedVersion.replace(/^v/i, ""))
    : versions[0];

  if (!chosen) {
    return {
      ok: false,
      status: 404,
      error: `Version "${requestedVersion || "latest"}" was not found for "${cleanSlug}".`,
    };
  }

  if (chosen.deprecated) {
    return {
      ok: false,
      status: 410,
      error:
        chosen.deprecationReason ||
        `Version v${chosen.version} of "${cleanSlug}" is deprecated and cannot be downloaded.`,
    };
  }

  return {
    ok: true,
    slug: cleanSlug,
    name: String(doc.name || cleanSlug),
    version: chosen.version,
    svg: chosen.optimizedSvg,
  };
}

export async function incrementIconDownloads(slug: string): Promise<void> {
  try {
    const col = await getIconsCollection();
    await col.updateOne(
      { slug: slugifyIconName(slug) },
      { $inc: { downloads: 1 } }
    );
  } catch {
    /* non-fatal analytics counter */
  }
}
