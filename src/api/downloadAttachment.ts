// src/api/downloadAttachment.ts

function extFromContentType(ct: string | null): string | null {
  const t = (ct ?? "").toLowerCase().split(";")[0].trim();
  const map: Record<string, string> = {
    "application/pdf": "pdf",
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "text/plain": "txt",
    "text/html": "html",
    "application/zip": "zip",
    "application/json": "json",
    "message/rfc822": "eml",
  };
  return map[t] ?? null;
}

async function extFromMagicBytes(blob: Blob): Promise<string | null> {
  const buf = await blob.slice(0, 32).arrayBuffer();
  const b = new Uint8Array(buf);

  // PDF: 25 50 44 46 (" %PDF ")
  if (b.length >= 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return "pdf";

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    b.length >= 8 &&
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
  ) return "png";

  // JPEG: FF D8 FF
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";

  // GIF: 47 49 46 38 ("GIF8")
  if (b.length >= 4 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return "gif";

  // ZIP: 50 4B 03 04
  if (b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) return "zip";

  return null;
}


/**
 * Downloads attachment from presigned GET url and forces a safe filename with extension.
 */
export async function downloadPresignedFile(downloadUrl: string, baseName: string) {
  const res = await fetch(downloadUrl, { method: "GET" });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Download failed (${res.status}): ${text}`.trim());
  }

  const blob = await res.blob();

  // 1) try content-type
  const ext1 = extFromContentType(res.headers.get("content-type"));

  // 2) fallback to magic bytes
  const ext2 = ext1 ?? (await extFromMagicBytes(blob));

  const ext = ext2 ?? "bin";

  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = `${baseName}.${ext}`;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

