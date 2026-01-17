import styles from "./Sidebar.module.css";

export type SidebarItem = {
  id: string;
  label: string;
  badge?: number;
};

type Props = {
  items: SidebarItem[];
  activeId: string;
  onSelect: (id: string) => void;
};

export function Sidebar({ items, activeId, onSelect }: Props) {
  return (
    <div className={styles.root}>
      <div className={styles.sectionTitle}>Mailboxes</div>

      <nav className={styles.nav}>
        {items.map((it) => {
          const active = it.id === activeId;
          return (
            <button
              key={it.id}
              className={`${styles.item} ${active ? styles.active : ""}`}
              onClick={() => onSelect(it.id)}
              type="button"
            >
              <span className={styles.label}>{it.label}</span>
              {typeof it.badge === "number" && it.badge > 0 && (
                <span className={styles.badge}>{it.badge}</span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
