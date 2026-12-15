import { AwsClient } from "aws4fetch";

import { getTurso } from "@/integrations/turso/client";
import { isR2ObjectId, resolveMediaStorage, type MediaStorageMode } from "@/lib/media-storage";

export type R2Config = {
  accountId: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicDomain: string;
  prefix: string;
};
export type R2Status = {
  source: "admin" | "environment" | "none";
  configured: boolean;
  accountId: string;
  bucket: string;
  publicDomain: string;
  prefix: string;
  hasAccessKey: boolean;
  hasSecret: boolean;
};
export type MediaEntry = {
  id: string;
  source: "R2" | "DB";
  filename: string;
  contentType: string;
  size: number;
  url: string;
  createdAt: string;
};

const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
const MEDIA_TABLE_SQL =
  "CREATE TABLE IF NOT EXISTS media_objects (id TEXT PRIMARY KEY, filename TEXT NOT NULL, content_type TEXT NOT NULL, size INTEGER NOT NULL, data BLOB NOT NULL, created_at TEXT NOT NULL)";

async function assertAdmin(userId: number): Promise<void> {
  const { assertAdminAccess } = await import("@/integrations/turso/admin-guard.server");
  await assertAdminAccess(userId);
}
async function ensureMediaTable(): Promise<void> {
  await getTurso().execute(MEDIA_TABLE_SQL);
}
function cleanPrefix(value: string): string {
  return value
    .trim()
    .replace(/\\/g, "/")
    .split("/")
    .filter((part) => part && part !== "." && part !== "..")
    .map((part) => part.replace(/[^a-zA-Z0-9._-]/g, "-"))
    .join("/");
}
function asConfig(value: unknown): R2Config | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const config: R2Config = {
    accountId: String(raw.accountId ?? "").trim(),
    bucket: String(raw.bucket ?? "").trim(),
    accessKeyId: String(raw.accessKeyId ?? "").trim(),
    secretAccessKey: String(raw.secretAccessKey ?? "").trim(),
    publicDomain: String(raw.publicDomain ?? "")
      .trim()
      .replace(/\/$/, ""),
    prefix: cleanPrefix(String(raw.prefix ?? "")),
  };
  if (
    !config.accountId ||
    !config.bucket ||
    !config.accessKeyId ||
    !config.secretAccessKey ||
    !config.prefix
  )
    return null;
  try {
    const domain = new URL(config.publicDomain);
    if (domain.protocol !== "https:" && domain.protocol !== "http:") return null;
  } catch {
    return null;
  }
  return config;
}
async function storedR2Config(): Promise<R2Config | null> {
  const result = await getTurso().execute({
    sql: "SELECT value FROM settings WHERE key = 'store_r2'",
    args: [],
  });
  if (!result.rows[0]?.value) return null;
  try {
    return asConfig(JSON.parse(String(result.rows[0].value)));
  } catch {
    return null;
  }
}
function environmentR2Config(): R2Config | null {
  return asConfig({
    accountId: process.env["R2_ACCOUNT_ID"],
    bucket: process.env["R2_BUCKET_NAME"],
    accessKeyId: process.env["R2_ACCESS_KEY_ID"],
    secretAccessKey: process.env["R2_SECRET_ACCESS_KEY"],
    publicDomain: process.env["R2_PUBLIC_DOMAIN"],
    prefix: process.env["R2_PREFIX"],
  });
}
/** Resolves admin credentials on every request; environment credentials are a fallback only. */
export async function resolveR2Config(): Promise<{
  config: R2Config | null;
  source: R2Status["source"];
}> {
  const admin = await storedR2Config();
  if (admin) return { config: admin, source: "admin" };
  const env = environmentR2Config();
  return env ? { config: env, source: "environment" } : { config: null, source: "none" };
}
function statusOf(config: R2Config | null, source: R2Status["source"]): R2Status {
  return {
    source,
    configured: Boolean(config),
    accountId: config?.accountId ?? "",
    bucket: config?.bucket ?? "",
    publicDomain: config?.publicDomain ?? "",
    prefix: config?.prefix ?? "",
    hasAccessKey: Boolean(config?.accessKeyId),
    hasSecret: Boolean(config?.secretAccessKey),
  };
}
export async function getR2Status(userId: number): Promise<R2Status> {
  await assertAdmin(userId);
  const { config, source } = await resolveR2Config();
  return statusOf(config, source);
}
function clientFor(config: R2Config): AwsClient {
  return new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: "s3",
    region: "auto",
    retries: 0,
  });
}
function endpoint(config: R2Config): string {
  return "https://" + config.accountId + ".r2.cloudflarestorage.com";
}
function encodeKey(key: string): string {
  return key.split("/").map(encodeURIComponent).join("/");
}
function objectUrl(config: R2Config, key: string): string {
  return endpoint(config) + "/" + encodeURIComponent(config.bucket) + "/" + encodeKey(key);
}
function decodeXml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}
async function listR2(config: R2Config, limit = 200): Promise<MediaEntry[]> {
  const url = new URL(endpoint(config) + "/" + encodeURIComponent(config.bucket));
  url.searchParams.set("list-type", "2");
  url.searchParams.set("max-keys", String(Math.min(200, Math.max(1, limit))));
  url.searchParams.set("prefix", config.prefix + "/");
  const response = await clientFor(config).fetch(url, { method: "GET" });
  if (!response.ok) throw new Error("Could not list objects in the R2 bucket.");
  const xml = await response.text();
  const entries: MediaEntry[] = [];
  for (const match of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
    const block = match[1];
    const key = decodeXml(block.match(/<Key>([\s\S]*?)<\/Key>/)?.[1] ?? "");
    if (!key || key.endsWith("/")) continue;
    const size = Number(block.match(/<Size>(\d+)<\/Size>/)?.[1] ?? 0);
    const createdAt = decodeXml(block.match(/<LastModified>([\s\S]*?)<\/LastModified>/)?.[1] ?? "");
    const filename = key.slice(key.lastIndexOf("/") + 1);
    entries.push({
      id: "r2:" + key,
      source: "R2",
      filename,
      contentType: mimeForFilename(filename),
      size,
      url: config.publicDomain + "/" + encodeKey(key),
      createdAt,
    });
  }
  return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
function mimeForFilename(filename: string): string {
  const extension = filename.split(".").pop()?.toLowerCase();
  const types: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    avif: "image/avif",
  };
  return types[extension ?? ""] ?? "application/octet-stream";
}
async function saveToDatabase(input: {
  filename: string;
  contentType: string;
  bytes: Uint8Array;
}): Promise<MediaEntry> {
  await ensureMediaTable();
  const id = "db_" + crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await getTurso().execute({
    sql: "INSERT INTO media_objects (id, filename, content_type, size, data, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    args: [id, input.filename, input.contentType, input.bytes.byteLength, input.bytes, createdAt],
  });
  return {
    id,
    source: "DB",
    filename: input.filename,
    contentType: input.contentType,
    size: input.bytes.byteLength,
    url: "/api/media/" + id,
    createdAt,
  };
}
async function saveToR2(
  config: R2Config,
  input: { filename: string; contentType: string; bytes: Uint8Array },
): Promise<MediaEntry> {
  const key = config.prefix + "/" + crypto.randomUUID() + "-" + input.filename;
  const response = await clientFor(config).fetch(objectUrl(config, key), {
    method: "PUT",
    headers: { "content-type": input.contentType },
    body: input.bytes.buffer.slice(
      input.bytes.byteOffset,
      input.bytes.byteOffset + input.bytes.byteLength,
    ) as ArrayBuffer,
  });
  if (!response.ok) throw new Error("R2 upload failed with status " + response.status + ".");
  return {
    id: "r2:" + key,
    source: "R2",
    filename: input.filename,
    contentType: input.contentType,
    size: input.bytes.byteLength,
    url: config.publicDomain + "/" + encodeKey(key),
    createdAt: new Date().toISOString(),
  };
}
export async function uploadMedia(
  userId: number,
  input: { filename: string; contentType: string; dataUrl: string },
): Promise<MediaEntry> {
  await assertAdmin(userId);
  const contentType = input.contentType.toLowerCase();
  if (!ALLOWED_TYPES.has(contentType))
    throw new Error("Choose a JPEG, PNG, WebP, GIF or AVIF image.");
  const match = input.dataUrl.match(/^data:([a-z0-9.+/-]+);base64,([a-z0-9+/=]+)$/i);
  if (!match || match[1].toLowerCase() !== contentType)
    throw new Error("The uploaded image data is invalid.");
  const bytes = Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0));
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_MEDIA_BYTES)
    throw new Error("Images must be smaller than 5 MB.");
  const filename =
    input.filename
      .split(/[\\/]/)
      .pop()
      ?.replace(/[^a-zA-Z0-9._-]/g, "-")
      .slice(-120) || "upload";
  const { config } = await resolveR2Config();
  let mode: MediaStorageMode = "auto";
  const setting = await getTurso().execute({
    sql: "SELECT value FROM settings WHERE key = 'store_media'",
    args: [],
  });
  if (setting.rows[0]?.value === "r2" || setting.rows[0]?.value === "database")
    mode = String(setting.rows[0].value) as MediaStorageMode;
  const backend = resolveMediaStorage(mode, Boolean(config));
  if (backend === "database") return saveToDatabase({ filename, contentType, bytes });
  try {
    return await saveToR2(config!, { filename, contentType, bytes });
  } catch (error) {
    if (mode === "auto") return saveToDatabase({ filename, contentType, bytes });
    throw error;
  }
}
export async function listMedia(userId: number): Promise<{ entries: MediaEntry[]; r2: R2Status }> {
  await assertAdmin(userId);
  await ensureMediaTable();
  const rows = await getTurso().execute(
    "SELECT id, filename, content_type, size, created_at FROM media_objects ORDER BY created_at DESC LIMIT 200",
  );
  const databaseEntries: MediaEntry[] = rows.rows.map((row) => ({
    id: String(row.id),
    source: "DB",
    filename: String(row.filename),
    contentType: String(row.content_type),
    size: Number(row.size),
    url: "/api/media/" + String(row.id),
    createdAt: String(row.created_at),
  }));
  const { config, source } = await resolveR2Config();
  const r2 = statusOf(config, source);
  let r2Entries: MediaEntry[] = [];
  if (config) {
    try {
      r2Entries = await listR2(config, 200);
    } catch {
      /* preserve database entries if R2 is unavailable */
    }
  }
  return {
    entries: [...databaseEntries, ...r2Entries].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    ),
    r2,
  };
}
export async function deleteMedia(userId: number, id: string): Promise<{ ok: true }> {
  await assertAdmin(userId);
  if (isR2ObjectId(id)) {
    const { config } = await resolveR2Config();
    if (!config)
      throw new Error(
        "R2 credentials are not configured; restore them before deleting this object.",
      );
    const key = id.slice("r2:".length);
    if (!key.startsWith(config.prefix + "/"))
      throw new Error("This object is outside the configured project prefix.");
    const response = await clientFor(config).fetch(objectUrl(config, key), { method: "DELETE" });
    if (!response.ok && response.status !== 404)
      throw new Error("R2 delete failed with status " + response.status + ".");
    return { ok: true };
  }
  await ensureMediaTable();
  await getTurso().execute({ sql: "DELETE FROM media_objects WHERE id = ?", args: [id] });
  return { ok: true };
}
export async function getDatabaseMedia(
  id: string,
): Promise<{ contentType: string; bytes: Uint8Array } | null> {
  if (!/^db_[a-z0-9-]{20,}$/i.test(id)) return null;
  const result = await getTurso().execute({
    sql: "SELECT content_type, data FROM media_objects WHERE id = ?",
    args: [id],
  });
  const row = result.rows[0];
  if (!row) return null;
  const value = row.data;
  if (value instanceof Uint8Array) return { contentType: String(row.content_type), bytes: value };
  if (value instanceof ArrayBuffer)
    return { contentType: String(row.content_type), bytes: new Uint8Array(value) };
  return null;
}
export async function saveTestedR2Config(userId: number, input: R2Config): Promise<R2Status> {
  await assertAdmin(userId);
  const stored = await storedR2Config();
  const fromEnv = environmentR2Config();
  const candidate = asConfig({
    ...input,
    accessKeyId: input.accessKeyId || stored?.accessKeyId || fromEnv?.accessKeyId,
    secretAccessKey: input.secretAccessKey || stored?.secretAccessKey || fromEnv?.secretAccessKey,
  });
  if (!candidate) throw new Error("Complete every R2 field before saving.");
  await listR2(candidate, 1);
  await getTurso().execute({
    sql: "INSERT INTO settings (key, value, updated_at) VALUES ('store_r2', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    args: [JSON.stringify(candidate), new Date().toISOString()],
  });
  return statusOf(candidate, "admin");
}
export async function removeAdminR2Config(userId: number): Promise<R2Status> {
  await assertAdmin(userId);
  await getTurso().execute({ sql: "DELETE FROM settings WHERE key = 'store_r2'", args: [] });
  const { config, source } = await resolveR2Config();
  return statusOf(config, source);
}
