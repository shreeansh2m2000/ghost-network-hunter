import { useRef, useState } from "react";
import { serialiseHunt } from "../../domain/hunt-io";
import { downloadText, todayIso } from "../../lib/format";
import { useStore } from "../../lib/store";

export function Footer() {
  const store = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  const exportHunt = () => {
    const { version, planName, planType, stateCode, entries, order } = store;
    downloadText(`ghost-hunt-${todayIso()}.json`, serialiseHunt({ version, planName, planType, stateCode, entries, order }), "application/json");
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const r = store.importHunt(await f.text());
    setMsg(r.ok ? "Hunt imported." : r.error);
    if (fileRef.current) fileRef.current.value = "";
  };

  const btn = "underline-offset-4 hover:text-parchment hover:underline";

  return (
    <footer className="no-print relative z-10 border-t border-white/10 pb-24 sm:pb-0">
      <div className="mx-auto grid max-w-6xl gap-4 px-4 py-8 text-sm text-smoke md:grid-cols-2">
        <div className="grid gap-2">
          <p>
            <strong className="text-parchment">Private by design.</strong> Your hunt is stored only in this browser. Searches go through a small proxy to the public NPI Registry and are not logged.
          </p>
          <p>This app provides information, not legal advice. Provider data comes from the CMS NPPES NPI Registry.</p>
        </div>
        <div className="flex flex-wrap items-start gap-x-5 gap-y-2 md:justify-end">
          <button type="button" className={btn} onClick={exportHunt}>
            Export hunt
          </button>
          <button type="button" className={btn} onClick={() => fileRef.current?.click()}>
            Import hunt
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" aria-label="Import hunt file" onChange={(e) => void onFile(e.target.files?.[0])} />
          {confirm ? (
            <span className="flex items-center gap-3">
              Delete everything?
              <button
                type="button"
                className="font-semibold text-[#e7929f] underline"
                onClick={() => {
                  store.reset();
                  setConfirm(false);
                  setMsg("All data deleted.");
                }}
              >
                Yes, delete
              </button>
              <button type="button" className={btn} onClick={() => setConfirm(false)}>
                Cancel
              </button>
            </span>
          ) : (
            <button type="button" className={btn} onClick={() => setConfirm(true)}>
              Delete all data
            </button>
          )}
          {msg && (
            <p role="status" className="w-full text-parchment md:text-right">
              {msg}
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}
