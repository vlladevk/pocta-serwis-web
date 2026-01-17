// src/api/backendApi.ts

import { createApiClient, type TokenProvider } from "./http";
import { createMailboxApi } from "./mailbox";
import { createMessagesApi } from "./messages";
import { createDraftsApi } from "./drafts";
import { createAttachmentsApi } from "./attachments";

export function createBackendApi(opts: { getToken: TokenProvider; baseUrl?: string }) {
  const client = createApiClient({ baseUrl: opts.baseUrl, getToken: opts.getToken });

  return {
    client,
    mailbox: createMailboxApi(client),
    messages: createMessagesApi(client),
    drafts: createDraftsApi(client),
    attachments: createAttachmentsApi(client),
  };
}
