# 👻 Ghost Network Hunter

**Find out which listings in your insurance directory are real.**

Health-policy researchers call it a **ghost network**: an insurance plan's provider directory lists therapists and psychiatrists who can't be reached, aren't taking new patients, or were never in-network. In a U.S. Senate Finance Committee secret-shopper study of Medicare Advantage directories, **80% of 120 mental-health listings were inaccurate or unavailable** ([source](https://www.managedhealthcareexecutive.com/view/ghost-network-busters)).

Ghost Network Hunter turns that exhausting search into an evidence trail, and turns the evidence into letters that use your rights.

> Built for **Kiroween 2026**, Costume Contest category. The spooky costume has a job: every effect tells you something about a listing.

## What it does

| Step | What happens |
|---|---|
| 🕯️ **Summon** | Search real clinicians in the federal **NPPES NPI Registry**, using mental-health presets. |
| 👻 **Hunt** | Call each listing and tap the outcome. Every attempt is timestamped. Status is *derived* from the evidence, never set by hand. |
| 🏚️ **Scorecard** | A haunted house where each lit window is a reachable clinician. You get your plan's **ghost rate**, compared with the Senate study. |
| 📜 **Letters** | Network-status request, in-network pricing claim, state complaint, or an evidence complaint. Which ones you get depends on your plan type. |

### The costume is the interface

| Status | Meaning | Costume |
|---|---|---|
| 🟢 **Alive** | Answered, in-network, accepting new patients | Crisp card with a warm candle glow |
| 👻 **Ghost** | Dead or wrong number, or 3+ unanswered calls on 2+ days | Faded spirit photograph with a double exposure |
| 🌫️ **Phantom** | Real, but not accepting new patients | A band of mist across the card |
| 🎭 **Imposter** | Listed as in-network, but isn't | Crimson mask outline |
| 🕯️ **Still haunting** | No answer yet, keep trying | Dashed border |

Every status also has a text label, so nothing depends on colour or effect alone.

## Accuracy and privacy

- **Law:** the letters cite the No Surprises Act provider-directory rules ([42 U.S.C. § 300gg-115](https://www.law.cornell.edu/uscode/text/42/300gg-115)) **only** for employer and marketplace plans. Medicare Advantage and Medicaid get an evidence complaint without that citation, because the statute doesn't cover them.
- **Reply deadline:** computed in **U.S. business days**, skipping weekends and observed federal holidays.
- **Privacy:** no accounts, no analytics. Your hunt lives only in your browser's `localStorage`. You can export it, import it, or delete everything.
- **Search proxy:** `/api/npi` forwards only whitelisted search fields to the public registry and logs nothing.
- **Disclaimer:** *this app provides information, not legal advice.*

## Try it

- **Live:** _coming soon_
- **No setup:** click **Try the sample hunt** on the home page (fictional clinicians), or tick **Demo mode** on the search page to search sample data offline.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173 (the dev server also serves /api/npi)
npm test           # Vitest unit + fast-check property-based tests
npm run e2e        # Playwright end-to-end + axe accessibility scans (desktop + mobile)
npm run build
```

Requires Node 20+. Deploy to Vercel as-is: Vite static build, plus the `api/npi.ts` serverless function.

## How it's built

- **Stack:** Vite · React 19 · TypeScript (strict) · Tailwind CSS v4 · Framer Motion · Zustand · Vitest + fast-check · Playwright + axe-core · Vercel Functions.
- **`src/domain/`:** pure, deterministic logic covered by **property-based tests**. Examples:
  - normalising arbitrary registry JSON never throws;
  - the ghost rate is always in $[0,1]$;
  - the reply-by date is always the first business day after the letter date;
  - Medicare Advantage and Medicaid letters never cite § 300gg-115;
  - every logged call's timestamp appears in the complaint.
- **`.kiro/`:** Kiro steering docs, four feature specs (requirements → design with correctness properties → tasks), agent hooks and skills. See [`.kiro/`](.kiro).

## License

[MIT](LICENSE)
