import styles from "./MailList.module.css";

export type MailListItemModel = {
  messageId: number;
  title: string;
  senderEmail: string;
  sentAt: string; // ISO
  unread?: boolean;
  hasAttachments?: boolean;
  tags?: string[]; // e.g. ["support", "site"]
};

type Props = {
  items: MailListItemModel[];
  selectedId?: number | null;
  onSelect: (id: number) => void;
};

export function MailList({ items, selectedId, onSelect }: Props) {
  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <div className={styles.title}>Messages</div>
      </div>

      <div className={styles.items}>
        {items.map((m) => {
          const selected = m.messageId === selectedId;
          return (
            <button
              key={m.messageId}
              type="button"
              className={[
                styles.row,
                selected ? styles.selected : "",
                m.unread ? styles.unreadRow : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => onSelect(m.messageId)}
            >
              <div className={styles.rowTop}>
                <div className={`${styles.subject} ${m.unread ? styles.unread : ""}`}>
                  {m.title || "(no subject)"}
                </div>
                {m.unread && <span className={styles.unreadDot} />}
              </div>

              <div className={styles.rowMid}>
                <span className={styles.from}>{m.senderEmail}</span>
                <span className={styles.date}>{new Date(m.sentAt).toLocaleString()}</span>
              </div>

              <div className={styles.rowBottom}>
                {m.tags?.slice(0, 3).map((t) => (
                  <span key={t} className={styles.tag}>
                    {t}
                  </span>
                ))}
                {m.hasAttachments && <span className={styles.paperclip}>📎</span>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
