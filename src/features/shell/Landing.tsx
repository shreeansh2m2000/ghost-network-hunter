import { motion, useReducedMotion } from "framer-motion";
import { SENATE_STUDY } from "../../domain/scorecard";
import { useStore } from "../../lib/store";
import { navigate } from "../../lib/router";
import { Button } from "../../components/ui/Button";
import { CandleIcon, GhostIcon, MaskIcon } from "../../components/ui/icons";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { CandlelightHighlight } from "../haunting/CandlelightHighlight";
import { REGION_SAMPLES } from "../../fixtures/regions";
import { useRegion } from "../regions/region";
import { enterDemo } from "../demo/demo-session";

export function Landing() {
  const setOnboarded = useStore((s) => s.setOnboarded);
  const hasHunt = useStore((s) => s.order.length > 0);
  const reduce = useReducedMotion();
  const region = useRegion();
  const us = region.id === "US";

  return (
    <div aria-labelledby="hero-title" className="relative">
      <CandlelightHighlight />
      <section className="grid items-center gap-10 py-6 lg:grid-cols-2">
        <div>
          <p className="font-display italic text-candle">Some listings in your insurance directory are ghosts.</p>
          <h1 id="hero-title" className="mt-2 text-4xl text-parchment sm:text-6xl">
            Hunt the ghost network.
            <br />
            <span className="text-smoke">Get the care you pay for.</span>
          </h1>
          <p className="mt-5 max-w-prose text-lg text-smoke">
            Health-policy researchers call it a <strong className="text-parchment">ghost network</strong>: directory listings for therapists and psychiatrists who can't be reached, aren't taking new patients, or were never in-network. In a {SENATE_STUDY.label.replace("US ", "U.S. ")},{" "}
            <strong className="text-parchment">80% of {SENATE_STUDY.listings} mental-health listings</strong> were inaccurate or unavailable.{" "}
            <a href={SENATE_STUDY.url} target="_blank" rel="noreferrer" className="text-ghostlight underline">
              Source
            </a>
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button
              variant="candle"
              onClick={() => {
                setOnboarded();
                navigate("summon");
              }}
            >
              <CandleIcon className="size-4 text-night" /> {hasHunt ? "Continue your hunt" : "Start a hunt"}
            </Button>
            {us ? (
              <Button
                variant="secondary"
                className="!border-smoke/50 !text-parchment hover:!bg-white/5"
                onClick={() => {
                  enterDemo("US");
                  navigate("hunt");
                }}
              >
                Try the sample hunt
              </Button>
            ) : (
              REGION_SAMPLES[region.id] && (
                <Button
                  variant="secondary"
                  className="!border-smoke/50 !text-parchment hover:!bg-white/5"
                  onClick={() => {
                    enterDemo(region.id);
                    navigate("hunt");
                  }}
                >
                  {region.id === "OTHER" ? "Try the sample hunt (Germany)" : `Try the ${region.label} sample hunt`}
                </Button>
              )
            )}
          </div>
          <p className="mt-4 text-sm text-smoke">
            Free. No account. Everything stays on this device. This is information, not legal advice.
          </p>
        </div>

        <div className="relative mx-auto h-[27rem] w-full max-w-sm" aria-hidden>
          <motion.div
            className="sheet costume costume-alive !absolute left-2 top-2 w-64 rotate-[-4deg] p-4"
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <p className="font-display text-lg text-ink">Dr. A. Thornfield</p>
            <p className="text-xs text-iron">Psychologist, Clinical</p>
            <div className="mt-3">
              <StatusBadge status="alive" />
            </div>
          </motion.div>
          <motion.div
            className="sheet costume costume-ghost !absolute right-0 top-[8.5rem] z-10 w-64 rotate-[3deg]"
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.15 }}
          >
            <div className="costume-body p-4">
              <p className="font-display text-lg text-ink">E. Whitlock, MD</p>
              <p className="text-xs text-iron">Number not in service</p>
              <div className="mt-3">
                <StatusBadge status="ghost" />
              </div>
            </div>
          </motion.div>
          <motion.div
            className="sheet costume costume-imposter !absolute bottom-0 left-4 z-20 w-64 rotate-[-1deg] p-4"
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.3 }}
          >
            <p className="font-display text-lg text-ink">Ridgeview Counseling</p>
            <p className="text-xs text-iron">"We don't take that plan"</p>
            <div className="mt-3">
              <StatusBadge status="imposter" />
            </div>
          </motion.div>
        </div>
      </section>

      <section aria-labelledby="how-title" className="mt-14">
        <h2 id="how-title" className="text-2xl text-parchment">
          How the hunt works
        </h2>
        <ol className="mt-5 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: <CandleIcon className="size-7 text-ink" />,
              t: "Summon",
              d: us ? "Look up clinicians in the official federal NPI Registry: the same people your plan lists." : `Add doctors, clinics and hospitals from your ${region.directoryTerm}, by hand or from a screenshot.`,
            },
            { icon: <GhostIcon className="size-7 text-ink" />, t: "Hunt", d: "Call each one and tap what happened. Dead numbers become Ghosts; full practices become Phantoms." },
            {
              icon: <MaskIcon className="size-7 text-ink" />,
              t: "Exorcise",
              d: us ? "Get your ghost rate and letters that use your rights under the No Surprises Act." : "Get your ghost rate, a complaint letter built from your call log, and a plain evidence log.",
            },
          ].map((s, i) => (
            <li key={s.t} className="sheet p-5">
              <div className="flex items-center gap-3">
                {s.icon}
                <h3 className="text-xl text-ink">
                  <span className="text-silver">{i + 1}.</span> {s.t}
                </h3>
              </div>
              <p className="mt-2 text-ink">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
