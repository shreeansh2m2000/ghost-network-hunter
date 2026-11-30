import { useEffect } from "react";
import { parseDemoLink } from "../../domain/regions/demo";
import { applyDemoLink } from "./demo-session";

/** Enters demo from `#/<route>?demo=1[&region=..][&country=..]`, on load and on every hash change, then tidies the URL. */
export function useDemoDeepLink() {
  useEffect(() => {
    const check = () => {
      const link = parseDemoLink(window.location.hash);
      if (!applyDemoLink(link)) return;
      // Drop the demo params so a reload or Back doesn't re-enter after you exit. Other params stay.
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${link.rest || "#/"}`);
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);
}
