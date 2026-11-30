// Singapore: every legal fact the letters may use. Letters render a fact only when `status` is "verified".
// Verified entries come from .private/research/canada-singapore.md (researched 2026-11-30), where each is marked
// VERIFIED with a quote from the official page in `source`. Quoted words are verbatim from that page.
// Notes:
// - The insurer response times are Life Insurance Association (industry) standards, not law, and are worded so.
// - FIDReC excludes "Commercial Decisions", so the escalation is framed as inaccurate panel information
//   (misrepresentation) and a service lapse.
// - Panels change every year; MOH does not say insurer lists are inaccurate, and no letter claims it does.
import type { LegalFact } from "../types";

const LIA_WHEN_THINGS_GO_WRONG = "https://www.lia.org.sg/consumers/when-things-go-wrong/";
const MOH_ABOUT_IP = "https://www.moh.gov.sg/managing-expenses/schemes-and-subsidies/integrated-shield-plans/about-integrated-shield-plans/";
const MOH_IP_COMPARISON = "https://www.moh.gov.sg/managing-expenses/schemes-and-subsidies/integrated-shield-plans/comparision-of-integrated-shield-plans/";
const MOH_MSHL_BENEFITS = "https://www.moh.gov.sg/managing-expenses/schemes-and-subsidies/medishield-life/medishield-life-benefits/";
const FIDREC_HOME = "https://www.fidrec.com.sg/";
const FIDREC_JURISDICTION = "https://www.fidrec.com.sg/knowledgebase/article/KA-01131";
const FIDREC_FAQ = "https://www.fidrec.com.sg/knowledgebase/article/KA-01013";

export const SG_LEGAL_FACTS: readonly LegalFact[] = [
  // Complaint to the insurer
  {
    id: "panel_context",
    text: 'MOH notes that Integrated Shield Plan policyholders "can enjoy additional benefits like pre-authorisation of claims and lower co-payment when using these providers" on an insurer\'s panel, and that "More details of each insurer\'s main panel and EP can be found on their respective websites."',
    source: MOH_ABOUT_IP,
    status: "verified",
  },
  {
    id: "complaint_response_time",
    text: 'The Life Insurance Association\'s consumer standards state that "The insurer will acknowledge your complaint within two business days" and that "Within 30 business days after the date of receipt of your complaint, the insurer will give you the final response."',
    source: LIA_WHEN_THINGS_GO_WRONG,
    status: "verified",
  },
  // Escalation
  {
    id: "escalation_body_name",
    text: "FIDReC",
    source: FIDREC_HOME,
    status: "verified",
  },
  {
    id: "escalation_body_url",
    text: "https://www.fidrec.com.sg/",
    source: FIDREC_HOME,
    status: "verified",
  },
  {
    id: "escalation_prereq",
    text: 'The insurer has had the opportunity to resolve this with me first, as FIDReC requires: "The financial institution must also have had the opportunity to resolve the dispute with the consumer first."',
    source: FIDREC_JURISDICTION,
    status: "verified",
  },
  {
    id: "ui_escalation_deadline",
    text: 'File in time: "The consumer must file the claim within 6 months of receiving a final reply from the financial institution."',
    source: FIDREC_FAQ,
    status: "verified",
  },
  {
    id: "escalation_scope",
    text: 'I am raising this as a service lapse and as inaccurate information about the insurer\'s panel. MOH notes that FIDReC covers "misrepresentation, service lapses and mis-selling".',
    source: MOH_IP_COMPARISON,
    status: "verified",
  },
  // Mental-health coverage request (context only)
  {
    id: "coverage_context",
    text: 'For context, MediShield Life covers psychiatric inpatient care at "$230 per day", "up to 60 days per policy year", for admissions on or after 1 June 2026.',
    source: MOH_MSHL_BENEFITS,
    status: "verified",
  },
  // Notes for the letters screen (never inside a letter)
  {
    id: "ui_escalation_free",
    text: "Filing a dispute with FIDReC is free of charge.",
    source: FIDREC_HOME,
    status: "verified",
  },
  {
    id: "ui_escalation_limit",
    text: 'FIDReC adjudicates claims up to "S$150,000 per claim" for claims filed on or after 1 July 2024. It does not handle "Commercial Decisions" or pricing, so describe the problem as inaccurate panel information or a service lapse.',
    source: FIDREC_JURISDICTION,
    status: "verified",
  },
  // Pending: the MediShield Life appeal route is UNVERIFIED in the research, so it is never shown.
  {
    id: "scheme_grievance_route",
    text: "Questions about MediShield Life can also be sent to the Central Provident Fund Board.",
    source: "",
    status: "pending",
  },
];
