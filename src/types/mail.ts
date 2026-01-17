// src/types/mail.ts
// Comments in English.

export type MailboxType = "INBOX" | "SENT";
export type SortDirection = "ASC" | "DESC";
export type RecipientStatus = "READ" | "UNREAD";

// --- Create message ---
export interface MessageCreateRequest {
  recipientEmails: string[]; // >= 1 items
  title: string; // >= 1 chars
  content: string; // >= 1 chars
}

export interface MessageCreatedResponse {
  messageId: number; // int64
}

// --- Drafts ---
export interface MessageDraftCreateRequest {
  recipientEmails: string[];
  title?: string;
  content?: string;
}

export interface MessageDraftCreatedResponse {
  draftId: string; // uuid
}

export interface DraftSentResponse {
  messageId: number; // int64
}

export interface DraftAttachmentUploadResponse {
  slotNo: number; // int32
  attachmentId: string; // uuid
  uploadUrl: string;
  expiresAt: string; // date-time
}

// --- Polling ---
export interface MessagesPollRequest {
  mailbox: MailboxType | string; // schema says string, but keep MailboxType compatible
  anchorId?: number; // int64 >=0
  limit?: number; // int32 [1..200]
}

export interface MessagesPollResponse {
  items: MessageResponse[];
  nextAnchorId: number; // int64
}

// --- List item ---
export interface MessageResponse {
  messageId: number; // int64
  senderEmail: string;
  title: string;
  content: string;
  sentAt: string; // date-time
  recipientStatus?: RecipientStatus | string;
  slotCount: number; // int32
  recipients: string[]; // NOTE: schema says array<string>
}

// --- Mark read ---
export interface MarkMessageReadRequest {
  messageId: number; // int64
}

export interface MessageMarkedReadResponse {
  messageId: number; // int64
}

// --- Attachment download ---
export interface AttachmentDownloadUrlResponse {
  downloadUrl: string;
  expiresAt: string; // date-time
}

// --- Paging ---
export interface PageRequestDto {
  page?: number; // int32 >=0
  size?: number; // int32 [1..200]
  direction?: SortDirection | string;
}

export interface PageMetaResponse {
  page: number; // int32
  size: number; // int32
  totalElements: number; // int64
  totalPages: number; // int32
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface MessagesPageResponse {
  items: MessageResponse[];
  page: PageMetaResponse;
}


export interface ApiErrorResponse {
  statusCode: number;
  message: string;
  timeStamp: string; // backend uses "timeStamp"
}