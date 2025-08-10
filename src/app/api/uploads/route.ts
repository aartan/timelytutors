import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { saveUpload, fileUrl } from "@/lib/services/storage";

/** Uploads attachments for messages (authenticated). */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    const stored = await saveUpload(file, {
      allowedMime: new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
    });
    return NextResponse.json({
      url: fileUrl(stored.fileKey),
      name: stored.fileName,
      mimeType: stored.mimeType,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 400 }
    );
  }
}
