import { exitDemo, useDemoActive } from "./demo-session";

/** The slim bar shown on every page during a demo. */
export function DemoBar() {
  const active = useDemoActive();
  if (!active) return null;
  return (
    <div role="region" aria-label="Demo data notice" className="no-print relative z-40 bg-candle text-night">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 text-sm">
        <p className="font-medium">
          You're exploring with fictional demo data<span aria-hidden="true"> · </span>
          <span className="sr-only">. </span>Your own hunt is saved and comes back when you exit.
        </p>
        <button type="button" onClick={exitDemo} className="min-h-10 rounded-sm border border-night/60 px-3 font-semibold hover:bg-night/10">
          Exit demo
        </button>
      </div>
    </div>
  );
}
