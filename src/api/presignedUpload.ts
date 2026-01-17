// src/api/presignedUpload.ts

/**
 * Upload file to S3/MinIO presigned PUT URL.
 *
 * Rules:
 * - Use native fetch (no shared http/rawFetch).
 * - Do NOT set headers that were NOT signed by backend (will break signature).
 * - By default we DO NOT set Content-Type.
 * - If backend signed Content-Type, pass it explicitly via options.contentType.
 */
export async function uploadFileToPresignedUrl(
  presignedUrl: string,
  file: File,
  options?: {
    /**
     * If backend included Content-Type into the presigned signature,
     * you MUST send the exact same value here.
     *
     * If backend did NOT sign Content-Type — leave undefined.
     */
    contentType?: string;

    /**
     * If backend signed If-None-Match: *, keep enabled.
     * Turn off only if your presigned URL was generated without it.
     */
    ifNoneMatch?: boolean;

    /**
     * Any other headers that backend signed (e.g. x-amz-acl, x-amz-meta-*)
     * IMPORTANT: values must exactly match what was signed.
     */
    signedHeaders?: Record<string, string>;
  },
): Promise<void> {
  const body = await file.arrayBuffer(); // avoids browser auto Content-Type

  const headers = new Headers();

  // default true to preserve your current behavior
  const ifNoneMatch = options?.ifNoneMatch ?? true;
  if (ifNoneMatch) {
    headers.set("If-None-Match", "*");
  }

  // add ONLY if it was signed; otherwise it can break signature
  if (options?.contentType) {
    headers.set("Content-Type", options.contentType.trim());
  }

  if (options?.signedHeaders) {
    for (const [k, v] of Object.entries(options.signedHeaders)) {
      if (v !== undefined && v !== null) headers.set(k, String(v));
    }
  }

  const res = await fetch(presignedUrl, {
    method: "PUT",
    headers,
    body,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Presigned upload failed (${res.status}): ${text}`);
  }
}
