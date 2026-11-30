---
inclusion: always
---

# Ghost Network Hunter — Project Structure

## Folder layout

```
/
├── api/
│   └── npi.ts                  # Vercel serverless proxy for NPPES NPI Registry
├── src/
│   ├── main.tsx                # App entry point
│   ├── App.tsx                 # Root component, routing
│   ├── features/
│   │   ├── summon/             # NPI search: form, results list, add-to-hunt action
│   │   ├── hunt/               # Call log: provider cards, status tagging, attempt notes
│   │   ├── scorecard/          # Ghost-rate meter, share/print
│   │   └── letters/            # Letter selection, template rendering, copy/download/print
│   ├── components/
│   │   └── ui/                 # Shared presentational primitives (Button, Badge, Modal…)
│   ├── lib/
│   │   ├── store.ts            # Zustand store + localStorage persist config
│   │   ├── npi.ts              # Typed fetch wrapper around /api/npi
│   │   └── utils.ts            # Generic helpers (dates, formatting)
│   └── domain/                 # Pure functions — no React, no I/O, no side effects
│       ├── status.ts           # Status transitions and scoring logic
│       ├── scorecard.ts        # Ghost-rate calculations
│       └── letters/            # Letter template builders (one file per letter type)
├── tests/
│   └── e2e/                    # Playwright specs
└── src/**/*.test.ts            # Vitest unit + fast-check property tests co-located
```

## Naming conventions
- **Files:** `kebab-case.ts` / `PascalCase.tsx` for React components.
- **Components:** PascalCase, one component per file, filename matches export name.
- **Hooks:** `use` prefix, `camelCase` (`useHuntStore`, `useNpiSearch`).
- **Domain functions:** `camelCase`, named for what they compute (`calcGhostRate`, `buildComplaintLetter`).
- **Types / interfaces:** PascalCase (`Provider`, `HuntEntry`, `LetterContext`).
- **Zustand slices:** co-located with the feature that owns them; barrel-imported into `lib/store.ts`.

## Domain layer rules (`src/domain/`)
- Zero imports from React, Zustand, or any browser API.
- All inputs and outputs are plain TypeScript values — no `Date.now()` calls; pass timestamps as arguments so functions are deterministic and testable.
- Every exported function in `domain/` must have a Vitest test with at least one fast-check property test.
- Letter builders receive a fully-typed `LetterContext` object and return a plain string; they never read from the store directly.

## Feature ownership
| Feature | Owns | Depends on |
|---------|------|------------|
| `summon` | NPI search state | `lib/npi.ts`, `domain/` |
| `hunt` | HuntEntry CRUD, status tagging | `lib/store.ts`, `domain/status.ts` |
| `scorecard` | Computed ghost-rate display | `domain/scorecard.ts`, hunt store |
| `letters` | Letter selection + rendering UI | `domain/letters/`, hunt store |

## Co-location rule
Tests live next to the code they test (`status.test.ts` beside `status.ts`). Only Playwright e2e specs go under `tests/e2e/`.
