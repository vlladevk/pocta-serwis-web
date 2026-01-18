// src/hooks/useDraftEditor.ts
// Comments in English.

"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { MessageDraftCreateRequest, DraftAttachmentUploadResponse } from "@/types/mail";
import { useBackendApi } from "@/hooks/useBackendApi";
import { uploadFileToPresignedUrl } from "@/api/presignedUpload";

export interface DraftEditorState {
  recipients: string[];
  title: string;
  content: string;
  draftId: string | null;
  attachments: Record<number, { attachmentId: string; expiresAt: string }>;
}

type SendWithAttachmentsResult = {
  draftId: string;
  messageId: number;
};

export function useDraftEditor(
  initial?: Partial<Pick<DraftEditorState, "recipients" | "title" | "content">>
) {
  const api = useBackendApi();

  const recipientsRef = useRef<string[]>(initial?.recipients ?? []);
  const titleRef = useRef<string>(initial?.title ?? "");
  const contentRef = useRef<string>(initial?.content ?? "");

  const [state, setState] = useState<DraftEditorState>({
    recipients: recipientsRef.current,
    title: titleRef.current,
    content: contentRef.current,
    draftId: null,
    attachments: {},
  });

  // Draft ID is stored in ref to avoid stale state / StrictMode issues.
  const draftIdRef = useRef<string | null>(null);

  // Single-flight lock for draft creation.
  const createDraftInFlightRef = useRef<Promise<string> | null>(null);

  // Single-flight lock for send pipeline (prevents double click / parallel send).
  const sendInFlightRef = useRef<Promise<SendWithAttachmentsResult> | null>(null);

  const setRecipients = useCallback((recipients: string[]) => {
    recipientsRef.current = recipients;
    setState((s) => ({ ...s, recipients }));
  }, []);

  const setTitle = useCallback((title: string) => {
    titleRef.current = title;
    setState((s) => ({ ...s, title }));
  }, []);

  const setContent = useCallback((content: string) => {
    contentRef.current = content;
    setState((s) => ({ ...s, content }));
  }, []);

  const ensureDraft = useCallback(async (): Promise<string> => {
    if (draftIdRef.current) return draftIdRef.current;
    if (state.draftId) {
      draftIdRef.current = state.draftId;
      return state.draftId;
    }

    if (createDraftInFlightRef.current) {
      return createDraftInFlightRef.current;
    }

    const payload: MessageDraftCreateRequest = {
      recipientEmails: recipientsRef.current,
      title: titleRef.current || undefined,
      content: contentRef.current || undefined,
    };

    createDraftInFlightRef.current = (async () => {
      const res = await api.drafts.createDraft(payload);

      draftIdRef.current = res.draftId;
      setState((s) => ({ ...s, draftId: res.draftId }));

      return res.draftId;
    })();

    try {
      return await createDraftInFlightRef.current;
    } finally {
      createDraftInFlightRef.current = null;
    }
  }, [api.drafts, state.draftId]);

  const uploadAttachment = useCallback(
    async (slotNo: number, file: File): Promise<DraftAttachmentUploadResponse> => {
      const draftId = await ensureDraft();
      const upload = await api.drafts.initAttachmentUpload(draftId, slotNo);

      await uploadFileToPresignedUrl(upload.uploadUrl, file);

      setState((s) => ({
        ...s,
        attachments: {
          ...s.attachments,
          [slotNo]: { attachmentId: upload.attachmentId, expiresAt: upload.expiresAt },
        },
      }));

      return upload;
    },
    [api.drafts, ensureDraft]
  );

  const sendDraft = useCallback(async (): Promise<{ messageId: number; draftId: string }> => {
    const draftId = await ensureDraft();
    const res = await api.drafts.sendDraft(draftId);
    return { messageId: res.messageId, draftId };
  }, [api.drafts, ensureDraft]);

  /**
   * Atomically: ensure draft -> upload all -> send the same draft.
   * This prevents "upload to draft A, send draft B" races.
   */
  const sendWithAttachments = useCallback(
    async (filesBySlot: Record<number, File>): Promise<SendWithAttachmentsResult> => {
      if (sendInFlightRef.current) return sendInFlightRef.current;

      sendInFlightRef.current = (async () => {
        // 1) Ensure the draft exists exactly once
        const draftId = await ensureDraft();

        // 2) Upload in deterministic order
        const slots = Object.keys(filesBySlot)
          .map((x) => Number(x))
          .filter((n) => Number.isFinite(n))
          .sort((a, b) => a - b);

        for (const slotNo of slots) {
          const file = filesBySlot[slotNo];
          if (!file) continue;
          // eslint-disable-next-line no-await-in-loop
          await uploadAttachment(slotNo, file);
        }

        // 3) Send the same draftId
        const sent = await api.drafts.sendDraft(draftId);
        return { draftId, messageId: sent.messageId };
      })();

      try {
        return await sendInFlightRef.current;
      } finally {
        sendInFlightRef.current = null;
      }
    },
    [api.drafts, ensureDraft, uploadAttachment]
  );

  const messageCreateDto = useMemo(
    () => ({
      recipientEmails: state.recipients,
      title: state.title,
      content: state.content,
    }),
    [state.content, state.recipients, state.title]
  );

  return {
    state,
    setRecipients,
    setTitle,
    setContent,
    ensureDraft,
    uploadAttachment,
    sendDraft,
    sendWithAttachments,
    messageCreateDto,
  };
}
