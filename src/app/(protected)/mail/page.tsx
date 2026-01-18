"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MailShell } from "@/components/mail/MailShell";
import { TopBar } from "@/components/mail/TopBar";
import { Sidebar } from "@/components/mail/Sidebar";
import { MailList, type MailListItemModel } from "@/components/mail/MailList";
import { ReadingPanel } from "@/components/mail/ReadingPanel";
import { Button } from "@/components/ui/Button";

import { useAuth } from "@/context/AuthContext";
import { useBackendApi } from "@/hooks/useBackendApi";
import type { MailboxType, MessageResponse } from "@/types/mail";
import { downloadPresignedFile } from "@/api/downloadAttachment";
import { useDraftEditor } from "@/hooks/useDraftEditor";

function toListModel(m: MessageResponse): MailListItemModel {
  return {
    messageId: m.messageId,
    title: m.title,
    senderEmail: m.senderEmail,
    sentAt: m.sentAt,
    unread: m.recipientStatus === "UNREAD",
    hasAttachments: m.slotCount > 0,
    tags: [],
    preview: (m.content ?? "").slice(0, 120),
  };
}

type ComposerState =
  | { open: false }
  | {
      open: true;
      mode: "NEW" | "REPLY";
      to?: string;
      title?: string;
      replySource?: MessageResponse;
    };

