// Generic letter builders for every region except the US. Pure functions (kind, ctx, profile) => string.
// Rules:
// - No legal claim is written here. Any statute, rule, time limit, body name, URL or phone number comes from the
//   region's legal-facts.ts, and only if that fact is `verified`. Each fact is an optional, self-contained sentence,
//   so every letter still reads correctly without it.
// - The disclaimer is rendered by the UI, never inside the letter.
import { isValidIsoDate } from "../../business-days";
import { formatTimestamp } from "../../letters/evidence-table";
import { OUTCOME_LABEL, STATUS_LABEL } from "../../status";
import type { Attempt, Provider } from "../../types";
import { validateIntlContext, type IntlEvidenceItem, type IntlLetterContext, type IntlLetterKind, type IntlLetterProfile } from "./context";
import { FACT_IDS, verifiedSentences, verifiedText } from "./facts";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-11-30" -> "30 November 2026". */
export function formatDayMonthYear(iso: string): string {
  if (!isValidIsoDate(iso)) return iso;
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function intlProviderLine(p: Provider): string {
  const name = p.credential ? `${p.name}, ${p.credential}` : p.name;
  const parts = [name, p.specialty];
  if (p.phone) parts.push(`listed phone ${p.phone}`);
  return parts.filter((x) => x.trim() !== "").join(" | ");
}

export function intlAddressLine(p: Provider): string | null {
  if (!p.address) return null;
  const a = p.address;
  const s = [a.line1, a.line2, a.city, [a.state, a.zip].filter((x) => x && x.trim()).join(" ")].filter((x) => x && x.trim()).join(", ");
  return s || null;
}

function attemptLine(a: Attempt, labels?: IntlLetterProfile["outcomeLabels"]): string {
  const note = a.note.trim() ? ` (${a.note.trim().replace(/\s+/g, " ")})` : "";
  return `     - ${formatTimestamp(a.at)}: ${labels?.[a.outcome] ?? OUTCOME_LABEL[a.outcome]}${note}`;
}

/** Plain-text table of every listing and every timestamped attempt. No registry numbers. */
export function intlEvidenceTable(items: readonly IntlEvidenceItem[], labels?: IntlLetterProfile["outcomeLabels"]): string {
  return items
    .map((item, i) => {
      const attempts = [...item.attempts].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
      const addr = intlAddressLine(item.provider);
      return [
        `  ${i + 1}. ${intlProviderLine(item.provider)}`,
        ...(addr ? [`     Listed address: ${addr}`] : []),
        `     Result: ${STATUS_LABEL[item.status]}`,
        ...(attempts.length ? attempts.map((a) => attemptLine(a, labels)) : ["     - No calls logged yet"]),
      ].join("\n");
    })
    .join("\n\n");
}

function dateRange(items: readonly IntlEvidenceItem[]): string | null {
  const times = items.flatMap((i) => i.attempts.map((a) => Date.parse(a.at))).filter(Number.isFinite);
  if (times.length === 0) return null;
  const day = (t: number) => formatDayMonthYear(new Date(t).toISOString().slice(0, 10));
  const lo = day(Math.min(...times));
  const hi = day(Math.max(...times));
  return lo === hi ? lo : `${lo} to ${hi}`;
}

const insurerOf = (ctx: IntlLetterContext, profile: IntlLetterProfile): string => profile.scheme ?? ctx.insurerName.trim();

function referenceLines(ctx: IntlLetterContext, profile: IntlLetterProfile): string[] {
  const out: string[] = [];
  if (ctx.policyNumber?.trim()) out.push(`Policy or member number: ${ctx.policyNumber.trim()}`);
  if (!profile.scheme && ctx.planTypeLabel.trim()) out.push(`Type of cover: ${ctx.planTypeLabel.trim()}`);
  return out;
}

function paragraph(sentences: readonly string[]): string[] {
  return sentences.length ? [sentences.join(" "), ""] : [];
}

function signOff(profile: IntlLetterProfile, name: string): string[] {
  return ["", `${profile.signOff},`, "", name];
}

function evidenceBlock(ctx: IntlLetterContext, profile: IntlLetterProfile): string[] {
  const range = dateRange(ctx.evidence);
  return [
    `Listings from the ${profile.directoryTerm} and my contact attempts${range ? ` (${range})` : ""}:`,
    "",
    intlEvidenceTable(ctx.evidence, profile.outcomeLabels),
    "",
  ];
}

export function buildInsurerComplaint(ctx: IntlLetterContext, profile: IntlLetterProfile): string {
  const err = validateIntlContext("insurer_complaint", ctx, profile);
  if (err) return err;
  const org = insurerOf(ctx, profile);
  const tpa = !profile.scheme && ctx.tpaName?.trim() ? [`Copy to: ${ctx.tpaName.trim()} (third-party administrator)`] : [];
  const facts = verifiedSentences(profile.facts, profile.scheme ? [...FACT_IDS.scheme, ...FACT_IDS.complaint] : FACT_IDS.complaint);
  return [
    formatDayMonthYear(ctx.inquiryDate),
    "",
    `To: ${profile.complaintRecipient}`,
    org,
    ...tpa,
    ...(ctx.placeName.trim() ? [ctx.placeName.trim()] : []),
    "",
    `Re: Complaint about listings in the ${profile.directoryTerm} that could not be used`,
    ...referenceLines(ctx, profile),
    "",
    "To whom it may concern:",
    "",
    `I am covered by ${org}. While looking for mental-health care, I contacted the providers below from the ${profile.directoryTerm}. They could not be reached, were not accepting new patients, or told me they do not accept my cover. I recorded each attempt with its date and time.`,
    "",
    ...evidenceBlock(ctx, profile),
    ...paragraph(facts),
    "I ask you to:",
    "  1. Register this as a formal complaint and send me its reference number.",
    `  2. Check these listings and correct the ${profile.directoryTerm}.`,
    "  3. Tell me in writing which listed providers near me can be reached, accept my cover, and are taking new patients.",
    "",
    "Please reply to me in writing.",
    ...signOff(profile, ctx.patientName.trim()),
  ].join("\n");
}

export function buildEscalation(ctx: IntlLetterContext, profile: IntlLetterProfile): string {
  const err = validateIntlContext("escalation", ctx, profile);
  if (err) return err;
  const org = insurerOf(ctx, profile);
  const bodyName = verifiedText(profile.facts, FACT_IDS.escalationName);
  const bodyUrl = verifiedText(profile.facts, FACT_IDS.escalationUrl);
  const recipient = bodyName ?? profile.escalationFallback;
  const prior = ctx.priorComplaintDate?.trim()
    ? `I complained to ${org} on ${formatDayMonthYear(ctx.priorComplaintDate.trim())}${ctx.priorComplaintRef?.trim() ? ` (reference ${ctx.priorComplaintRef.trim()})` : ""}, and the problem has not been resolved.`
    : `I have raised this with ${org}, and the problem has not been resolved.`;
  return [
    formatDayMonthYear(ctx.inquiryDate),
    "",
    `To: ${recipient.charAt(0).toUpperCase()}${recipient.slice(1)}`,
    ...(bodyUrl ? [bodyUrl] : []),
    "",
    `Re: Unresolved complaint about ${org}: listings in the ${profile.directoryTerm} that could not be used`,
    ...referenceLines(ctx, profile),
    "",
    "To whom it may concern:",
    "",
    `I am asking you to review my complaint about ${org}. ${prior}`,
    "",
    `While looking for mental-health care, I contacted the providers below from the ${profile.directoryTerm}. They could not be reached, were not accepting new patients, or told me they do not accept my cover. I recorded each attempt with its date and time.`,
    "",
    ...evidenceBlock(ctx, profile),
    ...paragraph(verifiedSentences(profile.facts, FACT_IDS.escalation)),
    "I ask you to:",
    "  1. Review this complaint and the evidence above.",
    `  2. Ask ${org} to correct its ${profile.directoryTerm}.`,
    `  3. Ask ${org} to help me find a provider who can be reached, accepts my cover, and is taking new patients.`,
    "",
    "I can send copies of my correspondence with the insurer on request.",
    ...signOff(profile, ctx.patientName.trim()),
  ].join("\n");
}

export function buildParityRequest(ctx: IntlLetterContext, profile: IntlLetterProfile): string {
  const err = validateIntlContext("parity_request", ctx, profile);
  if (err) return err;
  const org = insurerOf(ctx, profile);
  return [
    formatDayMonthYear(ctx.inquiryDate),
    "",
    `To: ${profile.complaintRecipient}`,
    org,
    "",
    "Re: How my policy covers mental-health care",
    ...referenceLines(ctx, profile),
    "",
    "To whom it may concern:",
    "",
    `I am covered by ${org}. I am asking you to confirm in writing how my cover treats care for mental illness, compared with care for physical illness.`,
    "",
    ...paragraph(verifiedSentences(profile.facts, FACT_IDS.parity)),
    "Please tell me in writing:",
    "  1. Which mental-health treatments my cover includes (for example consultations, therapy and hospital care), with any limits, sub-limits or waiting periods.",
    "  2. Whether any of those limits differ from the limits for physical illness, and if so, why.",
    `  3. Which providers in the ${profile.directoryTerm} offer mental-health care, accept my cover, and are taking new patients.`,
    "",
    ...(ctx.evidence.length
      ? [`So far, ${ctx.evidence.length} listing${ctx.evidence.length === 1 ? "" : "s"} I tried could not be used:`, "", intlEvidenceTable(ctx.evidence, profile.outcomeLabels), ""]
      : []),
    "Please reply to me in writing.",
    ...signOff(profile, ctx.patientName.trim()),
  ].join("\n");
}

/** A neutral record: listings, timestamps and outcomes. No legal claims and no facts, in any region. */
export function buildEvidenceLog(ctx: IntlLetterContext, profile: IntlLetterProfile): string {
  const err = validateIntlContext("evidence_log", ctx, profile);
  if (err) return err;
  const org = insurerOf(ctx, profile);
  const range = dateRange(ctx.log);
  const unusable = ctx.log.filter((i) => i.status === "ghost" || i.status === "phantom" || i.status === "imposter").length;
  return [
    `Call log: checking the ${profile.directoryTerm}`,
    "",
    `Prepared: ${formatDayMonthYear(ctx.inquiryDate)}`,
    `Insurer or scheme: ${org}`,
    ...(ctx.planTypeLabel.trim() && !profile.scheme ? [`Type of cover: ${ctx.planTypeLabel.trim()}`] : []),
    ...(ctx.policyNumber?.trim() ? [`Policy or member number: ${ctx.policyNumber.trim()}`] : []),
    ...(ctx.placeName.trim() ? [`Place: ${ctx.placeName.trim()}`] : []),
    ...(ctx.patientName.trim() ? [`Recorded by: ${ctx.patientName.trim()}`] : []),
    ...(range ? [`Calls made: ${range}`] : []),
    `Listings checked: ${ctx.log.length}. Could not be used: ${unusable}.`,
    "",
    intlEvidenceTable(ctx.log, profile.outcomeLabels),
    "",
    "Times are shown in UTC. Each entry was logged at the time of the call.",
  ].join("\n");
}

export const INTL_BUILDERS: Record<IntlLetterKind, (ctx: IntlLetterContext, profile: IntlLetterProfile) => string> = {
  insurer_complaint: buildInsurerComplaint,
  escalation: buildEscalation,
  parity_request: buildParityRequest,
  evidence_log: buildEvidenceLog,
};

export function buildIntlLetter(kind: IntlLetterKind, ctx: IntlLetterContext, profile: IntlLetterProfile): string {
  return INTL_BUILDERS[kind](ctx, profile);
}
