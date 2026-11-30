import { CheckCircle2, Cloud, Phone } from "lucide-react";
import { STATUS_LABEL } from "../../domain/status";
import type { Status } from "../../domain/types";
import { CandleIcon, GhostIcon, MaskIcon } from "./icons";

const STYLE: Record<Status, string> = {
  alive: "bg-ectoplasm text-exposure border-ectoplasm",
  ghost: "bg-transparent text-void border-void border-dashed",
  phantom: "bg-mist text-exposure border-mist",
  imposter: "bg-crimson text-exposure border-crimson",
  haunting: "bg-transparent text-iron border-iron/60",
  uncalled: "bg-transparent text-silver border-silver",
};

export function StatusIcon({ status, className = "size-3.5" }: { status: Status; className?: string }) {
  switch (status) {
    case "alive":
      return <CheckCircle2 className={className} aria-hidden />;
    case "ghost":
      return <GhostIcon className={className} />;
    case "phantom":
      return <Cloud className={className} aria-hidden />;
    case "imposter":
      return <MaskIcon className={className} />;
    case "haunting":
      return <CandleIcon className={className} />;
    case "uncalled":
      return <Phone className={className} aria-hidden />;
  }
}

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STYLE[status]}`}>
      <StatusIcon status={status} />
      {STATUS_LABEL[status]}
    </span>
  );
}
