"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useDraftEditor } from "@/hooks/useDraftEditor";
import { Button } from "@/components/ui/Button";
import type { MessageResponse } from "@/types/mail";

type LocalAttachment = {
  slotNo: number;
  name: string;
  size: number;
  kind: "FILE" | "PREVIOUS_MESSAGE";
  status: "PENDING" | "UPLOADING" | "UPLOADED" | "FAILED";
  locked?: boolean;
  error?: string;
};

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

export default function ComposePage() {
  const router = useRouter();
  const params = useSearchParams();
  const draft = useDraftEditor();

  const [attachments, setAttachments] = useState<LocalAttachment[]>([]);
  const [lockEditing, setLockEditing] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // Store actual File objects for PENDING/UPLOADING attachments (slotNo -> File)
  const filesBySlotRef = useRef<Record<number, File>>({});

  const nextSlotNo = useMemo(() => {
    if (!attachments.length) return 0;
    return Math.max(...attachments.map((a) => a.slotNo)) + 1;
  }, [attachments]);

  async function uploadWithUi(slotNo: number, file: File) {
    setAttachments((prev) =>
      prev.map((a) => (a.slotNo === slotNo ? { ...a, status: "UPLOADING", error: undefined } : a))
    );
    try {
      await draft.uploadAttachment(slotNo, file);
      setAttachments((prev) =>
        prev.map((a) => (a.slotNo === slotNo ? { ...a, status: "UPLOADED" } : a))
      );
      // Once uploaded, we no longer need to keep the File in memory
      delete filesBySlotRef.current[slotNo];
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
    }
  }

  async function ensureDraftAndUploadPending() {
    // Create draft only when we actually need to upload or send
    await draft.ensureDraft();

    // Upload everything still PENDING (e.g., reply previous message attachment)
    const pending = attachments
      .slice()
      .sort((a, b) => a.slotNo - b.slotNo)
      .filter((a) => a.status === "PENDING");

    for (const a of pending) {
      const f = filesBySlotRef.current[a.slotNo];
      if (!f) continue;
      // Upload sequentially to keep UI predictable
      // (can be parallelized if you want)
      // eslint-disable-next-line no-await-in-loop
      await uploadWithUi(a.slotNo, f);
    }
  }

  useEffect(() => {
    const run = async () => {
      const to = params.get("to");
      const title = params.get("title");
      const replyTo = params.get("replyTo");

      if (to) draft.setRecipients([to]);
      if (title) draft.setTitle(title);

      if (!replyTo) return;

      // IMPORTANT: do NOT create draft and do NOT upload automatically on Reply.
      // Only prepare the attachment locally as PENDING.
      try {
        const raw = sessionStorage.getItem("pocta.reply.source");
        if (!raw) return;
        const m = JSON.parse(raw) as MessageResponse;
        if (String(m.messageId) !== String(replyTo)) return;

        const filename = `previous-message-${m.messageId}.eml`;
        const eml = buildEmlFromMessage(m);
        const file = new File([eml], filename, { type: "message/rfc822" });

        const slotNo = 0;

        // Store file for later upload on Send
        filesBySlotRef.current[slotNo] = file;

        setAttachments((prev) => {
          if (prev.some((a) => a.slotNo === slotNo)) return prev;
          return [
            {
              slotNo,
              name: `↩ Previous message (${m.title || "(no subject)"})`,
              size: file.size,
              kind: "PREVIOUS_MESSAGE",
              status: "PENDING",
              locked: true,
            },
            ...prev,
          ];
        });
      } catch {
        // ignore
      }
    };

    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSelectFiles(files: FileList | null, inputEl?: HTMLInputElement) {
    try {
      if (!files?.length) return;

      // If draft is not created yet, confirm irreversible step
      if (!draft.state.draftId) {
        const ok = window.confirm(
          "Adding files will create a draft and fix the current data (To/Title/Content).\n" +
            "Once you continue, this data cannot be changed.\n\n" +
            "Click OK to continue or Cancel to cancel and come back to this later."
        );
        if (!ok) return;

        // Lock editing as requested
        setLockEditing(true);

        // Create draft before uploading any attachments
        await draft.ensureDraft();
      }

      const list = Array.from(files);
      const MAX_ATTACHMENTS = 10;
      const remaining = Math.max(0, MAX_ATTACHMENTS - attachments.length);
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

      // Store files
      for (let i = 0; i < safeList.length; i++) {
        filesBySlotRef.current[startSlot + i] = safeList[i];
      }

      setAttachments((prev) => [...prev, ...locals]);

      // Upload immediately (after confirm + draft creation)
      await Promise.all(safeList.map((f, idx) => uploadWithUi(startSlot + idx, f)));
    } finally {
      // Reset input so user can pick the same file again after cancel/fail
      if (inputEl) inputEl.value = "";
    }
  }

  async function onSend() {
    if (isSending) return;
    setIsSending(true);
    try {
      // If there are PENDING attachments (e.g., reply .eml), upload them now
      await ensureDraftAndUploadPending();

      // Send draft (draft will be created here too if it still doesn't exist)
      await draft.send();
      router.replace("/mail");
    } finally {
      setIsSending(false);
    }
  }

  const hasFailedUploads = attachments.some((a) => a.status === "FAILED");
  const hasUploading = attachments.some((a) => a.status === "UPLOADING");
  const hasPending = attachments.some((a) => a.status === "PENDING");

  return (
    <main style={{ padding: 18 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 12 }}>
        <Button onClick={() => router.back()} type="button" disabled={isSending}>
          Back
        </Button>
        <Button
          variant="primary"
          onClick={onSend}
          type="button"
          disabled={isSending || hasUploading || hasFailedUploads}
        >
          Send
        </Button>
      </div>

      <div style={{ display: "grid", gap: 10, maxWidth: 900 }}>
        <label>
          To (comma separated)
          <input
            value={draft.state.recipients.join(", ")}
            disabled={lockEditing || isSending}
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
            disabled={lockEditing || isSending}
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
                      <span
                        style={{
                          color: "#b91c1c",
                          fontSize: 13,
                          maxWidth: 320,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {a.error}
                      </span>
                    )}
                  </div>
                </div>
              ))}

            {(hasUploading || hasFailedUploads || hasPending) && (
              <div style={{ color: "var(--text-2)", fontSize: 13, marginTop: 4 }}>
                {hasUploading
                  ? "Uploading attachments…"
                  : hasFailedUploads
                    ? "Fix failed uploads before sending."
                    : "Pending attachments will be uploaded on Send."}
              </div>
            )}
          </div>
        )}

        <label>
          Content
          <textarea
            value={draft.state.content}
            disabled={lockEditing || isSending}
            onChange={(e) => draft.setContent(e.target.value)}
            rows={14}
            style={{ width: "100%", marginTop: 6 }}
          />
        </label>
      </div>
    </main>
  );
}
