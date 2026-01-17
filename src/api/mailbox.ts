// src/api/mailbox.ts
// Comments in English.

import type {
  MailboxType,
  MessagesPageResponse,
  MessagesPollRequest,
  MessagesPollResponse,
  MarkMessageReadRequest,
  MessageMarkedReadResponse,
  PageRequestDto,
  SortDirection,
} from "@/types/mail";

export function createMailboxApi(client: { apiFetch: <T>(p: string, i?: any) => Promise<T> }) {
  return {
    /**
     * GET /api/v1/mailbox/messages?mailbox=INBOX|SENT&page&size&direction
     */
    async getMessages(args: { mailbox: MailboxType; page?: number; size?: number; direction?: SortDirection }) {
      const params = new URLSearchParams();
      params.set("mailbox", args.mailbox);
      if (args.page !== undefined) params.set("page", String(args.page));
      if (args.size !== undefined) params.set("size", String(args.size));
      if (args.direction) params.set("direction", args.direction);

      return client.apiFetch<MessagesPageResponse>(`/api/v1/mailbox/messages?${params.toString()}`, {
        method: "GET",
      });
    },

    /**
     * GET /api/v1/mailbox/messages/unread/count
     * NOTE: schema not provided above; keep as number for now.
     * Adjust if your backend returns { unreadCount: number }.
     */
    async getUnreadCount(): Promise<{ unreadCount: number }> {
      return client.apiFetch<{ unreadCount: number }>(`/api/v1/mailbox/messages/unread/count`, {
        method: "GET",
      });
    },

    /**
     * POST /api/v1/mailbox/messages/poll
     */
    async pollMessages(body: MessagesPollRequest): Promise<MessagesPollResponse> {
      return client.apiFetch<MessagesPollResponse>(`/api/v1/mailbox/messages/poll`, {
        method: "POST",
        json: body,
      });
    },

    /**
     * PATCH /api/v1/mailbox/messages/read
     */
    async markAsRead(body: MarkMessageReadRequest): Promise<MessageMarkedReadResponse> {
      return client.apiFetch<MessageMarkedReadResponse>(`/api/v1/mailbox/messages/read`, {
        method: "PATCH",
        json: body,
      });
    },
  };
}
