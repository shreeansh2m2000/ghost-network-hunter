import { lazy, Suspense, useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { href, useRoute, type Route } from "./lib/router";
import { useTally } from "./lib/derived";
import { GhostIcon } from "./components/ui/icons";
import { Landing } from "./features/shell/Landing";
import { Footer } from "./features/shell/Footer";
import { SummonPage } from "./features/summon/SummonPage";
import { HuntPage } from "./features/hunt/HuntPage";
import { AmbientFog } from "./features/haunting/AmbientFog";
import { SoundToggle } from "./features/haunting/SoundToggle";
import { useRegion } from "./features/regions/region";
import { RegionSuggestion } from "./features/regions/RegionSuggestion";
import { DemoBar } from "./features/demo/DemoBar";
import { DemoButton } from "./features/demo/DemoButton";
import { useDemoDeepLink } from "./features/demo/use-demo-deep-link";

const ScorecardPage = lazy(() => import("./features/scorecard/ScorecardPage").then((m) => ({ default: m.ScorecardPage })));
const MapPage = lazy(() => import("./features/map/MapPage").then((m) => ({ default: m.MapPage })));
const ImportDirectoryPage = lazy(() => import("./features/intake/ImportDirectoryPage").then((m) => ({ default: m.ImportDirectoryPage })));
const LettersPage = lazy(() => import("./features/letters/LettersPage").then((m) => ({ default: m.LettersPage })));
// Outside the US: manual entry instead of the NPI Registry, screenshot import without registry matching, generic letters.
const ManualSummonPage = lazy(() => import("./features/regions/ManualSummonPage").then((m) => ({ default: m.ManualSummonPage })));
const IntlImportPage = lazy(() => import("./features/regions/IntlImportPage").then((m) => ({ default: m.IntlImportPage })));
const IntlLettersPage = lazy(() => import("./features/regions/IntlLettersPage").then((m) => ({ default: m.IntlLettersPage })));

const NAV: { route: Route; label: string }[] = [
  { route: "summon", label: "Summon" },
  { route: "hunt", label: "Hunt" },
  { route: "map", label: "Map" },
  { route: "scorecard", label: "Scorecard" },
  { route: "letters", label: "Letters" },
];

export default function App() {
  const route = useRoute();
  const { tally, list, rate } = useTally();
  const reduce = useReducedMotion();
  const mainRef = useRef<HTMLElement>(null);
  const region = useRegion();
  const us = region.providerSource === "npi";
  useDemoDeepLink();

  useEffect(() => {
    window.scrollTo({ top: 0 });
    mainRef.current?.focus({ preventScroll: true });
    const titles: Record<Route, string> = {
      home: "Ghost Network Hunter",
      summon: "Summon · Ghost Network Hunter",
      import: "Import a directory · Ghost Network Hunter",
      hunt: "Your hunt · Ghost Network Hunter",
      map: "Haunted map · Ghost Network Hunter",
      scorecard: "Scorecard · Ghost Network Hunter",
      letters: "Letters · Ghost Network Hunter",
    };
    document.title = titles[route];
  }, [route]);

  const badge = (r: Route) =>
    r === "hunt" ? list.length : r === "scorecard" ? (rate === null ? null : `${Math.round(rate * 100)}%`) : r === "letters" ? tally.ghost + tally.phantom + tally.imposter : null;

  return (
    <div className="scene relative min-h-dvh">
      <AmbientFog />
      <a href="#main" className="sr-only z-50 rounded-sm bg-candle px-3 py-2 text-night focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to content
      </a>
      <DemoBar />
      <header className="no-print relative z-10 border-b border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <a href={href("home")} className="group flex items-center gap-3 text-parchment no-underline">
            <GhostIcon className="size-8 text-parchment transition-transform group-hover:-translate-y-0.5" />
            <span>
              <span className="block font-display text-xl leading-none">Ghost Network Hunter</span>
              <span className="block text-xs text-smoke">Find out which listings are real.</span>
            </span>
          </a>
          <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-night/95 backdrop-blur sm:static sm:border-0 sm:bg-transparent">
            <ul className="mx-auto flex max-w-md justify-around sm:max-w-none sm:gap-1">
              {NAV.map(({ route: r, label }) => {
                const b = badge(r);
                const current = route === r;
                return (
                  <li key={r}>
                    <a
                      href={href(r)}
                      aria-current={current ? "page" : undefined}
                      className={`flex min-h-12 items-center gap-1.5 px-3 text-sm font-medium no-underline sm:rounded-sm ${
                        current ? "text-candle sm:bg-white/5" : "text-smoke hover:text-parchment"
                      }`}
                    >
                      {label}
                      {b !== null && b !== 0 && <span className="rounded-full bg-white/10 px-1.5 text-xs tabular-nums text-parchment">{b}</span>}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="flex items-center gap-2">
            <DemoButton />
            <SoundToggle />
          </div>
        </div>
      </header>
      <RegionSuggestion />

      <main id="main" ref={mainRef} tabIndex={-1} className="relative z-10 mx-auto max-w-6xl px-4 pb-28 pt-8 outline-none sm:pb-16">
        {/* A keyed fade-in per page. No exit animation: AnimatePresence "wait" can stall when the route and region change together (deep links). */}
          <motion.div
            key={route}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
          >
            <Suspense fallback={<p className="text-smoke">Lighting the candles…</p>}>
              {route === "home" && <Landing />}
              {route === "summon" && (us ? <SummonPage /> : <ManualSummonPage />)}
              {route === "import" && (us ? <ImportDirectoryPage /> : <IntlImportPage />)}
              {route === "hunt" && <HuntPage />}
              {route === "map" && <MapPage />}
              {route === "scorecard" && <ScorecardPage />}
              {route === "letters" && (region.letters.system === "us" ? <LettersPage /> : <IntlLettersPage />)}
            </Suspense>
          </motion.div>
      </main>
      <Footer />
    </div>
  );
}
