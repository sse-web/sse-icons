import type { Document, Filter } from "mongodb";
import {
  buildCanonicalSlug,
  buildQualifiedId,
  slugifyCollection,
  slugifyIconName,
} from "./constants";
import { getIconsCollection } from "./mongodb";
import { sanitizeAndOptimizeSvg } from "./svg-optimizer";
import type {
  CollectionSummary,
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

function normalizeCategories(
  categories?: string[],
  fallbackCategory?: string
): string[] {
  const raw = Array.isArray(categories) ? categories : [];
  const merged = [...raw, ...(fallbackCategory ? [fallbackCategory] : [])]
    .map((c) => String(c || "").trim())
    .filter((c) => c.length > 0 && c.length <= 60);
  const unique = Array.from(new Set(merged));
  return unique.length > 0 ? unique.slice(0, 12) : ["Developer"];
}

function normalizeTags(tags?: string[]): string[] {
  if (!Array.isArray(tags)) return [];
  return Array.from(
    new Set(
      tags
        .map((t) => String(t || "").trim().toLowerCase())
        .filter((t) => t.length > 0 && t.length <= 40)
    )
  ).slice(0, 25);
}

function normalizeUrlField(url?: string | null): string | null {
  const cleaned = (url || "").trim();
  if (!cleaned) return null;
  if (/^https?:\/\//i.test(cleaned)) return cleaned.slice(0, 300);
  return null;
}

function iconLookupFilter(identifier: string): Filter<Document> {
  const raw = decodeURIComponent(identifier || "").trim().toLowerCase();
  if (raw.includes(":")) {
    const [colPart, ...rest] = raw.split(":");
    const col = slugifyCollection(colPart);
    const shortId = slugifyIconName(rest.join(":"));
    const qualified = buildQualifiedId(col, shortId);
    const canonicalSlug = buildCanonicalSlug(col, shortId);
    return {
      $or: [{ qualifiedId: qualified }, { slug: canonicalSlug }],
    };
  }
  const cleanSlug = slugifyIconName(raw);
  return {
    $or: [{ slug: cleanSlug }, { qualifiedId: raw }],
  };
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
  const slug = String(doc.slug);
  const collection =
    typeof doc.collection === "string" && doc.collection.trim()
      ? slugifyCollection(doc.collection)
      : "sse";
  const shortId =
    typeof doc.shortId === "string" && doc.shortId.trim()
      ? slugifyIconName(doc.shortId)
      : slug;
  const qualifiedId =
    typeof doc.qualifiedId === "string" && doc.qualifiedId.trim()
      ? doc.qualifiedId.trim()
      : buildQualifiedId(collection, shortId);
  const categories = normalizeCategories(
    Array.isArray(doc.categories) ? doc.categories.map(String) : undefined,
    typeof doc.category === "string" ? doc.category : undefined
  );

  return {
    id: String(doc._id),
    slug,
    collection,
    shortId,
    qualifiedId,
    name: String(doc.name),
    description: String(doc.description || ""),
    category: categories[0],
    categories,
    tags: Array.isArray(doc.tags) ? doc.tags.map(String) : [],
    url: typeof doc.url === "string" && doc.url.trim() ? doc.url.trim() : null,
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
  collection?: string;
  category?: string;
  tag?: string;
  sort?: "newest" | "downloads" | "name";
  includeDeprecated?: boolean;
  limit?: number;
}): Promise<{
  icons: IconListItem[];
  collections: Array<{ slug: string; count: number }>;
  categories: string[];
  popularTags: string[];
  totalCount: number;
  deprecatedCount: number;
  totalDownloads: number;
}> {
  const col = await getIconsCollection();
  const andClauses: Array<Filter<Document>> = [];

  if (!params?.includeDeprecated) {
    andClauses.push({ deprecated: { $ne: true } });
  }

  // Support prefix queries directly in search box: e.g. "vscode:ts" or "material-ui:"
  let searchQ = (params?.q || "").trim();
  let collectionFilter = (params?.collection || "all").trim().toLowerCase();

  const prefixMatch = searchQ.match(/^([a-z0-9-]+):(.*)$/i);
  if (prefixMatch) {
    const parsedCol = slugifyCollection(prefixMatch[1]);
    if (parsedCol) {
      collectionFilter = parsedCol;
      searchQ = prefixMatch[2].trim();
    }
  }

  if (collectionFilter && collectionFilter !== "all") {
    andClauses.push({ collection: collectionFilter });
  }

  if (params?.category && params.category !== "all") {
    andClauses.push({
      $or: [
        { categories: params.category },
        { category: params.category },
      ],
    });
  }

  if (params?.tag) {
    andClauses.push({ tags: params.tag.toLowerCase() });
  }

  if (searchQ) {
    const escaped = searchQ.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    andClauses.push({
      $or: [
        { name: regex },
        { slug: regex },
        { shortId: regex },
        { qualifiedId: regex },
        { collection: regex },
        { description: regex },
        { categories: regex },
        { category: regex },
        { tags: regex },
      ],
    });
  }

  const filter: Filter<Document> =
    andClauses.length > 0 ? { $and: andClauses } : {};

  const sortSpec: Record<string, 1 | -1> =
    params?.sort === "downloads"
      ? { downloads: -1, updatedAt: -1 }
      : params?.sort === "name"
        ? { name: 1 }
        : { updatedAt: -1 };

  const maxLimit = Math.min(500, Math.max(20, params?.limit || 300));

  const [docs, allMetaDocs] = await Promise.all([
    col
      .find(filter, {
        projection: { "versions.rawSvg": 0, "versions.optimizedSvg": 0 },
      })
      .sort(sortSpec)
      .limit(maxLimit)
      .toArray(),
    col
      .find(
        {},
        {
          projection: {
            collection: 1,
            category: 1,
            categories: 1,
            tags: 1,
            deprecated: 1,
            downloads: 1,
          },
        }
      )
      .toArray(),
  ]);

  const collectionCounts = new Map<string, number>();
  const catSet = new Set<string>();
  const tagCounts = new Map<string, number>();
  let deprecatedCount = 0;
  let totalDownloads = 0;

  for (const m of allMetaDocs) {
    const cSlug =
      typeof m.collection === "string" && m.collection.trim()
        ? slugifyCollection(m.collection)
        : "sse";
    collectionCounts.set(cSlug, (collectionCounts.get(cSlug) || 0) + 1);

    const cats = Array.isArray(m.categories)
      ? m.categories
      : typeof m.category === "string"
        ? [m.category]
        : [];
    for (const c of cats) {
      const clean = String(c).trim();
      if (clean) catSet.add(clean);
    }

    if (Array.isArray(m.tags)) {
      for (const t of m.tags) {
        const clean = String(t).trim().toLowerCase();
        if (clean) tagCounts.set(clean, (tagCounts.get(clean) || 0) + 1);
      }
    }

    if (m.deprecated) deprecatedCount += 1;
    totalDownloads += Number(m.downloads || 0);
  }

  const collections = Array.from(collectionCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([slug, count]) => ({ slug, count }));

  const popularTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 60)
    .map(([t]) => t);

  return {
    icons: docs.map(toListItem),
    collections,
    categories: Array.from(catSet).sort((a, b) => a.localeCompare(b)),
    popularTags,
    totalCount: allMetaDocs.length,
    deprecatedCount,
    totalDownloads,
  };
}

export async function listCollectionsSummary(): Promise<CollectionSummary[]> {
  const col = await getIconsCollection();
  const docs = await col
    .find(
      {},
      {
        projection: {
          slug: 1,
          name: 1,
          collection: 1,
          latestSvg: 1,
          deprecated: 1,
          downloads: 1,
        },
      }
    )
    .sort({ downloads: -1, updatedAt: -1 })
    .toArray();

  const map = new Map<string, CollectionSummary>();
  for (const d of docs) {
    const cSlug =
      typeof d.collection === "string" && d.collection.trim()
        ? slugifyCollection(d.collection)
        : "sse";
    let entry = map.get(cSlug);
    if (!entry) {
      entry = {
        slug: cSlug,
        count: 0,
        deprecatedCount: 0,
        totalDownloads: 0,
        sampleSvgs: [],
      };
      map.set(cSlug, entry);
    }
    entry.count += 1;
    if (d.deprecated) entry.deprecatedCount += 1;
    entry.totalDownloads += Number(d.downloads || 0);
    if (
      entry.sampleSvgs.length < 6 &&
      typeof d.latestSvg === "string" &&
      d.latestSvg.trim()
    ) {
      entry.sampleSvgs.push({
        slug: String(d.slug),
        name: String(d.name || d.slug),
        svg: d.latestSvg,
      });
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.count - a.count || a.slug.localeCompare(b.slug)
  );
}

export async function getIconBySlugPublic(
  identifier: string
): Promise<IconDetailPublic | null> {
  const col = await getIconsCollection();
  const doc = await col.findOne(iconLookupFilter(identifier));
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
  identifier: string
): Promise<IconDetailAdmin | null> {
  const col = await getIconsCollection();
  const doc = await col.findOne(iconLookupFilter(identifier));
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
  collection?: string;
  shortId?: string;
  slug?: string;
  description?: string;
  category?: string;
  categories?: string[];
  tags: string[];
  url?: string | null;
  svg: string;
  optimization: Partial<OptimizationOptions>;
  deprecated?: boolean;
  deprecationReason?: string | null;
  replacementSlug?: string | null;
  notes?: string;
  createdBy: string;
}): Promise<IconDetailAdmin> {
  const col = await getIconsCollection();
  const cleanCollection = slugifyCollection(params.collection || "sse") || "sse";
  const cleanShortId = slugifyIconName(
    params.shortId || params.slug || params.name
  );
  if (!cleanShortId) {
    throw new Error("A valid icon name or ID is required.");
  }

  const cleanSlug = params.slug?.trim()
    ? slugifyIconName(params.slug)
    : buildCanonicalSlug(cleanCollection, cleanShortId);
  const qualifiedId = buildQualifiedId(cleanCollection, cleanShortId);

  const existing = await col.findOne(
    { $or: [{ slug: cleanSlug }, { qualifiedId }] },
    { projection: { _id: 1, slug: 1 } }
  );
  if (existing) {
    throw new Error(
      `Icon "${qualifiedId}" (/${String(existing.slug)}) already exists.`
    );
  }

  const opt = sanitizeAndOptimizeSvg(params.svg, params.optimization);
  const nowIso = new Date().toISOString();
  const nowDate = new Date();
  const cleanCats = normalizeCategories(params.categories, params.category);
  const cleanTags = normalizeTags(params.tags);
  const cleanUrl = normalizeUrlField(params.url);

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
    collection: cleanCollection,
    shortId: cleanShortId,
    qualifiedId,
    name: params.name.trim(),
    description: (params.description || "").trim(),
    category: cleanCats[0],
    categories: cleanCats,
    tags: cleanTags,
    url: cleanUrl,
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
    replacementSlug:
      params.deprecated && params.replacementSlug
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
  identifier: string,
  patch: {
    name?: string;
    collection?: string;
    description?: string;
    category?: string;
    categories?: string[];
    tags?: string[];
    url?: string | null;
    deprecated?: boolean;
    deprecationReason?: string | null;
    replacementSlug?: string | null;
  }
): Promise<IconDetailAdmin | null> {
  const col = await getIconsCollection();
  const existing = await col.findOne(iconLookupFilter(identifier));
  if (!existing) return null;

  const setFields: Record<string, unknown> = { updatedAt: new Date() };

  if (typeof patch.name === "string" && patch.name.trim()) {
    setFields.name = patch.name.trim();
  }
  if (typeof patch.collection === "string" && patch.collection.trim()) {
    const cleanCol = slugifyCollection(patch.collection) || "sse";
    const shortId =
      typeof existing.shortId === "string" && existing.shortId
        ? existing.shortId
        : String(existing.slug);
    setFields.collection = cleanCol;
    setFields.qualifiedId = buildQualifiedId(cleanCol, shortId);
  }
  if (typeof patch.description === "string") {
    setFields.description = patch.description.trim();
  }
  if (Array.isArray(patch.categories) || typeof patch.category === "string") {
    const cleanCats = normalizeCategories(patch.categories, patch.category);
    setFields.categories = cleanCats;
    setFields.category = cleanCats[0];
  }
  if (Array.isArray(patch.tags)) {
    setFields.tags = normalizeTags(patch.tags);
  }
  if (patch.url !== undefined) {
    setFields.url = normalizeUrlField(patch.url);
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

  await col.updateOne({ _id: existing._id }, { $set: setFields });
  return getIconBySlugAdmin(String(existing.slug));
}

export async function publishNewIconVersion(
  identifier: string,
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
  const existing = await col.findOne(iconLookupFilter(identifier));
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
    { _id: existing._id },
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

  return getIconBySlugAdmin(String(existing.slug));
}

export async function toggleVersionDeprecation(
  identifier: string,
  targetVersion: string,
  deprecated: boolean,
  reason?: string | null
): Promise<IconDetailAdmin | null> {
  const col = await getIconsCollection();
  const existing = await col.findOne(iconLookupFilter(identifier));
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
    { _id: existing._id },
    {
      $set: {
        versions: nextVersions,
        updatedAt: new Date(),
      },
    }
  );

  return getIconBySlugAdmin(String(existing.slug));
}

export async function reoptimizeVersionInPlace(
  identifier: string,
  targetVersion: string,
  optimization: Partial<OptimizationOptions>
): Promise<IconDetailAdmin | null> {
  const col = await getIconsCollection();
  const existing = await col.findOne(iconLookupFilter(identifier));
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

  await col.updateOne({ _id: existing._id }, { $set: setFields });
  return getIconBySlugAdmin(String(existing.slug));
}

export async function deleteIconBySlug(identifier: string): Promise<boolean> {
  const col = await getIconsCollection();
  const res = await col.deleteOne(iconLookupFilter(identifier));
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

export async function resolveDownloadableIcon(
  identifier: string,
  requestedVersion?: string | null
): Promise<DownloadResolution> {
  const col = await getIconsCollection();
  const doc = await col.findOne(iconLookupFilter(identifier));
  if (!doc) {
    return { ok: false, status: 404, error: "Icon not found." };
  }

  const cleanSlug = String(doc.slug);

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

export async function incrementIconDownloads(identifier: string): Promise<void> {
  try {
    const col = await getIconsCollection();
    await col.updateOne(iconLookupFilter(identifier), {
      $inc: { downloads: 1 },
    });
  } catch {
    /* non-fatal */
  }
}
