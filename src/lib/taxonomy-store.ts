import { DEFAULT_ICON_CATEGORIES, slugifyIconName } from "./constants";
import { getIconsCollection, getTaxonomyCollections } from "./mongodb";
import type { TaxonomyItem } from "./types";

const DEFAULT_COLORS = [
  "#6366f1",
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#f43f5e",
];

function pickColor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return DEFAULT_COLORS[h % DEFAULT_COLORS.length];
}

function cleanHexColor(raw?: string | null, fallbackSeed = "sse"): string {
  const c = (raw || "").trim();
  if (/^#[0-9a-f]{6}$/i.test(c)) return c;
  return pickColor(fallbackSeed);
}

// ============================================================================
// CATEGORIES (List, Create, Rename/Edit with propagation, Delete/Reassign)
// ============================================================================
export async function listCategoriesWithStats(): Promise<TaxonomyItem[]> {
  const [{ categoriesCol }, iconsCol] = await Promise.all([
    getTaxonomyCollections(),
    getIconsCollection(),
  ]);

  const [managedDocs, iconDocs] = await Promise.all([
    categoriesCol.find({}).sort({ name: 1 }).toArray(),
    iconsCol
      .find(
        {},
        {
          projection: {
            slug: 1,
            name: 1,
            category: 1,
            categories: 1,
            latestSvg: 1,
          },
        }
      )
      .sort({ downloads: -1, updatedAt: -1 })
      .toArray(),
  ]);

  const map = new Map<string, TaxonomyItem>();

  // 1. Seed with managed MongoDB categories first
  for (const doc of managedDocs) {
    const slug = String(doc.slug || slugifyIconName(String(doc.name || "")));
    if (!slug) continue;
    map.set(slug, {
      slug,
      name: String(doc.name || slug),
      description: String(doc.description || ""),
      color: cleanHexColor(
        typeof doc.color === "string" ? doc.color : null,
        slug
      ),
      iconCount: 0,
      isManaged: true,
      sampleSvgs: [],
      updatedAt: doc.updatedAt
        ? new Date(doc.updatedAt as string | Date).toISOString()
        : null,
    });
  }

  // 2. Count icons & collect live previews across every icon document
  for (const ic of iconDocs) {
    const cats = Array.isArray(ic.categories)
      ? ic.categories.map(String)
      : typeof ic.category === "string"
        ? [ic.category]
        : [];
    const seenForIcon = new Set<string>();
    for (const rawName of cats) {
      const cleanName = rawName.trim();
      const slug = slugifyIconName(cleanName);
      if (!slug || seenForIcon.has(slug)) continue;
      seenForIcon.add(slug);

      let entry = map.get(slug);
      if (!entry) {
        entry = {
          slug,
          name: cleanName,
          description: "",
          color: pickColor(slug),
          iconCount: 0,
          isManaged: false,
          sampleSvgs: [],
          updatedAt: null,
        };
        map.set(slug, entry);
      }
      entry.iconCount += 1;
      if (
        entry.sampleSvgs.length < 4 &&
        typeof ic.latestSvg === "string" &&
        ic.latestSvg.trim()
      ) {
        entry.sampleSvgs.push({
          slug: String(ic.slug),
          name: String(ic.name || ic.slug),
          svg: ic.latestSvg,
        });
      }
    }
  }

  // 3. If database is completely empty, also include default starter categories so admin sees them
  if (map.size === 0) {
    for (const defName of DEFAULT_ICON_CATEGORIES.slice(0, 10)) {
      const slug = slugifyIconName(defName);
      map.set(slug, {
        slug,
        name: defName,
        description: "",
        color: pickColor(slug),
        iconCount: 0,
        isManaged: false,
        sampleSvgs: [],
        updatedAt: null,
      });
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.iconCount - a.iconCount || a.name.localeCompare(b.name)
  );
}

export async function createCategoryRecord(params: {
  name: string;
  description?: string;
  color?: string;
}): Promise<TaxonomyItem> {
  const name = params.name.trim();
  const slug = slugifyIconName(name);
  if (!name || !slug) {
    throw new Error("A valid category name is required.");
  }

  const { categoriesCol } = await getTaxonomyCollections();
  const now = new Date();
  const color = cleanHexColor(params.color, slug);
  const description = (params.description || "").trim();

  const existing = await categoriesCol.findOne({ slug });
  if (existing) {
    throw new Error(`Category "${name}" already exists.`);
  }

  await categoriesCol.insertOne({
    slug,
    name,
    description,
    color,
    createdAt: now,
    updatedAt: now,
  });

  return {
    slug,
    name,
    description,
    color,
    iconCount: 0,
    isManaged: true,
    sampleSvgs: [],
    updatedAt: now.toISOString(),
  };
}

export async function updateCategoryRecord(
  currentSlug: string,
  params: {
    name?: string;
    description?: string;
    color?: string;
  }
): Promise<TaxonomyItem> {
  const oldSlug = slugifyIconName(currentSlug);
  if (!oldSlug) throw new Error("Invalid category slug.");

  const [{ categoriesCol }, iconsCol] = await Promise.all([
    getTaxonomyCollections(),
    getIconsCollection(),
  ]);

  const existingManaged = await categoriesCol.findOne({ slug: oldSlug });
  const allCats = await listCategoriesWithStats();
  const existingEntry = allCats.find((c) => c.slug === oldSlug);

  const oldName = String(existingManaged?.name || existingEntry?.name || currentSlug);
  const nextName = (params.name || oldName).trim();
  const nextSlug = slugifyIconName(nextName);
  if (!nextName || !nextSlug) {
    throw new Error("A valid category name is required.");
  }

  const nextColor = cleanHexColor(
    params.color ?? (typeof existingManaged?.color === "string" ? existingManaged.color : existingEntry?.color),
    nextSlug
  );
  const nextDesc =
    params.description !== undefined
      ? params.description.trim()
      : String(existingManaged?.description || "");
  const now = new Date();

  // If renaming to another slug that already exists in managed docs, merge them cleanly
  if (nextSlug !== oldSlug) {
    await categoriesCol.deleteOne({ slug: oldSlug });
  }

  await categoriesCol.updateOne(
    { slug: nextSlug },
    {
      $set: {
        slug: nextSlug,
        name: nextName,
        description: nextDesc,
        color: nextColor,
        updatedAt: now,
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true }
  );

  // Propagate rename across ALL icons carrying the old category name!
  if (nextName !== oldName) {
    const affected = await iconsCol
      .find({ $or: [{ categories: oldName }, { category: oldName }] })
      .toArray();

    for (const ic of affected) {
      const rawCats = Array.isArray(ic.categories)
        ? ic.categories.map(String)
        : typeof ic.category === "string"
          ? [ic.category]
          : [];
      const updatedCats = Array.from(
        new Set(rawCats.map((c) => (c.trim() === oldName ? nextName : c.trim())))
      ).filter(Boolean);
      await iconsCol.updateOne(
        { _id: ic._id },
        {
          $set: {
            categories: updatedCats,
            category: updatedCats[0] || nextName,
            updatedAt: now,
          },
        }
      );
    }
  }

  const fresh = await listCategoriesWithStats();
  return (
    fresh.find((c) => c.slug === nextSlug) || {
      slug: nextSlug,
      name: nextName,
      description: nextDesc,
      color: nextColor,
      iconCount: 0,
      isManaged: true,
      sampleSvgs: [],
      updatedAt: now.toISOString(),
    }
  );
}

export async function deleteCategoryRecord(
  currentSlug: string,
  reassignTo?: string | null
): Promise<{ deletedName: string; affectedIcons: number }> {
  const oldSlug = slugifyIconName(currentSlug);
  if (!oldSlug) throw new Error("Invalid category slug.");

  const [{ categoriesCol }, iconsCol] = await Promise.all([
    getTaxonomyCollections(),
    getIconsCollection(),
  ]);

  const existingManaged = await categoriesCol.findOne({ slug: oldSlug });
  const allCats = await listCategoriesWithStats();
  const existingEntry = allCats.find((c) => c.slug === oldSlug);
  const oldName = String(existingManaged?.name || existingEntry?.name || currentSlug);

  await categoriesCol.deleteOne({ slug: oldSlug });

  const fallback = (reassignTo || "").trim() || "Others";
  const affected = await iconsCol
    .find({ $or: [{ categories: oldName }, { category: oldName }] })
    .toArray();

  const now = new Date();
  for (const ic of affected) {
    const rawCats = Array.isArray(ic.categories)
      ? ic.categories.map(String)
      : typeof ic.category === "string"
        ? [ic.category]
        : [];
    const remaining = rawCats
      .map((c) => c.trim())
      .filter((c) => c && c !== oldName);
    const nextCats = remaining.length > 0 ? remaining : [fallback];
    await iconsCol.updateOne(
      { _id: ic._id },
      {
        $set: {
          categories: Array.from(new Set(nextCats)),
          category: nextCats[0],
          updatedAt: now,
        },
      }
    );
  }

  return { deletedName: oldName, affectedIcons: affected.length };
}

// ============================================================================
// TAGS (List, Create, Rename/Merge with propagation, Delete)
// ============================================================================
export async function listTagsWithStats(): Promise<TaxonomyItem[]> {
  const [{ tagsCol }, iconsCol] = await Promise.all([
    getTaxonomyCollections(),
    getIconsCollection(),
  ]);

  const [managedDocs, iconDocs] = await Promise.all([
    tagsCol.find({}).sort({ name: 1 }).toArray(),
    iconsCol
      .find({}, { projection: { slug: 1, name: 1, tags: 1, latestSvg: 1 } })
      .sort({ downloads: -1, updatedAt: -1 })
      .toArray(),
  ]);

  const map = new Map<string, TaxonomyItem>();

  for (const doc of managedDocs) {
    const slug = String(doc.slug || slugifyIconName(String(doc.name || "")));
    if (!slug) continue;
    map.set(slug, {
      slug,
      name: String(doc.name || slug).toLowerCase(),
      description: String(doc.description || ""),
      color: cleanHexColor(
        typeof doc.color === "string" ? doc.color : null,
        slug
      ),
      iconCount: 0,
      isManaged: true,
      sampleSvgs: [],
      updatedAt: doc.updatedAt
        ? new Date(doc.updatedAt as string | Date).toISOString()
        : null,
    });
  }

  for (const ic of iconDocs) {
    const tags = Array.isArray(ic.tags) ? ic.tags.map(String) : [];
    const seenForIcon = new Set<string>();
    for (const rawTag of tags) {
      const cleanName = rawTag.trim().toLowerCase();
      const slug = slugifyIconName(cleanName);
      if (!slug || seenForIcon.has(slug)) continue;
      seenForIcon.add(slug);

      let entry = map.get(slug);
      if (!entry) {
        entry = {
          slug,
          name: cleanName,
          description: "",
          color: pickColor(slug),
          iconCount: 0,
          isManaged: false,
          sampleSvgs: [],
          updatedAt: null,
        };
        map.set(slug, entry);
      }
      entry.iconCount += 1;
      if (
        entry.sampleSvgs.length < 4 &&
        typeof ic.latestSvg === "string" &&
        ic.latestSvg.trim()
      ) {
        entry.sampleSvgs.push({
          slug: String(ic.slug),
          name: String(ic.name || ic.slug),
          svg: ic.latestSvg,
        });
      }
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.iconCount - a.iconCount || a.name.localeCompare(b.name)
  );
}

export async function createTagRecord(params: {
  name: string;
  description?: string;
  color?: string;
}): Promise<TaxonomyItem> {
  const name = params.name.trim().toLowerCase().replace(/^#+/, "");
  const slug = slugifyIconName(name);
  if (!name || !slug) throw new Error("A valid tag name is required.");

  const { tagsCol } = await getTaxonomyCollections();
  const existing = await tagsCol.findOne({ slug });
  if (existing) throw new Error(`Tag "#${name}" already exists.`);

  const now = new Date();
  const color = cleanHexColor(params.color, slug);
  const description = (params.description || "").trim();

  await tagsCol.insertOne({
    slug,
    name,
    description,
    color,
    createdAt: now,
    updatedAt: now,
  });

  return {
    slug,
    name,
    description,
    color,
    iconCount: 0,
    isManaged: true,
    sampleSvgs: [],
    updatedAt: now.toISOString(),
  };
}

export async function updateTagRecord(
  currentSlug: string,
  params: {
    name?: string;
    description?: string;
    color?: string;
  }
): Promise<TaxonomyItem> {
  const oldSlug = slugifyIconName(currentSlug);
  if (!oldSlug) throw new Error("Invalid tag slug.");

  const [{ tagsCol }, iconsCol] = await Promise.all([
    getTaxonomyCollections(),
    getIconsCollection(),
  ]);

  const existingManaged = await tagsCol.findOne({ slug: oldSlug });
  const allTags = await listTagsWithStats();
  const existingEntry = allTags.find((t) => t.slug === oldSlug);

  const oldName = String(
    existingManaged?.name || existingEntry?.name || currentSlug
  ).toLowerCase();
  const nextName = (params.name || oldName)
    .trim()
    .toLowerCase()
    .replace(/^#+/, "");
  const nextSlug = slugifyIconName(nextName);
  if (!nextName || !nextSlug) throw new Error("A valid tag name is required.");

  const nextColor = cleanHexColor(
    params.color ??
      (typeof existingManaged?.color === "string"
        ? existingManaged.color
        : existingEntry?.color),
    nextSlug
  );
  const nextDesc =
    params.description !== undefined
      ? params.description.trim()
      : String(existingManaged?.description || "");
  const now = new Date();

  if (nextSlug !== oldSlug) {
    await tagsCol.deleteOne({ slug: oldSlug });
  }

  await tagsCol.updateOne(
    { slug: nextSlug },
    {
      $set: {
        slug: nextSlug,
        name: nextName,
        description: nextDesc,
        color: nextColor,
        updatedAt: now,
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true }
  );

  // Propagate tag rename / merge across all icons
  if (nextName !== oldName) {
    const affected = await iconsCol.find({ tags: oldName }).toArray();
    for (const ic of affected) {
      const rawTags = Array.isArray(ic.tags) ? ic.tags.map(String) : [];
      const nextTags = Array.from(
        new Set(
          rawTags.map((t) =>
            t.trim().toLowerCase() === oldName ? nextName : t.trim().toLowerCase()
          )
        )
      ).filter(Boolean);
      await iconsCol.updateOne(
        { _id: ic._id },
        { $set: { tags: nextTags, updatedAt: now } }
      );
    }
  }

  const fresh = await listTagsWithStats();
  return (
    fresh.find((t) => t.slug === nextSlug) || {
      slug: nextSlug,
      name: nextName,
      description: nextDesc,
      color: nextColor,
      iconCount: 0,
      isManaged: true,
      sampleSvgs: [],
      updatedAt: now.toISOString(),
    }
  );
}

export async function deleteTagRecord(
  currentSlug: string
): Promise<{ deletedName: string; affectedIcons: number }> {
  const oldSlug = slugifyIconName(currentSlug);
  if (!oldSlug) throw new Error("Invalid tag slug.");

  const [{ tagsCol }, iconsCol] = await Promise.all([
    getTaxonomyCollections(),
    getIconsCollection(),
  ]);

  const existingManaged = await tagsCol.findOne({ slug: oldSlug });
  const allTags = await listTagsWithStats();
  const existingEntry = allTags.find((t) => t.slug === oldSlug);
  const oldName = String(
    existingManaged?.name || existingEntry?.name || currentSlug
  ).toLowerCase();

  await tagsCol.deleteOne({ slug: oldSlug });

  const affected = await iconsCol.find({ tags: oldName }).toArray();
  const now = new Date();
  for (const ic of affected) {
    const rawTags = Array.isArray(ic.tags) ? ic.tags.map(String) : [];
    const nextTags = rawTags
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t && t !== oldName);
    await iconsCol.updateOne(
      { _id: ic._id },
      { $set: { tags: nextTags, updatedAt: now } }
    );
  }

  return { deletedName: oldName, affectedIcons: affected.length };
}
