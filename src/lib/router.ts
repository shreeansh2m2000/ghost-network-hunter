import { useSyncExternalStore } from "react";

export type Route = "home" | "summon" | "import" | "hunt" | "map" | "scorecard" | "letters";
const ROUTES: Route[] = ["home", "summon", "import", "hunt", "map", "scorecard", "letters"];

function read(): Route {
  const h = window.location.hash.replace(/^#\/?/, "").split("?")[0] ?? "";
  return (ROUTES as string[]).includes(h) ? (h as Route) : "home";
}

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, read, () => "home");
}

export const href = (r: Route) => (r === "home" ? "#/" : `#/${r}`);

export function navigate(r: Route) {
  window.location.hash = href(r);
}
