<div align="center">

# 👻 Ghost Network Hunter

### Find out which listings in your insurance directory are real.

**[▶ Try it live](https://ghost-network-hunter.vercel.app)** · **[🎬 Watch the 3-minute demo](https://youtu.be/eGEs0KCCaM0)** · **[⚡ One-click demo with sample data](https://ghost-network-hunter.vercel.app/#/hunt?demo=1)**

Kiroween 2026 · **Costume Contest** · MIT licensed · No account needed

[![Watch the Ghost Network Hunter demo on YouTube](docs/video-thumbnail.png)](https://youtu.be/eGEs0KCCaM0)

*▶ Click to watch the demo on YouTube (2:50)*

</div>

---

## 🏆 Hackathon category: Costume Contest

> *"Build any app but show us a haunting user interface that's polished and unforgettable. Bring in spooky design elements that enhance your app's function."*

**Ghost Network Hunter is entered in the Costume Contest.** Its costume isn't decoration: every spooky element carries information.

| Spooky element | What it tells you |
|---|---|
| 👻 A card **fades into a spirit photograph** | That listing is a **Ghost**: a dead number, or no answer across several days |
| 🌫️ **Mist** rolls across a card | A **Phantom**: real, but not accepting new patients |
| 🎭 A crimson **mask** slides on | An **Imposter**: listed as in-network, but isn't |
| 🕯️ A **candle lights** | **Alive**: a clinician you can actually reach |
| 🏚️ The **haunted house's lit windows** | Your reachable clinicians; the dark windows are the ghost rate |
| 🗺️ The **night cartographer's map** | Where real help is, and where the ghosts gather |
| 🔏 A **wax seal** stamps the letter | Your evidence is sealed and ready to send |

The haunting stays **calm and accessible** for anxious users:
- WCAG 2.2 AA;
- every effect switches off under `prefers-reduced-motion`;
- status is never shown by colour or effect alone;
- controls are never covered by an effect.

---

## ⏱️ Judges: the 60-second tour

1. Open the **[one-click demo](https://ghost-network-hunter.vercel.app/#/hunt?demo=1)**, or press **Demo** in the nav on any page. It loads fictional clinicians with a week of logged calls; **Exit demo** brings your own data back. Other regions: [India](https://ghost-network-hunter.vercel.app/#/hunt?demo=1&region=IN) · [Canada](https://ghost-network-hunter.vercel.app/#/hunt?demo=1&region=CA) · [Singapore](https://ghost-network-hunter.vercel.app/#/hunt?demo=1&region=SG).
2. **Hunt:** click **Log a call → Disconnected** on any card and watch it *give up the ghost*. Each card wears its "costume": a faded spirit photo for a **Ghost**, a mist band for a **Phantom**, a crimson mask outline for an **Imposter**. Click **Log a call** on any card and watch its status change.
3. **Scorecard:** a haunted house with one lit window per reachable clinician, and the plan's ghost rate compared with a U.S. Senate study.
4. **Letters:** pick **State complaint** to see every timestamped call turned into a ready-to-send complaint. Switch the plan type to **Medicare Advantage** and the legal citations change, because the law is different.
5. **Map:** open **Map** to see where the ghosts gather.
6. **Import (optional):** Summon → **Import from a directory screenshot** → tick **Demo mode** → **Use the sample image**. The spirits read a fictional directory and match it to real NPI records.
7. **Summon (optional):** search the real federal NPI Registry, for example *Psychologist · CO · Denver*. Or tick **Demo mode** to search offline.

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
| 📸 **Spirit reading** (AI) | **Scan your insurance card** to fill in your plan automatically, or **import a screenshot of your plan's directory**. An AI vision model reads every listing, and the app matches each one to the NPI Registry. You opt in first, the image isn't stored, and it runs server-side only. |
| 🗺️ **Haunted map** | Every listing on a night cartographer's map, wearing its costume: candles where help is real, fading spirits where it isn't. Sort by distance from your ZIP. |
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
<tr>
<td colspan="2"><img src="docs/screenshots/map.png" alt="Haunted map with themed markers"><br><b>The haunted map:</b> candles where help is real, spirits where it isn't.</td>
</tr>
</table>

## 🌍 Works where you are

| Region | Find providers | Letters |
|---|---|---|
| 🇺🇸 **United States** (default) | Live federal NPI Registry | No Surprises Act letters, only for the plans the law covers |
| 🇮🇳 **India** | Manual entry or directory screenshot | Insurer grievance, Insurance Ombudsman / Bima Bharosa, mental-health parity (Mental Healthcare Act 2017) |
| 🇨🇦 **Canada** | Manual entry or screenshot (EAP / counselling lists) | Insurer complaint, then OLHI (insured plans only), plus an access request |
| 🇸🇬 **Singapore** | Manual entry or screenshot (panel lists) | Insurer complaint, then FIDReC, plus an access request |
| 🌍 **Any other country** | Manual entry or screenshot | Generic complaint and escalation letters with your evidence |

Every legal fact lives in a per-region facts file and is marked *verified* (with its official source) or *pending*. **Letters render only verified facts**, and a property test checks it. The app may *suggest* your region from your time zone, but it never switches by itself, and nothing is sent anywhere.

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

- **219 unit and property-based tests** (Vitest + [fast-check](https://fast-check.dev)). Selected properties:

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

- **22 Playwright end-to-end tests** (desktop + mobile), including **axe-core WCAG 2.2 AA scans** of every page, the map, and the demo directory import. Result: **0 serious or critical violations**.
- TypeScript strict mode, with `noUncheckedIndexedAccess`.

## 🎃 Built with Kiro

The [`.kiro/`](.kiro) directory holds the project's full Kiro setup.

| Kiro feature | In this repo |
|---|---|
| **Steering** ([`.kiro/steering`](.kiro/steering)) | `product`, `tech`, `structure` (always included); `design-system` and `accessibility` (included for `*.tsx`/`*.css`); `legal-and-letters` (included for letter code only, pinning the allowed statutory facts) |
| **Spec-driven development** ([`.kiro/specs`](.kiro/specs)) | 8 specs: `summon-provider-search`, `hunt-log-and-scorecard`, `exorcism-letters`, `haunted-shell-ui`, `ghost-network-mcp`, `haunting-moments`, `vision-intake`, `haunted-map`. Each has EARS-style requirements, a design with numbered **correctness properties**, and a task list traced back to the requirements. |
| **Property-based testing** | Every correctness property in the design docs is a fast-check test in `src/domain/**/*.test.ts` |
| **Agent hooks** ([`.kiro/hooks`](.kiro/hooks)) | Property tests on domain edits, proxy tests on API edits, typecheck + tests after each spec task, build on stop, a **legal-accuracy guardian** for letter files, a **costume & accessibility reviewer** for components, and a `PreToolUse` guard that blocks writes to private files |
| **Skills** ([`.kiro/skills`](.kiro/skills)) | Web design guidelines and React best-practice skills |
| **Custom agents** ([`.kiro/agents`](.kiro/agents)) | A crew: `hunt-lead` orchestrates `builder`, `test-warden`, `legal-guardian` and `costume-critic` as sub-agents, with review loops (`NEEDS_CHANGES`), scoped permissions, and deny rules for push, deploy and destructive commands |
| **MCP** ([`mcp/ghost-network`](mcp/ghost-network), [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json)) | Our own MCP server gives any agent the app's abilities: `search_providers`, `get_provider`, `derive_status`, `ghost_rate`, `next_business_day` and `draft_letter` (scope-enforced), plus the `ghost-network://legal-facts` resource. The Kiro agent crew built it from its spec. |
| **Kiro Crew app** ([`kiro-crew/ghost-hunter`](kiro-crew/ghost-hunter)) | Packages a hunt-companion agent, a follow-up scheduler, two skills, the bundled MCP server, and an opt-in weekday "who to call today" cron |
| **Powers** | context7, design-system-scaffold, browserstack, figma, netlify-deployment, image-utils, markdownlint |

## 🛠️ Run it locally

```bash
npm install
npm run dev        # http://localhost:5173 (the dev server also serves the /api/* functions)
npm test           # unit + property-based tests
npm run e2e        # Playwright e2e + axe accessibility scans
npm run build      # production build
npm run mcp        # start the ghost-network MCP server on stdio
npm run build:crew # rebuild the Kiro Crew app's bundled MCP server
```

Requires Node 20+. It deploys to Vercel with no config: a Vite static build plus the serverless functions in `api/`.

### Configuration
| Feature | Needs a key? |
|---|---|
| NPI Registry search, Census geocoding, OpenStreetMap geocoding, map tiles | **No.** Free public services |
| Card scan and directory-screenshot import | An AI vision API key: copy `.env.example` to `.env.local` and fill it in (or set it as a Vercel environment variable). **Without a key, both features still work in Demo mode** with fictional sample images |

No other secrets. Everything else runs on the device.

### Use the MCP server in Kiro
The ghost-network server is registered in [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json). Open this repo in Kiro (IDE or CLI) and it appears in `/mcp`, or in `kiro-cli mcp list`. The tools are `search_providers`, `get_provider`, `derive_status`, `ghost_rate`, `next_business_day` and `draft_letter`.

### Install the Kiro Crew app
With Kiro Crew running:
1. Run `kirocrew app install <path-to-repo>/kiro-crew/ghost-hunter`.
2. Enable it from **Apps** in the Kiro Crew dashboard, which asks you to trust it.

See [`kiro-crew/ghost-hunter/README.md`](kiro-crew/ghost-hunter/README.md).

**Stack:** Vite · React 19 · TypeScript · Tailwind CSS v4 · Framer Motion · Zustand · MapLibre GL · Vitest · fast-check · Playwright · axe-core · Vercel Functions · MCP SDK · AI vision model (server-side) · US Census Geocoder · NPPES NPI Registry

```
src/domain/      pure, deterministic logic (status, scorecard, business days, letters): property-tested
src/features/    summon · hunt · scorecard · letters · shell
src/lib/         store (Zustand + localStorage), NPI client, router, sample hunt
api/npi.ts       whitelisting, non-logging proxy to the NPPES NPI Registry
api/extract.ts   AI vision model (server-side key, consent, rate limit, zod-validated output)
api/geocode.ts   US Census batch geocoder proxy
mcp/             ghost-network MCP server
kiro-crew/       Kiro Crew app
.kiro/           steering · specs · hooks · skills
```

## 🔮 What's next

- Re-geocode button for unmatched addresses
- Calendar (`.ics`) reminders for follow-up calls and reply deadlines
- Spanish translation
- Opt-in, anonymous, aggregated ghost-rate maps by plan
- Plan-specific regulator routing for Medicare Advantage and Medicaid

## 📄 License

[MIT](LICENSE). Provider data comes from the CMS NPPES NPI Registry (public data). Sample clinicians are fictional: their NPIs start with `9`, so they can never match a real NPI.

> *This app provides information, not legal advice.*
