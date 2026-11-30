type IconProps = { className?: string; title?: string };

const a11y = (title?: string) => (title ? { role: "img", "aria-label": title } : { "aria-hidden": true as const });

export function GhostIcon({ className = "size-4", title }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" {...a11y(title)}>
      <path d="M5 20V10a7 7 0 0 1 14 0v10l-2.3-1.6L14.4 20l-2.4-1.6L9.6 20l-2.3-1.6L5 20Z" />
      <circle cx="9.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function MaskIcon({ className = "size-4", title }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" {...a11y(title)}>
      <path d="M3 8c3-1.5 6-2 9-2s6 .5 9 2c0 5-2.5 9-6 9-1.7 0-2.3-1.5-3-1.5S10.7 17 9 17c-3.5 0-6-4-6-9Z" />
      <path d="M7 10.5c.8-.6 1.8-.6 2.6 0M14.4 10.5c.8-.6 1.8-.6 2.6 0" strokeLinecap="round" />
    </svg>
  );
}

export function CandleIcon({ className = "size-5", lit = true, title }: IconProps & { lit?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...a11y(title)}>
      {lit && <path className="flame" d="M12 2.5c1.6 2 2.4 3.4 2.4 4.7a2.4 2.4 0 0 1-4.8 0c0-1.3.8-2.7 2.4-4.7Z" fill="var(--color-candle)" />}
      <path d="M12 9.6v1.4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="9" y="11" width="6" height="10" rx="1" fill="var(--color-parchment)" stroke="currentColor" strokeWidth="1" />
      <path d="M7 21.5h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function KeyholeIcon({ className = "size-4", title }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" {...a11y(title)}>
      <circle cx="12" cy="9" r="3.2" />
      <path d="M10.6 11.6 9.5 19h5l-1.1-7.4" strokeLinejoin="round" />
    </svg>
  );
}
