import type { ReactNode } from "react";

export function Sheet({ children, className = "", as: Tag = "section", ...rest }: { children: ReactNode; className?: string; as?: "section" | "div" | "article"; "aria-labelledby"?: string }) {
  return (
    <Tag className={`sheet p-5 sm:p-7 ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

export function PageTitle({ id, kicker, title, children }: { id: string; kicker: string; title: string; children?: ReactNode }) {
  return (
    <header className="mb-6">
      <p className="font-display text-sm italic text-candle">{kicker}</p>
      <h1 id={id} className="text-3xl text-parchment sm:text-4xl">
        {title}
      </h1>
      {children && <div className="mt-2 max-w-prose text-smoke">{children}</div>}
    </header>
  );
}
