---
name: ghost-hunt-playbook
description: How to call a mental-health listing from an insurance directory, what to ask, how to log the outcome, and when a listing becomes a Ghost.
triggers: [ghost, hunt, call, calling, directory, listing, therapist, psychiatrist, psychologist, counselor, in-network, haunting, phantom, imposter, script]
always: false
---

# Ghost hunt playbook

A ghost hunt checks, one phone call at a time, whether the clinicians in an insurance
plan's directory are real, reachable, in-network and taking new patients. Every call is
logged with its date and time, and the status of each listing is derived from that log by
the `derive_status` tool. Never set or guess a status by hand.

## Before calling

1. Have the insurance card ready: the **exact plan name** (not just the insurer), the
   member ID, and the plan type (employer, marketplace, Medicare Advantage, Medicaid).
2. Pick listings that appear in the insurer's online directory. `search_providers`
   (NPPES NPI Registry) shows who is licensed, not who is in-network, so it is a
   starting list to compare with the directory.
3. Note each listing's phone number as printed in the directory.

## Call script

> Hi, I'm looking for a new [therapist / psychiatrist] and found [clinician name] in my
> insurance directory. I have a few quick questions.
>
> 1. Is [clinician name] **in-network for [exact plan name]**? (Name the exact plan,
>    for example "Acme Gold PPO 2026 through my employer", not just "Acme".)
> 2. Are they **accepting new patients** right now?
> 3. What is the **soonest available appointment** for a new patient?

Write down the date, the time, who you spoke to, and the answers.

## Log the outcome

Pick exactly one outcome per attempt:

| What happened | Outcome |
|---|---|
| It rang and nobody picked up | `no_answer` |
| You left a voicemail | `voicemail_left` |
| Disconnected, not in service, or the wrong person or practice | `disconnected` |
| Real clinician, but not taking new patients | `not_accepting` |
| They are not in-network for your exact plan | `out_of_network` |
| In-network for your exact plan and accepting new patients | `in_network_accepting` |

Each attempt is `{ id, at, outcome, note }`, where `at` is an ISO 8601 timestamp such as
`2026-12-01T15:30:00Z` and `note` is free text (empty string if none).

## How the status is derived

`derive_status` applies these rules:

- The **latest decisive outcome wins**:
  - `in_network_accepting` → **Alive**
  - `disconnected` → **Ghost**
  - `not_accepting` → **Phantom**
  - `out_of_network` → **Imposter**
- With **no calls** logged, the listing is **Uncalled**.
- With only `no_answer` / `voicemail_left` attempts, the listing is **Haunting** until
  there are **at least 3 unanswered attempts (k = 3) spread over at least 2 different
  days**. Then it becomes a **Ghost**.
  - Three missed calls on the same afternoon are still Haunting. Call again on another day.

## Ghost rate

`ghost_rate` takes every listing's status. Only resolved listings (Alive, Ghost, Phantom,
Imposter) count. Uncalled and Haunting listings are left out. The rate is the share of
resolved listings that were Ghost, Phantom or Imposter.

## Good habits

- Call on different days and at different times (morning and afternoon).
- Keep notes factual: the time, what you heard, and any name.
- Export the hunt from the web app regularly. The export is your evidence.
