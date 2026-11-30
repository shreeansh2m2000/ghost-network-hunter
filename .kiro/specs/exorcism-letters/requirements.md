# Requirements: Exorcism Letters

## Introduction
The app turns the hunt log into ready-to-send letters. Accuracy matters more than flair. Every legal fact comes from `.kiro/steering/legal-and-letters.md`, and the app gives information, not legal advice.

## Requirement 1: Plan-type gate
1. WHEN the user opens Letters without a plan type THEN the system SHALL ask for one first: Employer, Marketplace, Medicare Advantage, Medicaid, or Not sure.
2. IF the plan type is Employer or Marketplace THEN the system SHALL offer:
   - (a) a network-status request;
   - (b) a cost-sharing protection claim;
   - (c) a state insurance department complaint.
3. IF the plan type is Employer THEN the complaint screen SHALL explain that self-funded employer plans may fall outside state authority. It SHALL point to the CMS No Surprises Help Desk (1-800-985-3059).
4. IF the plan type is Medicare Advantage THEN the system SHALL offer only an evidence-log complaint addressed to the plan, with the 1-800-MEDICARE contact, and SHALL NOT cite 42 U.S.C. § 300gg-115.
5. IF the plan type is Medicaid THEN the system SHALL offer only an evidence-log complaint for the state Medicaid agency, and SHALL NOT cite § 300gg-115.
6. IF the plan type is Not sure THEN the system SHALL explain how to find it (insurance card, Summary of Benefits, HR or the marketplace account) and SHALL offer no letter until a type is chosen.

## Requirement 2: Letter content
1. Each letter SHALL be built by a pure function from a `LetterContext`. It SHALL return either a plain-text string or an `ERROR:`-prefixed string naming the missing field.
2. Letter (a) SHALL name the provider (name and NPI), state the date of inquiry, request written confirmation of network status, and cite the 1-business-day response requirement. It SHALL state the computed reply-by date.
3. Letter (b) SHALL state the directory reliance date, the provider, the incorrect status shown, and the request to apply in-network cost-sharing. It SHALL cite § 300gg-115.
4. Letter (c) SHALL include a table of every Ghost, Phantom and Imposter provider, with each attempt's timestamp and outcome, the ghost rate, and the 90-day directory verification requirement. It SHALL request investigation.
5. The evidence-log complaint (Medicare Advantage / Medicaid) SHALL include the same evidence table, without § 300gg-115 citations.
6. Letters SHALL NOT contain any statute text, citation or phone number other than those in the legal steering file.

## Requirement 3: Business days
1. The reply-by date SHALL be the next U.S. business day after the inquiry date. Business days exclude Saturdays, Sundays and federal holidays (observed dates).

## Requirement 4: Letter UI
1. The disclaimer SHALL be visible above every letter preview, before any copy or download action.
2. The user SHALL be able to fill in their name (optional for complaints, so they can redact), the plan address and the reliance date.
3. Actions: Copy letter, Download .txt, Print.
4. The letter preview SHALL render on a paper surface in a readable serif font, with max-width ≈ 65ch.
5. A link SHALL point to the NAIC state insurance department directory (https://content.naic.org/state-insurance-departments).
