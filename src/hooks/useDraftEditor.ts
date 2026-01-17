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
  attachments: Record<number, { attachmentId: string; expiresAt: string }>; // slotNo -> meta
}

export function useDraftEditor(initial?: Partial<Pick<DraftEditorState, "recipients" | "title" | "content">>) {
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

  const ensureDraft = useCallback(async () => {
    if (state.draftId) return state.draftId;

    const payload: MessageDraftCreateRequest = {
      recipientEmails: recipientsRef.current,
      title: titleRef.current || undefined,
      content: contentRef.current || undefined,
    };

    const res = await api.drafts.createDraft(payload);
    setState((s) => ({ ...s, draftId: res.draftId }));
    return res.draftId;
  }, [api.drafts, state.draftId]);


  /**
   * Uploads file to a specific slot:
   * 1) ensure draft exists
   * 2) get presigned upload URL
   * 3) PUT file bytes to URL
   * 4) store attachment meta in state
   */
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

  /**
   * Sends draft.
   */
  const send = useCallback(async () => {
    const draftId = await ensureDraft();
    return api.drafts.sendDraft(draftId);
  }, [api.drafts, ensureDraft]);

  /**
   * Expose a DTO ready to send via createMessage (if you decide not to use drafts).
   */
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
    send,
    messageCreateDto,
  };
}
