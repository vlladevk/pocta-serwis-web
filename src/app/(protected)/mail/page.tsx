"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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

export default function MailPage() {
  const api = useBackendApi();
  const router = useRouter();
  const { logout, user } = useAuth();

  const [mailbox, setMailbox] = useState<MailboxType>("INBOX");
  const [direction, setDirection] = useState<"DESC" | "ASC">("DESC");
  const [page, setPage] = useState(0);
  const size = 20;

  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [items, setItems] = useState<MessageResponse[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const selected = useMemo(
    () => items.find((x) => x.messageId === selectedId) ?? null,
    [items, selectedId]
  );

  function replyToSelected() {
    if (!selected) return;

    // Store full message locally so Compose can attach it as a file without adding a new backend endpoint.
    try {
      sessionStorage.setItem("pocta.reply.source", JSON.stringify(selected));
    } catch {
      // ignore
    }

    const to = encodeURIComponent(selected.senderEmail);
    const title = encodeURIComponent("Re: " + (selected.title ?? ""));
    const replyTo = encodeURIComponent(String(selected.messageId));
    router.push(`/mail/compose?to=${to}&title=${title}&replyTo=${replyTo}`);
  }

  async function loadUnreadCount() {
    const res = await api.mailbox.getUnreadCount();
    setUnreadCount(res.unreadCount ?? 0);
  }

  async function loadPage() {
    const res = await api.mailbox.getMessages({ mailbox, page, size, direction });
    setItems(res.items);
    // auto-select first item
    if (
      res.items.length &&
      (selectedId === null || !res.items.some((x) => x.messageId === selectedId))
    ) {
      setSelectedId(res.items[0].messageId);
    }
  }

  useEffect(() => {
    loadUnreadCount();
  }, [mailbox]); // refresh when switching

  useEffect(() => {
    loadPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mailbox, page, direction]);

  // Mark as read when opened (INBOX only)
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
        loadUnreadCount();
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.messageId, mailbox]);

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
          right={
            <>
              <Button onClick={() => logout()} type="button">
                Logout
              </Button>
            </>
          }
          onSearch={(q) => {
            // Client-side filter example (optional)
            if (!q) return loadPage();
            const qq = q.toLowerCase();
            setItems((prev) =>
              prev.filter(
                (m) =>
                  (m.title ?? "").toLowerCase().includes(qq) ||
                  (m.content ?? "").toLowerCase().includes(qq)
              )
            );
          }}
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
          items={items.map(toListModel)}
        />
      }
      reading={
        <ReadingPanel
          messageId={selected?.messageId}
          slotCount={selected?.slotCount ?? 0}
          onDownloadAttachment={async (slotNo) => {
            if (!selected) return;
            const res = await api.attachments.getDownloadUrl(selected.messageId, slotNo);

            // Use a predictable name; extension will be inferred from Content-Type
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
              <a href="/mail/compose" style={{ textDecoration: "none" }}>
                <Button>New</Button>
              </a>
              {selected && mailbox === "INBOX" && (
                <Button variant="primary" type="button" onClick={replyToSelected}>
                  Reply
                </Button>
              )}
            </>
          }
          content={selected?.content}
        />
      }
    />
  );
}
