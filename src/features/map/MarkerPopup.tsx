import { useReducedMotion } from "framer-motion";
import type { Provider, Status } from "../../domain/types";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { ProviderSummary } from "../summon/SummonPage";
import { focusHuntCard, huntCardHref } from "./hunt-link";
import { useRegionCopy } from "../regions/copy";

export function MarkerPopup({ provider, status, inHunt }: { provider: Provider; status: Status; inHunt: boolean }) {
  const reduce = useReducedMotion() ?? false;
  const copy = useRegionCopy();
  return (
    <div>
      <StatusBadge status={status} />
      <div className="mt-2">
        <ProviderSummary p={provider} />
      </div>
      <p className="mt-2 text-sm italic text-iron">{copy.meaning(status)}</p>
      {inHunt && (
        <a
          href={huntCardHref(provider.npi)}
          onClick={() => focusHuntCard(provider.npi, { reduceMotion: reduce })}
          className="mt-3 inline-flex min-h-10 items-center rounded-sm border border-ink bg-ink px-4 text-sm font-medium text-exposure no-underline hover:bg-iron"
        >
          Open hunt card
        </a>
      )}
    </div>
  );
}
