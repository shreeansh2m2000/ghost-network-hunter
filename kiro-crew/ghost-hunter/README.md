# Ghost Network Hunter: Kiro Crew app

A Kiro Crew app that brings [Ghost Network Hunter](../../README.md) to your crew. It helps
US patients expose "ghost network" mental-health listings in their insurance directory:
clinicians who can't be reached, aren't taking new patients, or were never in-network.

## What's inside

| Piece | What it does |
|---|---|
| `mcp/ghost-network.mjs` | The Ghost Network MCP server, bundled into one self-contained file (MCP SDK, zod and the app's pure domain code). Tools: `search_providers`, `get_provider`, `derive_status`, `ghost_rate`, `next_business_day`, `draft_letter`. Resource: `ghost-network://legal-facts` (served from `mcp/legal-facts.md`). |
| `agents/ghost-hunter.json` | The main companion. Suggests clinicians from the NPI Registry, gives you a call script, interprets call outcomes with `derive_status`, reports the ghost rate, and drafts letters through `draft_letter` only, always with "information, not legal advice". |
| `agents/follow-up-scheduler.json` | Reads your exported hunt and writes a short "who to call today" list: listings still Haunting or Uncalled, with phone numbers, plus the next business day for a letter reply deadline. |
| `skills/ghost-hunt-playbook` | How to call a listing, what to ask, how to log the outcome, and when a listing becomes a Ghost (3 unanswered attempts on at least 2 days). |
| `skills/no-surprises-letters` | Which letter applies to which plan type. § 300gg-115 covers employer and marketplace plans, not Medicare Advantage or Medicaid. |
| Cron `who-to-call-today` | Weekdays at 10:00 (`0 10 * * 1-5`), runs `follow-up-scheduler`. **Ships paused**; resume it in the Crew scheduler if you want it. |

You need Node.js 20 or newer on your `PATH`, because the MCP server runs with `node`.

## Build

From the repository root:

```bash
npm install
npm run build:crew   # writes kiro-crew/ghost-hunter/mcp/ghost-network.mjs and mcp/legal-facts.md
```

The bundle is committed, so you only need to rebuild after changing `mcp/` or `src/domain/`.

## Install

With the Kiro Crew gateway running (desktop app, or `kirocrew gateway`):

```bash
curl -X POST http://localhost:5476/api/apps/install \
  -H 'Content-Type: application/json' \
  -d '{"source": "/absolute/path/to/ghost-network-hunter/kiro-crew/ghost-hunter"}'

curl -X POST http://localhost:5476/api/apps/ghost-hunter/enable
```

These routes are owner-only. If the gateway answers `Token required`, run `kirocrew token`
and send the token from the URL it prints. Or use the dashboard: **App Store → Install from
local path**, choose this folder, then enable it. The CLI also works:
`kirocrew app install <path>` then `kirocrew app enable ghost-hunter`.

Then open a chat with the **ghost-hunter** agent, for example:
*"I have an Acme Gold PPO through my employer in Denver, CO. Find me some psychologists to call."*

## Give the scheduler your hunt

The web app keeps your hunt in your browser. To let `follow-up-scheduler` see it:

1. Open the web app and click **Export hunt** in the footer. It downloads
   `ghost-hunt-YYYY-MM-DD.json`.
2. Move that file into the app's data folder:
   - Windows: `%USERPROFILE%\.kiro\crew\apps\ghost-hunter\data\`
   - macOS / Linux: `~/.kiro/crew/apps/ghost-hunter/data/`
   - If you set `KIROCREW_HOME`, it's `$KIROCREW_HOME/apps/ghost-hunter/data/`.
3. Ask the `follow-up-scheduler` agent "who should I call today?", or resume the
   `who-to-call-today` cron.

The scheduler reads the newest `*.json` file in that folder. It never changes the file.
Export again after each calling session so the list stays current.

## Privacy

- Your hunt (names, plan details, call notes) stays on your machine: in your browser, and
  in the data folder if you copy an export there.
- The only data that leaves your machine is NPI search terms (specialty, state, city, ZIP,
  last name, or an NPI number), sent to the public CMS NPPES NPI Registry by
  `search_providers` and `get_provider`.
- Letters are built locally from fixed templates. This app provides information, not
  legal advice.

## Assumptions and notes

- **MCP server path.** Manifest `mcpServers` entries are not rewritten relative to the app
  root, and the server starts in the chat session's working directory. So the
  `ghost-network` entry runs `node -e` with a short loader. The loader finds the bundle at
  `$KIROCREW_HOME/apps/ghost-hunter/mcp/ghost-network.mjs`, or at
  `~/.kiro/crew/apps/ghost-hunter/mcp/ghost-network.mjs` when `KIROCREW_HOME` is unset.
  That is where Crew copies installed apps.
- **Tool references.** Crew registers an app's server as `<app>:<server>`, so the agents
  reference `@ghost-hunter:ghost-network`.
- **Data folder.** `follow-up-scheduler` uses the `{APP_DATA}` agent-template placeholder,
  which the gateway fills in with `<data home>/apps/ghost-hunter/data`.
- **Unattended runs.** The scheduler pre-approves only `fs_read`, `glob`, `derive_status`
  and `next_business_day`. If your tool-trust settings still require approval, the cron
  run may stop at the first tool call. Run it in a chat once to approve those tools.
