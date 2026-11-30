// India: every legal fact the letters may use. Letters render a fact only when `status` is "verified".
// Verified entries come from .private/research/india.md (researched 30 Nov 2026), where each is marked VERIFIED
// with a quote from the official primary source in `source`. Quoted words are verbatim from that source.
// Notes:
// - Master Circular on Health Insurance Business: IRDAI/HLT/CIR/PRO/84/5/2024, 29 May 2024 (PRO, not MISC).
// - The Insurance Ombudsman limit is Rs. 50 lakh (G.S.R. 828(E), 9.11.2023, Rule 17(3)(ii)); the old Rs. 30 lakh
//   figure is out of date.
// - The Mental Healthcare Act text is from the Gazette of India copy (indiacode.nic.in was not reachable).
// - The PM-JAY 14555 helpline is only PARTIAL in the research, so it stays pending and is never shown.
// - IRDAI master circulars are reviewed yearly; re-check these facts when a new one is issued.
import type { LegalFact } from "../types";

const GAZETTE_MHCA = "https://egazette.gov.in/WriteReadData/2017/175248.pdf";
const HEALTH_MASTER_CIRCULAR = "https://irdai.gov.in/web/guest/document-detail?documentId=4942918";
const PPI_MASTER_CIRCULAR = "https://irdai.gov.in/web/guest/document-detail?documentId=5625747";
const IRDAI_2018_MHCA_CIRCULAR = "https://irdai.gov.in/document-detail?documentId=388890";
const OMBUDSMAN_RULES = "https://www.cioins.co.in/OmbudsmanRules2017";
const CIO_HOME = "https://www.cioins.co.in/";
const BIMA_BHAROSA_CALL_CENTRE = "https://bimabharosa.irdai.gov.in/Home/CallCenter";
const PMJAY_CGRMS = "https://cgrms.pmjay.gov.in/GRMS/";

export const IN_LEGAL_FACTS: readonly LegalFact[] = [
  // Complaint to the insurer's Grievance Redressal Officer
  {
    id: "network_list_display",
    text: 'IRDAI\'s Master Circular on Health Insurance Business (IRDAI/HLT/CIR/PRO/84/5/2024, Chapter II, A.I(5)) requires insurers to "Display the following prominently on their website", including the list of "hospitals/healthcare service providers with whom they have tie up for cashless claim settlement".',
    source: HEALTH_MASTER_CIRCULAR,
    status: "verified",
  },
  {
    id: "cashless_timeline",
    text: 'Under IRDAI\'s Master Circular on Health Insurance Business (IRDAI/HLT/CIR/PRO/84/5/2024, 29 May 2024), the insurer must decide a cashless authorisation request "immediately but not more than one hour of receipt of request", and must grant final discharge authorisation "within three hours of the receipt of discharge authorization request from the hospital". If there is a delay beyond three hours, any additional amount charged by the hospital "shall be borne by the insurer from shareholder\'s fund".',
    source: HEALTH_MASTER_CIRCULAR,
    status: "verified",
  },
  {
    id: "complaint_response_time",
    text: 'IRDAI\'s Master Circular on Protection of Policyholders\' Interests, 2024 (IRDAI/PP&GR/CIR/MISC/117/9/2024, 5 September 2024) requires the insurer to acknowledge a complaint immediately and to "provide resolution to the complaint within 14 days along with the reasons for not accepting the complaint with specific reference to the relevant terms and conditions of the policy."',
    source: PPI_MASTER_CIRCULAR,
    status: "verified",
  },
  {
    id: "regulator_portal",
    text: "A complaint can also be registered with IRDAI on its Bima Bharosa portal, https://bimabharosa.irdai.gov.in/, or through the IRDAI Grievance Call Centre (toll free 155255 or 1800 4254 732; complaints@irdai.gov.in).",
    source: BIMA_BHAROSA_CALL_CENTRE,
    status: "verified",
  },
  // PM-JAY
  {
    id: "scheme_grievance_route",
    text: "A grievance about Ayushman Bharat PM-JAY can be registered and tracked on the scheme's Central Grievance Redressal Management System, https://cgrms.pmjay.gov.in/GRMS/.",
    source: PMJAY_CGRMS,
    status: "verified",
  },
  {
    id: "ui_complaint_pmjay_helpline",
    text: "The Ayushman helpline is 14555.",
    source: "",
    status: "pending",
  },
  // Escalation to the Insurance Ombudsman
  {
    id: "escalation_body_name",
    text: "Insurance Ombudsman",
    source: CIO_HOME,
    status: "verified",
  },
  {
    id: "escalation_body_url",
    text: "https://cioins.co.in/Complaint/Online",
    source: PPI_MASTER_CIRCULAR,
    status: "verified",
  },
  {
    id: "escalation_prereq",
    text: "Under Rule 14(3) of the Insurance Ombudsman Rules, 2017, a complaint can go to the Insurance Ombudsman after a written complaint to the insurer, if the insurer rejected it, did not reply within one month, or replied in a way the policyholder is not satisfied with. The claim amount must be up to Rs. 50 lakh, and the service is free.",
    source: OMBUDSMAN_RULES,
    status: "verified",
  },
  {
    id: "escalation_time_limit",
    text: "The complaint must be made to the Insurance Ombudsman within one year of the insurer's rejection or unsatisfactory reply, or of the end of one month after the written complaint if the insurer did not reply (Insurance Ombudsman Rules, 2017, Rule 14(3)(b)).",
    source: OMBUDSMAN_RULES,
    status: "verified",
  },
  // Mental-health coverage (parity) request
  {
    id: "parity_law",
    text: 'Section 21(4) of the Mental Healthcare Act, 2017 states: "Every insurer shall make provision for medical insurance for treatment of mental illness on the same basis as is available for treatment of physical illness."',
    source: GAZETTE_MHCA,
    status: "verified",
  },
  {
    id: "parity_circular",
    text: 'IRDAI\'s circular IRDA/HLT/MISC/CIR/128/08/2018 (16 August 2018) directed all insurance companies to comply with Section 21(4) of the Mental Healthcare Act, 2017 "with immediate effect".',
    source: IRDAI_2018_MHCA_CIRCULAR,
    status: "verified",
  },
  {
    id: "parity_master_circular",
    text: 'IRDAI\'s Master Circular on Health Insurance Business (IRDAI/HLT/CIR/PRO/84/5/2024) states: "Insurers shall offer products in accordance with relevant provisions of the following Laws: a) The Mental Healthcare Act, 2017".',
    source: HEALTH_MASTER_CIRCULAR,
    status: "verified",
  },
  // Notes for the letters screen (never inside a letter)
  {
    id: "ui_escalation_free",
    text: '"Insurance Ombudsman/CIO does not charge any fees for grievance redressal."',
    source: CIO_HOME,
    status: "verified",
  },
  {
    id: "ui_escalation_court",
    text: 'The Ombudsman can\'t take a complaint on "the same subject matter on which proceedings are pending before or disposed of by any court or consumer forum or arbitrator" (Rule 14(5)).',
    source: OMBUDSMAN_RULES,
    status: "verified",
  },
  {
    id: "ui_complaint_gro",
    text: "Each insurer publishes its Grievance Redressal Officer's contact details on its website. You can also lodge a complaint with the TPA.",
    source: PPI_MASTER_CIRCULAR,
    status: "pending",
  },
];
