import { randomBytes } from "crypto";
import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";

/**
 * File storage abstraction.
 *
 * Current driver: local filesystem (development). The interface is designed
 * so a cloud driver (S3 / R2 / GCS) can be dropped in for production —
 * see README "File storage".
 */

const UPLOAD_ROOT = path.join(process.cwd(), "storage", "uploads");

const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export interface StoredFile {
  fileName: string;
  fileKey: string;
  mimeType: string;
}

function sanitize(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

export async function saveUpload(
  file: File,
  opts?: { allowedMime?: Set<string>; maxSize?: number }
): Promise<StoredFile> {
  const allowed = opts?.allowedMime ?? ALLOWED_MIME;
  const maxSize = opts?.maxSize ?? MAX_SIZE;

  if (!allowed.has(file.type)) {
    throw new Error(`File type ${file.type || "unknown"} is not allowed.`);
  }
  if (file.size > maxSize) {
    throw new Error("File is too large (max 5MB).");
  }

  const ext = path.extname(file.name) || "";
  const fileKey = `${randomBytes(12).toString("hex")}-${sanitize(path.basename(file.name, ext))}${ext.toLowerCase()}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  await mkdir(UPLOAD_ROOT, { recursive: true });
  await writeFile(path.join(UPLOAD_ROOT, fileKey), buffer);

  return { fileName: file.name, fileKey, mimeType: file.type };
}

export function storedFilePath(fileKey: string): string {
  // Defensive: never allow path traversal outside the upload root.
  const resolved = path.resolve(UPLOAD_ROOT, fileKey);
  if (!resolved.startsWith(path.resolve(UPLOAD_ROOT))) {
    throw new Error("Invalid file key");
  }
  return resolved;
}

export async function deleteUpload(fileKey: string): Promise<void> {
  try {
    await unlink(storedFilePath(fileKey));
  } catch {
    // already gone — fine
  }
}

/** URL used by <img> / <a> tags; served via the authenticated /api/files route. */
export function fileUrl(fileKey: string): string {
  return `/api/files/${encodeURIComponent(fileKey)}`;
}
