import styles from "./MailShell.module.css";

type Props = {
  topbar: React.ReactNode;
  sidebar: React.ReactNode;
  list: React.ReactNode;
  reading: React.ReactNode;
};

export function MailShell({ topbar, sidebar, list, reading }: Props) {
  return (
    <div className={styles.root}>
      <div className={styles.topbar}>{topbar}</div>

      <div className={styles.main}>
        <aside className={styles.sidebar}>{sidebar}</aside>
        <section className={styles.list}>{list}</section>
        <section className={styles.reading}>{reading}</section>
      </div>
    </div>
  );
}
