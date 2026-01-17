import styles from "./ReadingPanel.module.css";

type Props = {
  title?: string;
  from?: string;
  to?: string[];
  sentAt?: string;
  tags?: string[];
  content?: string;
  actions?: React.ReactNode; // buttons like Reply/Forward
};

export function ReadingPanel({ title, from, to, sentAt, tags, content, actions }: Props) {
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
      </div>

      <div className={styles.body}>
        <div className={styles.content}>{content || "Open a message to view content."}</div>
      </div>
    </div>
  );
}
