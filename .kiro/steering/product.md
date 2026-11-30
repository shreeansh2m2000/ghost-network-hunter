---
inclusion: always
---

# Ghost Network Hunter — Product

## Vision
Give exhausted US adults a calm, private tool to expose ghost networks in their insurance directory, document the evidence, and exercise their legal rights under the No Surprises Act — without adding to their anxiety.

## Target user
A US adult (or parent/caregiver) searching for an in-network therapist or psychiatrist. They are already anxious and worn down. Every interaction must be calm, kind, and competent. The spooky aesthetic is a *costume*, not a mood.

## Problem evidence
- 80 % of mental-health provider listings in a US Senate Finance Committee secret-shopper study were inaccurate or unavailable (120 Medicare Advantage listings).
- Only 22 of 120 were in-network *and* accepting new patients.
- Existing directories (Zocdoc, insurer portals) draw from the same stale data. Nothing helps patients document failures and use their rights.

## Core flow (MVP)
1. **Summon** — search real clinicians via NPPES NPI Registry (proxied through `/api/npi`).
2. **The Hunt** — add providers to a call log; tag each call outcome with a status.
3. **Haunting Scorecard** — visualise the ghost rate as a haunted-house meter; shareable/printable.
4. **Exorcism Letters** — generate pre-filled letters (network-status request, cost-sharing claim, state complaint) from the log.

## Status taxonomy
| Status | Emoji | Meaning |
|--------|-------|---------|
| Alive | 🟢 | Answered, in-network, accepting new patients |
| Ghost | 👻 | Dead/wrong number, or no reply after N attempts |
| Phantom | 🌫️ | Real but not accepting new patients |
| Imposter | 🎭 | Not actually in-network |

## Non-goals
- No backend database, no accounts, no server-side storage.
- Not a referral or booking tool.
- Not legal advice (must disclaim explicitly).
- No dark patterns, no upsell, no ads.

## Tone
Write in second person, sentence case, plain verbs. Be direct about what failed and what to do next. Errors explain the fix; empty states invite action. Never apologise; never be vague. The macabre framing is playful irony — keep it light, never frightening. When a user is mid-hunt and frustrated, the UI speaks like a calm, knowledgeable friend.
