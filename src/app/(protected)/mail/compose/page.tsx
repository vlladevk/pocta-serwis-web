"use client";

import { useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useDraftEditor } from "@/hooks/useDraftEditor";
import { useBackendApi } from "@/hooks/useBackendApi";
import { Button } from "@/components/ui/Button";

export default function ComposePage() {
  const router = useRouter();
  const params = useSearchParams();

  const api = useBackendApi();
  const draft = useDraftEditor();

  // Prefill from query (reply)
  useEffect(() => {
    const to = params.get("to");
    const title = params.get("title");
    if (to) draft.setRecipients([to]);
    if (title) draft.setTitle(title);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSend() {
    // Option A: send via draft (recommended)
    const res = await draft.send();
    router.replace(`/mail`); // return to mailbox

    // Option B: direct send without draft
    // await api.messages.createMessage(draft.messageCreateDto);
  }

  return (
    <main style={{ padding: 18 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 12 }}>
        <Button onClick={() => router.back()} type="button">
          Back
        </Button>
        <Button variant="primary" onClick={onSend} type="button">
          Send
        </Button>
      </div>

      <div style={{ display: "grid", gap: 10, maxWidth: 900 }}>
        <label>
          To (comma separated)
          <input
            value={draft.state.recipients.join(", ")}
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
            onChange={(e) => draft.setTitle(e.target.value)}
            style={{ width: "100%", height: 38, marginTop: 6 }}
          />
        </label>

        <label>
          Content
          <textarea
            value={draft.state.content}
            onChange={(e) => draft.setContent(e.target.value)}
            rows={14}
            style={{ width: "100%", marginTop: 6 }}
          />
        </label>
      </div>
    </main>
  );
}