export default function MailPage() {
  const api = useBackendApi();
  const { logout } = useAuth();

  const [mailbox, setMailbox] = useState<MailboxType>("INBOX");
  const [direction] = useState<"DESC" | "ASC">("DESC");
  const [page, setPage] = useState(0);
  const size = 20;

  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [items, setItems] = useState<MessageResponse[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const [composer, setComposer] = useState<ComposerState>({ open: false });
  const [searchQuery, setSearchQuery] = useState("");

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (m) =>
        (m.title ?? "").toLowerCase().includes(q) ||
        (m.content ?? "").toLowerCase().includes(q) ||
        (m.senderEmail ?? "").toLowerCase().includes(q)
    );
  }, [items, searchQuery]);
  const selected = useMemo(
    () => filteredItems.find((x) => x.messageId === selectedId) ?? null,
    [filteredItems, selectedId]
  );

  const loadingRef = useRef({ page: false, unread: false });

  const loadUnreadCount = useCallback(async () => {
    if (loadingRef.current.unread) return;
    loadingRef.current.unread = true;
    try {
      const res = await api.mailbox.getUnreadCount();
      setUnreadCount(res.unreadCount ?? 0);
    } finally {
      loadingRef.current.unread = false;
    }
  }, [api.mailbox]);

  const loadPage = useCallback(async () => {
    if (loadingRef.current.page) return;
    loadingRef.current.page = true;
    try {
      const res = await api.mailbox.getMessages({ mailbox, page, size, direction });
      setItems(res.items);

      setSelectedId((prevSelectedId) => {
        if (!res.items.length) return null;
        if (prevSelectedId === null) return res.items[0].messageId;
        if (!res.items.some((x) => x.messageId === prevSelectedId)) return res.items[0].messageId;
        return prevSelectedId;
      });
    } finally {
      loadingRef.current.page = false;
    }
  }, [api.mailbox, mailbox, page, size, direction]);
  useEffect(() => {
    setSelectedId((prev) => {
      if (!filteredItems.length) return null;
      if (prev === null) return filteredItems[0].messageId;
      if (!filteredItems.some((x) => x.messageId === prev)) return filteredItems[0].messageId;
      return prev;
    });
  }, [filteredItems]);

  useEffect(() => {
    void loadUnreadCount();
    void loadPage();
  }, [loadUnreadCount, loadPage]);

  useEffect(() => {
    const id = window.setInterval(() => {
      void loadPage();
      void loadUnreadCount();
    }, 5000);

    return () => window.clearInterval(id);
  }, [loadPage, loadUnreadCount]);

  useEffect(() => {
    if (!selected || mailbox !== "INBOX") return;
    if (selected.recipientStatus !== "UNREAD") return;

    api.mailbox
      .markAsRead({ messageId: selected.messageId })
      .then(() => {
        setItems((prev) =>
          prev.map((m) =>
            m.messageId === selected.messageId ? { ...m, recipientStatus: "READ" } : m
          )
        );
        void loadUnreadCount();
      })
      .catch(() => {});
  }, [api.mailbox, loadUnreadCount, mailbox, selected]);

  const replyToSelected = useCallback(() => {
    if (!selected) return;

    setComposer({
      open: true,
      mode: "REPLY",
      to: selected.senderEmail,
      title: "Re: " + (selected.title ?? ""),
      replySource: selected,
    });
  }, [selected]);

  const composerOpen = composer.open ? composer : null;

  return (
    <MailShell
      topbar={
        <TopBar
          activeMailboxId={mailbox}
          onMailboxChange={(id) => {
            const mb = id as MailboxType;
            setMailbox(mb);
            setPage(0);
          }}
          page={page}
          onPrevPage={() => setPage((p) => Math.max(0, p - 1))}
          onNextPage={() => setPage((p) => p + 1)}
          right={
            <Button onClick={() => logout()} type="button">
              Logout
            </Button>
          }
          onSearch={(q) => setSearchQuery(q)}
        />
      }
      sidebar={
        <Sidebar
          activeId={mailbox}
          onSelect={(id) => {
            const mb = id as MailboxType;
            setMailbox(mb);
            setPage(0);
          }}
          items={[
            { id: "INBOX", label: "Inbox", badge: unreadCount },
            { id: "SENT", label: "Sent" },
          ]}
        />
      }
      list={
        <MailList
          selectedId={selectedId}
          onSelect={(id) => setSelectedId(id)}
          items={filteredItems.map(toListModel)}
        />
      }
      reading={
        composerOpen ? (
          <InlineComposer
            initialTo={composerOpen.to}
            initialTitle={composerOpen.title}
            replySource={composerOpen.replySource}
            onClose={() => setComposer({ open: false })}
            onSent={() => {
              setComposer({ open: false });
              void loadPage();
              void loadUnreadCount();
              setMailbox("INBOX");
            }}
          />
        ) : (
          <ReadingPanel
            messageId={selected?.messageId}
            slotCount={selected?.slotCount ?? 0}
            onDownloadAttachment={async (slotNo) => {
              if (!selected) return;
              const res = await api.attachments.getDownloadUrl(selected.messageId, slotNo);
              const baseName = `message-${selected.messageId}-attachment-${slotNo + 1}`;
              await downloadPresignedFile(res.downloadUrl, baseName);
            }}
            title={selected?.title}
            from={selected?.senderEmail}
            to={selected?.recipients}
            sentAt={selected?.sentAt}
            tags={[]}
            actions={
              <>
                <Button type="button" onClick={() => setComposer({ open: true, mode: "NEW" })}>
                  New
                </Button>
                {selected && mailbox === "INBOX" && (
                  <Button
                    className="replyBtn"
                    variant="primary"
                    type="button"
                    onClick={replyToSelected}
                  >
                    Reply
                  </Button>
                )}
              </>
            }
            content={selected?.content}
          />
        )
      }
    />
  );
}

function buildEmlFromMessage(
  m: Pick<
    MessageResponse,
    "senderEmail" | "recipients" | "title" | "content" | "sentAt" | "messageId"
  >
) {
  const lines: string[] = [];
  lines.push(`From: ${m.senderEmail}`);
  lines.push(`To: ${(m.recipients || []).join(", ")}`);
  lines.push(`Subject: ${m.title || ""}`);
  lines.push(`Date: ${new Date(m.sentAt).toUTCString()}`);
  lines.push("MIME-Version: 1.0");
  lines.push('Content-Type: text/plain; charset="utf-8"');
  lines.push("Content-Transfer-Encoding: 8bit");
  lines.push("");
  lines.push(m.content || "");
  lines.push("");
  return lines.join("\r\n");
}

