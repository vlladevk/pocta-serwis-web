// src/api/drafts.ts
// Comments in English.

import type {
  MessageDraftCreateRequest,
  MessageDraftCreatedResponse,
  DraftAttachmentUploadResponse,
  DraftSentResponse,
} from "@/types/mail";

export function createDraftsApi(client: {
  apiFetch: <T>(p: string, i?: any) => Promise<T>;
  rawFetch: (url: string, init?: RequestInit) => Promise<Response>;
}) {
  return {
    /**
     * POST /api/v1/message-drafts
     */
    async createDraft(body: MessageDraftCreateRequest): Promise<MessageDraftCreatedResponse> {
      return client.apiFetch<MessageDraftCreatedResponse>(`/api/v1/message-drafts`, {
        method: "POST",
        json: body,
      });
    },

    /**
     * POST /api/v1/message-drafts/{draftId}/attachments/{slotNo}/upload-url
     */
    async initAttachmentUpload(draftId: string, slotNo: number): Promise<DraftAttachmentUploadResponse> {
      return client.apiFetch<DraftAttachmentUploadResponse>(
        `/api/v1/message-drafts/${encodeURIComponent(draftId)}/attachments/${slotNo}/upload-url`,
        { method: "POST" }
      );
    },

    /**
     * PUT bytes to presigned URL.
     */
    async uploadToPresignedUrl(uploadUrl: string, file: File): Promise<void> {
      const res = await client.rawFetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
        },
        body: file,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`Presigned upload failed: ${res.status} ${text}`.trim());
      }
    },

    /**
     * POST /api/v1/message-drafts/{draftId}/send
     */
    async sendDraft(draftId: string): Promise<DraftSentResponse> {
      return client.apiFetch<DraftSentResponse>(`/api/v1/message-drafts/${encodeURIComponent(draftId)}/send`, {
        method: "POST",
      });
    },
  };
}
