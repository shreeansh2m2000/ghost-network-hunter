// Letter builders. Pure functions (ctx) => string.
// Only the facts in .kiro/steering/legal-and-letters.md may appear. The UI renders the disclaimer separately.
import { formatLongDate, nextBusinessDay } from "../business-days";
import { formatPercent } from "../scorecard";
import { validateContext, type LetterContext, type LetterKind } from "./context";
import { evidenceTable, providerLine } from "./evidence-table";

export const STATUTE = "42 U.S.C. § 300gg-115";
export const NSA_HELP_DESK = "1-800-985-3059";
export const MEDICARE_LINE = "1-800-MEDICARE";

const STATE_NAMES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
  DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
  NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
  VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
  AS: "American Samoa", GU: "Guam", MP: "Northern Mariana Islands", PR: "Puerto Rico", VI: "U.S. Virgin Islands",
};

export const stateName = (code: string): string => STATE_NAMES[code] ?? code;

const PLAN_TYPE_TEXT = {
  employer: "employer-sponsored group health plan",
  marketplace: "individual (marketplace) health insurance plan",
  medicare_advantage: "Medicare Advantage plan",
  medicaid: "Medicaid managed care plan",
  unknown: "health plan",
} as const;

function header(ctx: LetterContext, to: string[], subject: string): string[] {
  return [formatLongDate(ctx.inquiryDate), "", ...to, "", `Re: ${subject}`, ""];
}

function planBlock(ctx: LetterContext): string[] {
  const lines = [ctx.planName.trim()];
  if (ctx.planAddress?.trim()) lines.push(...ctx.planAddress.trim().split(/\r?\n/).map((l) => l.trim()));
  return lines;
}

function signOff(name: string): string[] {
  return ["", "Sincerely,", "", name];
}

export function buildNetworkStatusRequest(ctx: LetterContext): string {
  const err = validateContext("network_status", ctx);
  if (err) return err;
  const p = ctx.provider!;
  const replyBy = formatLongDate(nextBusinessDay(ctx.inquiryDate));
  return [
    ...header(ctx, ["Member Services", ...planBlock(ctx)], "Request for written confirmation of a provider's network status"),
    "To whom it may concern:",
    "",
    `I am a member of ${ctx.planName.trim()}. Your provider directory lists the provider below. Please confirm in writing whether this provider is currently in-network for my plan.`,
    "",
    `  Provider: ${providerLine(p)}`,
    ...(p.address ? [`  Listed address: ${p.address.line1}, ${p.address.city}, ${p.address.state} ${p.address.zip}`] : []),
    "",
    `Under the provider directory requirements of the No Surprises Act (${STATUTE}), a plan must respond to a request about a provider's network status within one business day. I am making this request in writing on ${formatLongDate(ctx.inquiryDate)}, so I expect your written reply by ${replyBy}.`,
    "",
    "Please keep a record of this request and your response.",
    ...signOff(ctx.patientName.trim()),
  ].join("\n");
}

export function buildCostSharingProtection(ctx: LetterContext): string {
  const err = validateContext("cost_sharing", ctx);
  if (err) return err;
  const p = ctx.provider!;
  return [
    ...header(ctx, ["Member Services / Claims", ...planBlock(ctx)], "Request for in-network cost-sharing after relying on your provider directory"),
    "To whom it may concern:",
    "",
    `On ${formatLongDate(ctx.relianceDate!)}, I received care from the provider below. I chose this provider because your provider directory listed them as: ${ctx.shownStatus!.trim()}.`,
    "",
    `  Provider: ${providerLine(p)}`,
    "",
    `Under the No Surprises Act (${STATUTE}), if I received care from a provider after relying on incorrect information in your provider directory, my plan may not charge me more than the in-network cost-sharing amount for that care.`,
    "",
    "I ask you to:",
    "  1. Process the claim(s) for this care using in-network cost-sharing.",
    "  2. Refund or credit any amount I paid above the in-network cost-sharing.",
    "  3. Confirm in writing how you have resolved this request.",
    "",
    "I can provide records of the directory listing and my contact attempts on request.",
    ...signOff(ctx.patientName.trim()),
  ].join("\n");
}

function rateLine(ctx: LetterContext): string[] {
  return ctx.ghostRate === null
    ? []
    : [`Of the listings I was able to resolve, ${formatPercent(ctx.ghostRate)} were unreachable, not accepting new patients, or not actually in-network.`, ""];
}

export function buildStateComplaint(ctx: LetterContext): string {
  const err = validateContext("state_complaint", ctx);
  if (err) return err;
  const who = ctx.patientName.trim() || "A plan member (name withheld)";
  return [
    ...header(
      ctx,
      [`${stateName(ctx.stateCode)} Department of Insurance`, "Consumer Services"],
      `Complaint about an inaccurate provider directory: ${ctx.planName.trim()}`,
    ),
    "To whom it may concern:",
    "",
    `I am filing a complaint about the provider directory of ${ctx.planName.trim()}, my ${PLAN_TYPE_TEXT[ctx.planType]}. While looking for mental-health care, I contacted the listings below. They were not reachable, not accepting new patients, or not actually in-network. Each call attempt is listed with its date and time.`,
    "",
    ...rateLine(ctx),
    "Listings and contact attempts:",
    "",
    evidenceTable(ctx.evidence),
    "",
    `Federal law (${STATUTE}) requires plans to verify and update their provider directory information at least every 90 days.`,
    "",
    "I ask the Department to investigate the accuracy of this plan's provider directory and to require corrective action.",
    "",
    `Submitted by: ${who}`,
  ].join("\n");
}

export function buildEvidenceComplaint(ctx: LetterContext): string {
  const err = validateContext("evidence_complaint", ctx);
  if (err) return err;
  const who = ctx.patientName.trim() || "A plan member (name withheld)";
  const isMA = ctx.planType === "medicare_advantage";
  return [
    ...header(
      ctx,
      isMA ? ["Grievances / Member Services", ...planBlock(ctx)] : [`${stateName(ctx.stateCode)} Medicaid agency`, "Member complaints"],
      `Grievance about an inaccurate provider directory: ${ctx.planName.trim()}`,
    ),
    "To whom it may concern:",
    "",
    `I am a member of ${ctx.planName.trim()}, a ${PLAN_TYPE_TEXT[ctx.planType]}. While looking for mental-health care, I contacted the listings below from the plan's provider directory. They were not reachable, not accepting new patients, or not actually in-network. Each call attempt is listed with its date and time.`,
    "",
    ...rateLine(ctx),
    "Listings and contact attempts:",
    "",
    evidenceTable(ctx.evidence),
    "",
    "I ask that these listings be corrected and that I be helped to find an in-network provider who is accepting new patients.",
    ...(isMA ? ["", `I may also share this record with Medicare (${MEDICARE_LINE}).`] : []),
    "",
    `Submitted by: ${who}`,
  ].join("\n");
}

export const BUILDERS: Record<LetterKind, (ctx: LetterContext) => string> = {
  network_status: buildNetworkStatusRequest,
  cost_sharing: buildCostSharingProtection,
  state_complaint: buildStateComplaint,
  evidence_complaint: buildEvidenceComplaint,
};

export function buildLetter(kind: LetterKind, ctx: LetterContext): string {
  return BUILDERS[kind](ctx);
}