type LocalAttachment = {
  slotNo: number;
  name: string;
  size: number;
  kind: "FILE" | "PREVIOUS_MESSAGE";
  status: "PENDING" | "UPLOADING" | "UPLOADED" | "FAILED";
  locked?: boolean;
  error?: string;
};

function InlineComposer(props: {
  initialTo?: string;
  initialTitle?: string;
  replySource?: MessageResponse;
  onClose: () => void;
  onSent: () => void;
}) {
  const draft = useDraftEditor({
    recipients: props.initialTo ? [props.initialTo] : [],
    title: props.initialTitle ?? "",
    content: "",
  });

  const [attachments, setAttachments] = useState<LocalAttachment[]>([]);
  const attachmentsRef = useRef<LocalAttachment[]>([]);
  const filesBySlotRef = useRef<Record<number, File>>({});
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    attachmentsRef.current = attachments;
  }, [attachments]);

  const nextSlotNo = useMemo(() => {
    if (!attachments.length) return 0;
    return Math.max(...attachments.map((a) => a.slotNo)) + 1;
  }, [attachments]);

  useEffect(() => {
    filesBySlotRef.current = {};
    setAttachments([]);

    if (!props.replySource) return;

    const m = props.replySource;
    const filename = `previous-message-${m.messageId}.eml`;
    const eml = buildEmlFromMessage(m);
    const file = new File([eml], filename, { type: "message/rfc822" });

    const slotNo = 0;
    filesBySlotRef.current[slotNo] = file;

    setAttachments([
      {
        slotNo,
        name: `↩ Previous message (${m.title || "(no subject)"})`,
        size: file.size,
        kind: "PREVIOUS_MESSAGE",
        status: "PENDING",
        locked: true,
      },
    ]);
  }, [props.replySource]);

  const uploadWithUi = useCallback(
    async (slotNo: number, file: File) => {
      setAttachments((prev) =>
        prev.map((a) => (a.slotNo === slotNo ? { ...a, status: "UPLOADING", error: undefined } : a))
      );
      try {
        await draft.uploadAttachment(slotNo, file);
        setAttachments((prev) =>
          prev.map((a) => (a.slotNo === slotNo ? { ...a, status: "UPLOADED" } : a))
        );
        delete filesBySlotRef.current[slotNo];
        return true;
      } catch (e: any) {
        setAttachments((prev) =>
          prev.map((a) =>
            a.slotNo === slotNo
              ? {
                  ...a,
                  status: "FAILED",
                  error: typeof e?.message === "string" ? e.message : "Upload failed",
                }
              : a
          )
        );
        return false;
      }
    },
    [draft]
  );

  async function onSelectFiles(files: FileList | null, inputEl?: HTMLInputElement) {
    try {
      if (!files?.length) return;

      const list = Array.from(files);
      const MAX_ATTACHMENTS = 10;
      const remaining = Math.max(0, MAX_ATTACHMENTS - attachmentsRef.current.length);
      const safeList = list.slice(0, remaining);
      if (!safeList.length) return;

      const startSlot = nextSlotNo;

      const locals: LocalAttachment[] = safeList.map((f, idx) => ({
        slotNo: startSlot + idx,
        name: f.name,
        size: f.size,
        kind: "FILE",
        status: "PENDING",
      }));

      for (let i = 0; i < safeList.length; i++) {
        filesBySlotRef.current[startSlot + i] = safeList[i];
      }

      setAttachments((prev) => [...prev, ...locals]);
    } finally {
      if (inputEl) inputEl.value = "";
    }
  }

  async function onSend() {
    if (isSending) return;
    setIsSending(true);

    try {
      // Build a stable map: slotNo -> File
      const filesToSend: Record<number, File> = {};

      // Include only PENDING items, in your current logic
      const pending = attachmentsRef.current
        .slice()
        .sort((a, b) => a.slotNo - b.slotNo)
        .filter((a) => a.status === "PENDING");

      for (const a of pending) {
        const f = filesBySlotRef.current[a.slotNo];
        if (f) filesToSend[a.slotNo] = f;
      }

      // Update UI statuses to UPLOADING before starting
      if (pending.length) {
        setAttachments((prev) =>
          prev.map((x) =>
            x.status === "PENDING" ? { ...x, status: "UPLOADING", error: undefined } : x
          )
        );
      }

      // Single atomic pipeline
      await draft.sendWithAttachments(filesToSend);

      // Mark all as UPLOADED (optional)
      if (pending.length) {
        setAttachments((prev) =>
          prev.map((x) => (x.status === "UPLOADING" ? { ...x, status: "UPLOADED" } : x))
        );
      }

      props.onSent();
    } catch (e: any) {
      // Mark uploading as FAILED
      setAttachments((prev) =>
        prev.map((x) =>
          x.status === "UPLOADING"
            ? {
                ...x,
                status: "FAILED",
                error: typeof e?.message === "string" ? e.message : "Send failed",
              }
            : x
        )
      );
    } finally {
      setIsSending(false);
    }
  }

  const hasFailedUploads = attachments.some((a) => a.status === "FAILED");
  const hasUploading = attachments.some((a) => a.status === "UPLOADING");

  return (
    <div style={{ padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 12 }}>
        <div style={{ fontWeight: 800 }}>{props.replySource ? "Reply" : "New message"}</div>
        <div style={{ display: "flex", gap: 10 }}>
          <Button type="button" onClick={props.onClose} disabled={isSending}>
            Close
          </Button>
          <Button
            variant="primary"
            type="button"
            onClick={onSend}
            disabled={isSending || hasUploading || hasFailedUploads}
          >
            Send
          </Button>
        </div>
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        <label>
          To (comma separated)
          <input
            value={draft.state.recipients.join(", ")}
            disabled={isSending}
            onChange={(e) =>
              draft.setRecipients(
                e.target.value
                  .split(",")
                  .map((x) => x.trim())
                  .filter(Boolean)
              )
            }
            style={{ width: "100%", height: 38, marginTop: 6 }}
          />
        </label>

        <label>
          Title
          <input
            value={draft.state.title}
            disabled={isSending}
            onChange={(e) => draft.setTitle(e.target.value)}
            style={{ width: "100%", height: 38, marginTop: 6 }}
          />
        </label>

        <label>
          Attachments
          <input
            type="file"
            multiple
            disabled={isSending}
            onChange={(e) => void onSelectFiles(e.target.files, e.target)}
            style={{ width: "100%", marginTop: 6 }}
          />
        </label>

        {!!attachments.length && (
          <div
            style={{
              border: "1px solid var(--border)",
              borderRadius: 12,
              padding: 12,
              background: "var(--surface)",
              display: "grid",
              gap: 8,
            }}
          >
            {attachments
              .slice()
              .sort((a, b) => a.slotNo - b.slotNo)
              .map((a) => (
                <div
                  key={a.slotNo}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                    <span>{a.kind === "PREVIOUS_MESSAGE" ? "↩" : "📎"}</span>
                    <span
                      style={{
                        fontWeight: 700,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {a.name}
                    </span>
                    <span style={{ color: "var(--text-2)", fontSize: 13 }}>
                      {Math.ceil(a.size / 1024)} KB
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ color: "var(--text-2)", fontSize: 13 }}>{a.status}</span>
                    {a.status === "FAILED" && a.error && (
                      <span style={{ color: "#b91c1c", fontSize: 13 }}>{a.error}</span>
                    )}
                  </div>
                </div>
              ))}
            <div style={{ color: "var(--text-2)", fontSize: 13, marginTop: 4 }}>
              Pending attachments will be uploaded on Send.
            </div>
          </div>
        )}

        <label>
          Content
          <textarea
            value={draft.state.content}
            disabled={isSending}
            onChange={(e) => draft.setContent(e.target.value)}
            rows={14}
            style={{ width: "100%", marginTop: 6 }}
          />
        </label>
      </div>
    </div>
  );
}
