---
inclusion: always
---

# Ghost Network Hunter — Tech Stack

## Stack
| Layer | Choice |
|-------|--------|
| Bundler / dev server | Vite |
| UI framework | React 19 (no Pages Router, no App Router — pure client SPA) |
| Language | TypeScript (strict mode, `noUncheckedIndexedAccess: true`) |
| Styling | Tailwind CSS v4 |
| Animation | Framer Motion (respect `prefers-reduced-motion`) |
| State / persistence | Zustand with a `persist` middleware backed by `localStorage` |
| Unit / property tests | Vitest + fast-check (property-based) |
| E2E tests | Playwright |
| Deployment | Vercel (static SPA + serverless function) |

## API proxy
- Upstream: `https://npiregistry.cms.hhs.gov/api/?version=2.1` — no key required, but sends no CORS headers.
- Proxy: `api/npi.ts` — a Vercel serverless function that forwards query params and returns the upstream JSON. It must not log PHI.

## Commands
```
npm run dev      # Vite dev server
npm run build    # Production build
npm run test     # Vitest (--run, single-pass)
npm run e2e      # Playwright
npm run lint     # ESLint + TypeScript check
```

## Hard rules
- **No secrets in source.** API keys (if any are added later) go in Vercel environment variables only.
- **No external analytics.** No tracking scripts, no beacon calls, no third-party fonts loaded at runtime (self-host or use system stack).
- **All health data stays on device.** localStorage / IndexedDB only. The serverless proxy receives NPI search terms (not personal health data) and must not persist them.
- **No accounts, no backend DB.**

## React 19 notes
- Prefer native `ref` prop over `forwardRef` (deprecated in React 19).
- Use `startTransition` / `useTransition` for non-urgent state updates (search results, scorecard recalculation).
- Parallelise independent data fetches with `Promise.all`; avoid sequential `await` chains in the same render path.
- Load heavy components (`LetterPreview`, `Scorecard`) with dynamic import / `React.lazy` + `Suspense`.
- Keep localStorage reads out of render; initialise Zustand store via lazy initialiser to avoid hydration flicker.
