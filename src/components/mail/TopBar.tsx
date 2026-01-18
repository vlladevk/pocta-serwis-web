"use client";

import React from "react";
import { Button } from "@/components/ui/Button";
import styles from "./TopBar.module.css";

type Props = {
  brand?: string;
  mailboxes?: Array<{ id: string; label: string; badge?: number }>;
  activeMailboxId?: string;
  onMailboxChange?: (id: string) => void;
  onSearch?: (q: string) => void;
  right?: React.ReactNode;

  page?: number;
  onPrevPage?: () => void;
  onNextPage?: () => void;
  disableNext?: boolean;
};

export function TopBar({
  brand = "Poczta",
  mailboxes,
  activeMailboxId,
  onMailboxChange,
  onSearch,
  right,
  page = 0,
  onPrevPage,
  onNextPage,
  disableNext = false,
}: Props) {
  return (
    <div className={styles.root}>
      <div className={styles.left}>
        <div className={styles.brand}>{brand}</div>

        <div className={styles.pager}>
          <Button type="button" onClick={onPrevPage} disabled={page <= 0}>
            Prev
          </Button>

          <span className={styles.pageNumber}>Page {page + 1}</span>

          <Button type="button" onClick={onNextPage} disabled={disableNext}>
            Next
          </Button>
        </div>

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

      <div className={styles.right}>
        <input
          className={styles.search}
          placeholder="Search messages…"
          onChange={(e) => onSearch?.(e.target.value)}
        />
        {right}
      </div>
    </div>
  );
}
