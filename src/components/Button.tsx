import { memo, type ButtonHTMLAttributes, type ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  children: ReactNode;
}

/** Press 80ms / hover 100ms handled in CSS (.sv-btn). */
export const Button = memo(function Button({ variant = "secondary", className, children, ...rest }: Props) {
  return (
    <button type="button" className={`sv-btn sv-btn--${variant}${className ? ` ${className}` : ""}`} {...rest}>
      {children}
    </button>
  );
});

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  children: ReactNode;
}

export const IconButton = memo(function IconButton({ label, children, className, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      className={`sv-icon-btn${className ? ` ${className}` : ""}`}
      aria-label={label}
      title={label}
      {...rest}
    >
      {children}
    </button>
  );
});
