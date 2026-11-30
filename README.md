<div align="center">

# 👻 Ghost Network Hunter

### Find out which listings in your insurance directory are real.

**[▶ Try it live: ghost-network-hunter.vercel.app](https://ghost-network-hunter.vercel.app)**

Kiroween 2026 · **Costume Contest** · MIT licensed · No account needed

![Ghost Network Hunter home page](docs/screenshots/home.png)

</div>

---

## ⏱️ Judges: the 60-second tour

1. Open **[the live app](https://ghost-network-hunter.vercel.app)** and click **Try the sample hunt**. It loads fictional clinicians with a week of logged calls.
2. **Hunt:** each card wears its "costume": a faded spirit photo for a **Ghost**, a mist band for a **Phantom**, a crimson mask outline for an **Imposter**. Click **Log a call** on any card and watch its status change.
3. **Scorecard:** a haunted house with one lit window per reachable clinician, and the plan's ghost rate compared with a U.S. Senate study.
4. **Letters:** pick **State complaint** to see every timestamped call turned into a ready-to-send complaint. Switch the plan type to **Medicare Advantage** and the legal citations change, because the law is different.
5. **Summon (optional):** search the real federal NPI Registry, for example *Psychologist · CO · Denver*. Or tick **Demo mode** to search offline.

---

## 💀 The problem

Health-policy researchers call it a **ghost network**: an insurance plan's provider directory lists therapists and psychiatrists who **can't be reached**, **aren't taking new patients**, or **were never in-network**.

> In a **U.S. Senate Finance Committee secret-shopper study** of Medicare Advantage directories, **80% of 120 mental-health listings were inaccurate or unavailable**. Only **22** were in-network *and* accepting new patients.
> [Source](https://www.managedhealthcareexecutive.com/view/ghost-network-busters)

People looking for mental-health care are often at their lowest point, and they're the ones dialing these lists. One patient wrote on Reddit:

> *"my total is now up to 6 appointments that have been canceled on me… if i get yet another cancellation i fear that i'll just give up."*

Zocdoc, Psychology Today and insurer portals all draw on the same stale data. **Nothing helps patients document the failures and use their legal rights.** Ghost Network Hunter does both.

## 🕯️ What it does

| Step | What happens |
|---|---|
| 🕯️ **Summon** | Search real clinicians in the federal **NPPES NPI Registry**, using mental-health presets (psychiatrist, psychologist, clinical social worker, counselor, marriage & family therapist, psychiatric nurse practitioner). |
| 👻 **Hunt** | Call each listing and tap what happened. Every attempt is timestamped. Each listing's status is **derived from the evidence**, never set by hand. |
| 🏚️ **Scorecard** | A haunted house with one lit window per reachable clinician. Your plan's **ghost rate** $\rho$, compared with the Senate study. Copy or print it. |
| 📜 **Letters** | Network-status request, in-network pricing claim, state complaint, or an evidence complaint. Which ones you get depends on your plan type. Copy, download or print. |

<table>
<tr>
<td width="50%"><img src="docs/screenshots/hunt.png" alt="Hunt page with Ghost, Phantom and Imposter costumes"></td>
<td width="50%"><img src="docs/screenshots/scorecard.png" alt="Haunted house scorecard"></td>
</tr>
<tr>
<td><b>The hunt:</b> every status wears a costume that tells you something.</td>
<td><b>The scorecard:</b> lit windows are clinicians you can actually reach.</td>
</tr>
<tr>
<td><img src="docs/screenshots/letters.png" alt="State complaint letter generated from the call log"></td>
<td align="center"><img src="docs/screenshots/mobile-hunt.png" alt="Mobile view" width="220"></td>
</tr>
<tr>
<td><b>The letters:</b> your call log becomes timestamped evidence.</td>
<td><b>Mobile-first:</b> you'll usually be hunting from your phone.</td>
</tr>
</table>

## 🎭 The costume *is* the interface

This entry is for the Costume Contest, so every spooky element has a job.

| Status | Meaning | Costume |
|---|---|---|
| 🟢 **Alive** | Answered, in-network, accepting new patients | Crisp card with a warm candle glow |
| 👻 **Ghost** | Dead or wrong number, **or** 3+ unanswered calls on 2+ different days | Faded spirit photograph with a double exposure |
| 🌫️ **Phantom** | Real, but not accepting new patients | A band of mist across the card |
| 🎭 **Imposter** | Listed as in-network, but isn't | Crimson dashed mask outline |
| 🕯️ **Still haunting** | No answer yet, keep trying | Dashed border |

Design rules:
- The aesthetic is a Victorian séance ledger: parchment, cabinet cards and spirit photography in a candle-lit study. No generic purple-and-orange Halloween.
- Spooky effects never cover the controls.
- Every status also has a text label, so nothing relies on colour alone.
- All motion respects `prefers-reduced-motion`, and nothing flashes.
- The users are anxious, so action buttons stay literal ("Log a call", "Copy letter").

## ⚖️ Accuracy you can trust

- **The law is applied only where it applies.** The No Surprises Act directory rules ([42 U.S.C. § 300gg-115](https://www.law.cornell.edu/uscode/text/42/300gg-115)) cover employer and marketplace plans:
  - directories verified every **90 days**;
  - network-status replies within **1 business day**;
  - **in-network cost-sharing** if you relied on a wrong listing.

  Medicare Advantage and Medicaid get an evidence complaint without that citation.
- **No invented law.** A legal steering file pins the exact statutory facts, citations and phone numbers the letters may use.
- **Real deadlines.** The reply-by date is computed in **U.S. business days**, skipping weekends and *observed* federal holidays.
- **No false ghosts.** One missed call doesn't brand a clinician. A Ghost needs a dead number, or $k \ge 3$ unanswered attempts spanning at least 2 local calendar days.
- **Plain disclaimer.** *This app provides information, not legal advice.*

## 🔒 Private by design

- **No accounts, no analytics, no tracking.**
- Your hunt lives **only in your browser** (`localStorage`). You can export it, import it, or delete everything in one click.
- `/api/npi` is a tiny proxy. The registry sends no CORS headers, so the browser can't call it directly. The proxy forwards **only whitelisted search fields** and **logs nothing**.

## 🧪 Quality

- **32 unit and property-based tests** (Vitest + [fast-check](https://fast-check.dev)). Selected properties:

  | Property | Guarantees |
  |---|---|
  | Normalising *arbitrary* registry JSON never throws | Weird API data can't crash the app |
  | $0 \le \rho \le 1$, and $\rho$ is monotonic in ghosts and alive | The scorecard math is sound |
  | Status is independent of the order of the call log | Evidence, not input order, decides |
  | Unanswered calls on a single day never create a Ghost | No unfair verdicts |
  | The reply-by date is the *first* business day after the letter date | Deadlines are legally correct |
  | Medicare Advantage and Medicaid letters never contain "300gg-115" | No wrong legal claims |
  | Every logged call's timestamp appears in the complaint | No lost evidence |
  | Export → import round-trips exactly | Your data is safe |

- **16 Playwright end-to-end tests** (desktop + mobile), including **axe-core WCAG 2.2 AA scans** of every page. Result: **0 serious or critical violations**.
- TypeScript strict mode, with `noUncheckedIndexedAccess`.

## 🎃 Built with Kiro

The [`.kiro/`](.kiro) directory holds the project's full Kiro setup.

| Kiro feature | In this repo |
|---|---|
| **Steering** ([`.kiro/steering`](.kiro/steering)) | `product`, `tech`, `structure` (always included); `design-system` and `accessibility` (included for `*.tsx`/`*.css`); `legal-and-letters` (included for letter code only, pinning the allowed statutory facts) |
| **Spec-driven development** ([`.kiro/specs`](.kiro/specs)) | 4 specs: `summon-provider-search`, `hunt-log-and-scorecard`, `exorcism-letters`, `haunted-shell-ui`. Each has EARS-style requirements, a design with numbered **correctness properties**, and a task list traced back to the requirements. |
| **Property-based testing** | Every correctness property in the design docs is a fast-check test in `src/domain/**/*.test.ts` |
| **Agent hooks** ([`.kiro/hooks`](.kiro/hooks)) | Property tests on domain edits, proxy tests on API edits, typecheck + tests after each spec task, build on stop, a **legal-accuracy guardian** for letter files, a **costume & accessibility reviewer** for components, and a `PreToolUse` guard that blocks writes to private files |
| **Skills** ([`.kiro/skills`](.kiro/skills)) | Web design guidelines and React best-practice skills |
| **Powers** | context7, design-system-scaffold, browserstack, figma, netlify-deployment, image-utils, markdownlint |

## 🛠️ Run it locally

```bash
npm install
npm run dev        # http://localhost:5173 (the dev server also serves /api/npi)
npm test           # unit + property-based tests
npm run e2e        # Playwright e2e + axe accessibility scans
npm run build      # production build
```

Requires Node 20+. Deploys to Vercel with no config: a Vite static build plus the `api/npi.ts` serverless function.

**Stack:** Vite · React 19 · TypeScript · Tailwind CSS v4 · Framer Motion · Zustand · Vitest · fast-check · Playwright · axe-core · Vercel Functions

```
src/domain/      pure, deterministic logic (status, scorecard, business days, letters): property-tested
src/features/    summon · hunt · scorecard · letters · shell
src/lib/         store (Zustand + localStorage), NPI client, router, sample hunt
api/npi.ts       whitelisting, non-logging proxy to the NPPES NPI Registry
.kiro/           steering · specs · hooks · skills
```

## 🔮 What's next

- Calendar (`.ics`) reminders for follow-up calls and reply deadlines
- Spanish translation
- Opt-in, anonymous, aggregated ghost-rate maps by plan
- Plan-specific regulator routing for Medicare Advantage and Medicaid

## 📄 License

[MIT](LICENSE). Provider data comes from the CMS NPPES NPI Registry (public data). Sample clinicians are fictional: their NPIs start with `9`, so they can never match a real NPI.

> *This app provides information, not legal advice.*
