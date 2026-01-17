import styles from "./ReadingPanel.module.css";

type Props = {
  title?: string;
  from?: string;
  to?: string[];
  sentAt?: string;
  tags?: string[];
  content?: string;
  messageId?: number;
  slotCount?: number;
  onDownloadAttachment?: (slotNo: number) => void;
  actions?: React.ReactNode; // buttons like Reply/Forward
};

export function ReadingPanel({
  title,
  from,
  to,
  sentAt,
  tags,
  content,
  messageId,
  slotCount,
  onDownloadAttachment,
  actions,
}: Props) {
  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <div className={styles.headerTop}>
          <div className={styles.subject}>{title || "Select a message"}</div>
          <div className={styles.actions}>{actions}</div>
        </div>

        <div className={styles.meta}>
          {from && (
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>From</span>
              <span className={styles.metaVal}>{from}</span>
            </div>
          )}
          {to?.length ? (
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>To</span>
              <span className={styles.metaVal}>{to.join(", ")}</span>
            </div>
          ) : null}
          {sentAt && (
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>Date</span>
              <span className={styles.metaVal}>{new Date(sentAt).toLocaleString()}</span>
            </div>
          )}
        </div>

        {!!tags?.length && (
          <div className={styles.tags}>
            {tags.map((t) => (
              <span key={t} className={styles.tag}>
                {t}
              </span>
            ))}
          </div>
        )}

        {!!messageId && !!slotCount && slotCount > 0 && (
          <div className={styles.attachments}>
            <div className={styles.attachmentsTitle}>Attachments</div>
            <div className={styles.attachmentsList}>
              {Array.from({ length: slotCount }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  className={styles.attachmentBtn}
                  onClick={() => onDownloadAttachment?.(i)}
                >
                  📎 Attachment {i + 1}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className={styles.body}>
        <div className={styles.content}>{content || "Open a message to view content."}</div>
      </div>
    </div>
  );
}
