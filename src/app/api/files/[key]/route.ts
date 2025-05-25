import { readFile } from "fs/promises";
import { NextResponse } from "next/server";
import { storedFilePath } from "@/lib/services/storage";
import { getSession } from "@/lib/session";

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

/**
 * Serves uploaded files to authenticated users only.
 *
 * Known limitation: any authenticated user can read any file by key.
 * For production with sensitive attachments, replace this with signed
 * object-store URLs (S3/R2) — the storage abstraction is ready for it.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ key: string }> }
) {
  const session = await getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { key } = await params;
  try {
    const path = storedFilePath(decodeURIComponent(key));
    const data = await readFile(path);
    const ext = key.slice(key.lastIndexOf(".")).toLowerCase();
    const type = MIME[ext] ?? "application/octet-stream";

    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": type,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
