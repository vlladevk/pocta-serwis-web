// src/api/messages.ts
// Comments in English.

import type { MessageCreateRequest, MessageCreatedResponse } from "@/types/mail";

export function createMessagesApi(client: { apiFetch: <T>(p: string, i?: any) => Promise<T> }) {
  return {
    /**
     * POST /api/v1/messages
     */
    async createMessage(body: MessageCreateRequest): Promise<MessageCreatedResponse> {
      return client.apiFetch<MessageCreatedResponse>(`/api/v1/messages`, {
        method: "POST",
        json: body,
      });
    },
  };
}
