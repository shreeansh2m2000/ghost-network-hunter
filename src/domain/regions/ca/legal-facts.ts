// Canada: every legal fact the letters may use. Letters render a fact only when `status` is "verified".
// Verified entries come from .private/research/canada-singapore.md (researched 2026-11-30), where each is marked
// VERIFIED with a quote from the official page in `source`. Quoted words are verbatim from that page.
// Notes:
// - Canada has no mental-health parity law in force, so no letter claims a parity right. The coverage letter is an
//   access request and may cite the CCIR/CISRO guidance, which is regulators' guidance, not law.
// - OLHI excludes Administrative Services Only (ASO, self-funded) employer plans (Terms of Reference s. 9(f)), so the
//   OLHI facts are only used for insured plans (see ca.ts factFilter).
// - OLHI publishes no filing deadline, so none is stated.
import type { LegalFact } from "../types";

const CCIR_FAIR_TREATMENT = "https://www.ccir-ccrra.org/Documents/View/3450";
const OLHI_HOME = "https://olhi-oap.ca/en/";
const OLHI_PROCESS = "https://olhi-oap.ca/en/complaints/our-process/";
const OLHI_FAQ = "https://olhi-oap.ca/en/complaints/frenquently-asked-questions/";
const OLHI_TOR = "https://www.olhi-oap.ca/wp-content/uploads/2026/05/OLHI_TermsOfReference.pdf";
const LEGISINFO_C280 = "https://www.parl.ca/legisinfo/en/bill/45-1/c-280";

export const CA_LEGAL_FACTS: readonly LegalFact[] = [
  // Complaint to the insurer
  {
    id: "complaint_guidance_info",
    text: 'Canadian insurance regulators expect insurers to provide customers with "accurate, clear, not misleading and sufficient information before, during and after the point of sale" (CCIR/CISRO, Guidance: Conduct of Insurance Business and Fair Treatment of Customers, September 2018, section 2).',
    source: CCIR_FAIR_TREATMENT,
    status: "verified",
  },
  {
    id: "complaint_guidance_correct",
    text: 'The same guidance expects that, where an insurer knows customers are relying on materially inaccurate or misleading information, it will "notify such Customers and correct the information as soon as reasonably practicable" (section 6.7).',
    source: CCIR_FAIR_TREATMENT,
    status: "verified",
  },
  {
    id: "complaint_final_position",
    text: "If you can't resolve this, please give me your final position in writing, so that I can refer the matter to the OmbudService for Life & Health Insurance if needed.",
    source: OLHI_HOME,
    status: "verified",
  },
  // Escalation (insured plans only)
  {
    id: "escalation_body_name",
    text: "OmbudService for Life & Health Insurance (OLHI)",
    source: OLHI_HOME,
    status: "verified",
  },
  {
    id: "escalation_body_url",
    text: "https://olhi-oap.ca/en/",
    source: OLHI_HOME,
    status: "verified",
  },
  {
    id: "escalation_prereq",
    text: 'I have followed the insurer\'s internal complaint process and received its "final position letter", which I can attach. My plan is an insured plan, not an Administrative Services Only (ASO) plan.',
    source: OLHI_PROCESS,
    status: "verified",
  },
  // Mental-health access request (guidance, not law)
  {
    id: "access_guidance",
    text: 'Canadian insurance regulators expect insurers to provide "accurate, clear, not misleading and sufficient information" and to deal with claims and complaints "in a fair and timely manner" (CCIR/CISRO Fair Treatment of Customers guidance, 2018, section 2). This is regulators\' guidance, not a statute.',
    source: CCIR_FAIR_TREATMENT,
    status: "verified",
  },
  // Notes for the letters screen (never inside a letter)
  {
    id: "ui_escalation_final_position",
    text: 'Before OLHI reviews a complaint, you need a "final position letter from your insurer". Ask the insurer for it in writing.',
    source: OLHI_PROCESS,
    status: "verified",
  },
  {
    id: "ui_escalation_free",
    text: "OLHI's services are free for consumers across Canada, in English and French.",
    source: OLHI_HOME,
    status: "verified",
  },
  {
    id: "ui_escalation_nonbinding",
    text: 'OLHI\'s settlement recommendations are not binding: "Our settlement recommendations are voluntary."',
    source: OLHI_FAQ,
    status: "verified",
  },
  {
    id: "ui_escalation_aso",
    text: "OLHI does not review complaints about Administrative Services Only (ASO, self-funded) employer plans (Terms of Reference s. 9(f)). For those, the escalation letter goes to your employer or plan administrator.",
    source: OLHI_TOR,
    status: "verified",
  },
  {
    id: "ui_parity_status",
    text: "Canada has no mental-health parity law in force. Bill C-280, the proposed Mental Health Parity Act, was introduced on 3 June 2026 and remains at first reading. So this letter asks for access; it doesn't claim a legal right to parity.",
    source: LEGISINFO_C280,
    status: "verified",
  },
];
