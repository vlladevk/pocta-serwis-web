// src/api/attachments.ts
// Comments in English.

import type { AttachmentDownloadUrlResponse } from "@/types/mail";

export function createAttachmentsApi(client: { apiFetch: <T>(p: string, i?: any) => Promise<T> }) {
  return {
    /**
     * GET /api/v1/messages/{messageId}/attachments/{slotNo}/download-url
     */
    async getDownloadUrl(messageId: number, slotNo: number): Promise<AttachmentDownloadUrlResponse> {
      return client.apiFetch<AttachmentDownloadUrlResponse>(
        `/api/v1/messages/${messageId}/attachments/${slotNo}/download-url`,
        { method: "GET" }
      );
    },
  };
}
