# Requirements: The Hunt (call log) and the Haunting Scorecard

## Introduction
The hunt is the user's evidence trail. Each provider in the hunt has a list of timestamped call attempts. The provider's status (Alive / Ghost / Phantom / Imposter / Uncalled / Haunting) is **derived** from those attempts, never set by hand. This keeps the evidence and the verdict consistent.

## Glossary
- **Attempt:** one contact try, recorded as `{ id, at (ISO), outcome, note }`.
- **Outcome:** one of `no_answer`, `disconnected` (dead or wrong number), `not_accepting`, `out_of_network`, `in_network_accepting`, `voicemail_left`.
- **Ghost threshold (k):** the number of unanswered attempts, on at least 2 different calendar days, needed before a provider counts as a Ghost. The default is k = 3.

## Requirement 1: Recording attempts
1. WHEN the user logs an outcome for a provider THEN the system SHALL append an attempt with the current timestamp and an optional note (≤ 500 characters).
2. The user SHALL be able to undo the most recent attempt for 10 seconds after logging it. After that, the user SHALL be able to delete any attempt from the attempt history.
3. Attempts SHALL be persisted on the device (localStorage) and survive a reload.
4. The UI SHALL show a "Call" link (`tel:`) when a phone number exists.

## Requirement 2: Status derivation
1. IF any attempt is `in_network_accepting` THEN status SHALL be **Alive**. The latest decisive outcome wins; decisive outcomes are those other than `no_answer` and `voicemail_left`.
2. IF the latest decisive outcome is `disconnected` THEN status SHALL be **Ghost**.
3. IF the latest decisive outcome is `not_accepting` THEN status SHALL be **Phantom**.
4. IF the latest decisive outcome is `out_of_network` THEN status SHALL be **Imposter**.
5. IF there is no decisive outcome and there are ≥ k unanswered attempts (`no_answer` or `voicemail_left`) spanning ≥ 2 distinct calendar days THEN status SHALL be **Ghost**.
6. IF there is no decisive outcome and fewer than k unanswered attempts, or they all fall on one day THEN status SHALL be **Haunting** (still being investigated).
7. IF there are no attempts THEN status SHALL be **Uncalled**.

## Requirement 3: Hunt list UI
1. The hunt list SHALL group or filter providers by status and show counts per status.
2. Each card SHALL show the costume for its status (see the design-system steering), plus a text label.
3. The user SHALL be able to remove a provider from the hunt, with a confirmation step.
4. The user SHALL be able to enter their plan name and plan type (Employer / Marketplace / Medicare Advantage / Medicaid / Not sure) once for the whole hunt.

## Requirement 4: Scorecard
1. The ghost rate SHALL be ρ = (Ghost + Phantom + Imposter) / (Ghost + Phantom + Imposter + Alive). Uncalled and Haunting providers are excluded.
2. IF the denominator is 0 THEN the scorecard SHALL show "Not enough calls yet" instead of a number.
3. The scorecard SHALL show the haunted-house facade, with one lit window per Alive provider and one dark window per ghost-type provider, plus a text summary such as "7 of 9 listings were ghosts (78%)".
4. The scorecard SHALL be printable (print stylesheet) and SHALL offer "Copy summary" as plain text.
5. The scorecard SHALL compare the user's rate with the Senate Finance secret-shopper finding (80%, Medicare Advantage directories) and label the source.

## Requirement 5: Data control
1. The user SHALL be able to export the full hunt as JSON and import it again.
2. The user SHALL be able to delete all data, with a confirmation step.
