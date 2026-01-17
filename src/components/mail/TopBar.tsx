import styles from "./TopBar.module.css";

type Props = {
  brand?: string;
  onSearch?: (q: string) => void;
  right?: React.ReactNode;
};

export function TopBar({ brand = "Poczta", onSearch, right }: Props) {
  return (
    <div className={styles.root}>
      <div className={styles.left}>
        <div className={styles.brand}>{brand}</div>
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
