import { MongoClient, type Collection, type Db, type Document } from "mongodb";
import { attachDatabasePool } from "@vercel/functions";

const dbName = (process.env.MONGODB_DB_NAME || "sse_icons").trim();

declare global {
  // eslint-disable-next-line no-var
  var _sseIconsMongoClient: MongoClient | undefined;
  // eslint-disable-next-line no-var
  var _sseIconsMongoPromise: Promise<MongoClient> | undefined;
  // eslint-disable-next-line no-var
  var _sseIconsIndexesReady: Promise<void> | undefined;
  // eslint-disable-next-line no-var
  var _sseIconsTaxonomyIndexesReady: Promise<void> | undefined;
}

function getNormalizedMongoUri(): string | null {
  const raw = (process.env.MONGODB_URI || "")
    .trim()
    .replace(/^MONGODB_URI=/i, "")
    .replace(/^["']|["']$/g, "")
    .trim();
  if (!raw || !/^mongodb(\+srv)?:\/\//i.test(raw)) {
    return null;
  }
  return raw;
}

export function isMongoConfigured(): boolean {
  return Boolean(getNormalizedMongoUri());
}

function getOrCreateClient(): MongoClient {
  if (!globalThis._sseIconsMongoClient) {
    const uri = getNormalizedMongoUri();
    if (!uri) {
      throw new Error(
        'MONGODB_URI is not configured or does not start with "mongodb://" or "mongodb+srv://".'
      );
    }
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      minPoolSize: 0,
      maxIdleTimeMS: 60_000,
      serverSelectionTimeoutMS: 12_000,
      connectTimeoutMS: 10_000,
      socketTimeoutMS: 25_000,
      appName: "SSE-Icons-Web",
    });
    attachDatabasePool(client);
    globalThis._sseIconsMongoClient = client;
  }
  return globalThis._sseIconsMongoClient;
}

export async function getMongoClient(): Promise<MongoClient> {
  const client = getOrCreateClient();
  if (!globalThis._sseIconsMongoPromise) {
    globalThis._sseIconsMongoPromise = client.connect().catch((err) => {
      globalThis._sseIconsMongoPromise = undefined;
      throw err;
    });
  }
  return globalThis._sseIconsMongoPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(dbName);
}

export async function getIconsCollection(): Promise<Collection<Document>> {
  const db = await getDb();
  const col = db.collection<Document>("icons");

  if (!globalThis._sseIconsIndexesReady) {
    globalThis._sseIconsIndexesReady = Promise.all([
      col.createIndex({ slug: 1 }, { unique: true }),
      col.createIndex({ qualifiedId: 1 }),
      col.createIndex({ collection: 1 }),
      col.createIndex({ category: 1 }),
      col.createIndex({ categories: 1 }),
      col.createIndex({ tags: 1 }),
      col.createIndex({ deprecated: 1 }),
      col.createIndex({ updatedAt: -1 }),
      col.createIndex({ downloads: -1 }),
    ])
      .then(() => undefined)
      .catch(() => undefined);
  }
  await globalThis._sseIconsIndexesReady;

  return col;
}

export async function getTaxonomyCollections(): Promise<{
  categoriesCol: Collection<Document>;
  tagsCol: Collection<Document>;
}> {
  const db = await getDb();
  const categoriesCol = db.collection<Document>("icon_categories");
  const tagsCol = db.collection<Document>("icon_tags");

  if (!globalThis._sseIconsTaxonomyIndexesReady) {
    globalThis._sseIconsTaxonomyIndexesReady = Promise.all([
      categoriesCol.createIndex({ slug: 1 }, { unique: true }),
      tagsCol.createIndex({ slug: 1 }, { unique: true }),
    ])
      .then(() => undefined)
      .catch(() => undefined);
  }
  await globalThis._sseIconsTaxonomyIndexesReady;

  return { categoriesCol, tagsCol };
}
