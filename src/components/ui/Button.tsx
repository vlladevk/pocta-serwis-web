import styles from "./Button.module.css";
import type React from "react";


type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost";
};

export function Button({ variant = "ghost", className, ...props }: Props) {
  return (
    <button
      {...props}
      className={[styles.base, variant === "primary" ? styles.primary : styles.ghost, className]
        .filter(Boolean)
        .join(" ")}
    />
  );
}
