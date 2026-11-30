import { useRef, useState } from "react";
import { parseHunt, serialiseHunt } from "../../domain/hunt-io";
import { downloadText, todayIso } from "../../lib/format";
import { useStore } from "../../lib/store";
import { getRegion } from "../../domain/regions";
import { RegionSelect } from "../regions/RegionSelect";
import { useRegionStore } from "../regions/region-store";
import { switchRegion } from "../regions/region";
import { discardDemo, exitDemo, useDemoSession } from "../demo/demo-session";

export function Footer() {
  const store = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  const exportHunt = () => {
    const { version, planName, planType, stateCode, entries, order, region, country, intlPlanType, tpaName } = store;
    // Region fields are undefined for a US hunt, so a US export is byte-for-byte what it always was.
    downloadText(
      `ghost-hunt-${todayIso()}.json`,
      serialiseHunt({ version, planName, planType, stateCode, entries, order, region, country, intlPlanType, tpaName }),
      "application/json",
    );
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const text = await f.text();
    // Importing during a demo: put the real hunt back first, so the import is handled like any other.
    if (useDemoSession.getState().active) exitDemo();
    const before = useStore.getState().region ?? "US";
    // A file from another region: park the current hunt in that region's stash first, so nothing is lost or mixed.
    const peek = parseHunt(text);
    if (peek.ok && (peek.state.region ?? "US") !== before) switchRegion(peek.state.region ?? "US", peek.state.country);
    const r = useStore.getState().importHunt(text);
    const after = useStore.getState().region ?? "US";
    // The file's region wins, so a hunt is never mixed with another region's listings.
    setMsg(r.ok ? (after === before ? "Hunt imported." : `Hunt imported. It's a ${getRegion(after).label} hunt, so the app switched to ${getRegion(after).label}.`) : r.error);
    if (fileRef.current) fileRef.current.value = "";
  };

  const btn = "underline-offset-4 hover:text-parchment hover:underline";
  const intl = getRegion(store.region).providerSource !== "npi";

  return (
    <footer className="no-print relative z-10 border-t border-white/10 pb-24 sm:pb-0">
      <div className="mx-auto grid max-w-6xl gap-4 px-4 py-8 text-sm text-smoke md:grid-cols-2">
        <div className="grid gap-2">
          <p>
            <strong className="text-parchment">Private by design.</strong> Your hunt is stored only in this browser.{" "}
            {intl ? "Addresses you map go one at a time through a small proxy to OpenStreetMap Nominatim and are not logged." : "Searches go through a small proxy to the public NPI Registry and are not logged."}
          </p>
          <p>{intl ? "This app provides information, not legal advice. Listings are the ones you add from your insurer's list." : "This app provides information, not legal advice. Provider data comes from the CMS NPPES NPI Registry."}</p>
          <RegionSelect />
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
                  discardDemo();
                  store.reset();
                  useRegionStore.getState().clearStash();
                  useStore.setState({ demo: false });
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
