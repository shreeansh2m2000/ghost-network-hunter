import { enterDemo, exitDemo, useDemoActive } from "./demo-session";

/** "Demo" in the header, on every page and in every region. Pressed while a demo is running; pressing it again exits. */
export function DemoButton() {
  const active = useDemoActive();
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => (active ? exitDemo() : enterDemo())}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-sm border px-3 text-sm font-medium ${
        active ? "border-candle bg-candle text-night" : "border-smoke/40 text-smoke hover:border-parchment hover:text-parchment"
      }`}
    >
      <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M8 2c2.5 0 4 1.8 4 4.2V14l-1.3-1-1.4 1-1.3-1-1.3 1-1.4-1L4 14V6.2C4 3.8 5.5 2 8 2Z" />
        <circle cx="6.5" cy="6.5" r=".6" fill="currentColor" />
        <circle cx="9.5" cy="6.5" r=".6" fill="currentColor" />
      </svg>
      Demo
    </button>
  );
}
