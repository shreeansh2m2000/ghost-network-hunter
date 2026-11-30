import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "candle";

const STYLES: Record<Variant, string> = {
  primary: "bg-ink text-exposure hover:bg-iron border border-ink",
  secondary: "bg-transparent text-ink border border-iron/50 hover:bg-ink/5",
  ghost: "bg-transparent text-iron hover:text-ink underline-offset-4 hover:underline",
  danger: "bg-crimson text-exposure border border-crimson hover:brightness-110",
  candle: "bg-candle text-night border border-candle hover:brightness-105 shadow-[0_0_24px_-6px_rgb(233_184_114/0.7)]",
};

export function Button({
  variant = "primary",
  className = "",
  children,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; children: ReactNode }) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-sm px-4 py-2 text-sm font-medium transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-50 ${STYLES[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = "primary",
  className = "",
  children,
}: {
  href: string;
  variant?: Variant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-sm px-4 py-2 text-sm font-medium no-underline transition-colors duration-100 ${STYLES[variant]} ${className}`}
    >
      {children}
    </a>
  );
}
