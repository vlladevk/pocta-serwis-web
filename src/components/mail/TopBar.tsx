import styles from "./TopBar.module.css";

type Props = {
  brand?: string;
  mailboxes?: Array<{ id: string; label: string; badge?: number }>;
  activeMailboxId?: string;
  onMailboxChange?: (id: string) => void;
  onSearch?: (q: string) => void;
  right?: React.ReactNode;
};

export function TopBar({
  brand = "Poczta",
  mailboxes,
  activeMailboxId,
  onMailboxChange,
  onSearch,
  right,
}: Props) {
  return (
    <div className={styles.root}>
      <div className={styles.left}>
        <div className={styles.brand}>{brand}</div>
        {!!mailboxes?.length && (
          <div className={styles.mailboxes}>
            {mailboxes.map((mb) => {
              const active = mb.id === activeMailboxId;
              return (
                <button
                  key={mb.id}
                  type="button"
                  className={`${styles.mailboxBtn} ${active ? styles.mailboxBtnActive : ""}`}
                  onClick={() => onMailboxChange?.(mb.id)}
                >
                  <span className={styles.mailboxLabel}>{mb.label}</span>
                  {typeof mb.badge === "number" && mb.badge > 0 && (
                    <span className={styles.mailboxBadge}>{mb.badge}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className={styles.center}>
        <input
          className={styles.search}
          placeholder="Search messages…"
          onChange={(e) => onSearch?.(e.target.value)}
        />
      </div>

      <div className={styles.right}>{right}</div>
    </div>
  );
}
