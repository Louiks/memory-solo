# Memory (memory-solo)

Original offline single-player "Memory" (pairs matching) card game. Mobile, portrait-first PWA. UI texts in Polish.

## Stack
Vite + React + TypeScript (strict), Vitest + @testing-library/react, ESLint, PWA via vite-plugin-pwa (offline, installable, manifest name "Memory", lang pl).

## Commands
- `npm run dev` - dev server
- `npm test` - vitest (single run); `npm run test:watch`
- `npm run typecheck` - tsc
- `npm run lint` - eslint
- `npm run build` - typecheck + production build (+ service worker)
- `node scripts/make-icons.mjs` - regenerates placeholder PWA PNG icons

## Structure
- `src/game/` - pure domain logic, no React, fully unit-tested
  - `types.ts` difficulties (latwy 6, sredni 8, trudny 10, mistrz 15 pairs), Card
  - `rng.ts` seeded PRNG + shuffle; `deck.ts` createDeck + emoji SYMBOLS
  - `reducer.ts` game state reducer (flip / hideMismatch / restart / finishBotSweep), elapsedMs, `botCertainSweep` (versus: computer cannot fail any more, UI shows a "Pomiń" pill)
  - `layout.ts` scatter layout (positions + rotations)
- `src/features/<name>/` - UI features (play, menu, photos, scores, sound, versus).
- `src/texts.ts` - ALL user-visible Polish strings.
- `src/test/setup.ts` - vitest setup.

## HARD requirement: scattered cards
Cards lie scattered on a table like in real life: random positions with slight random rotation (about +-15 deg). NOT a grid. No card may overlap another enough to hide it (each fully tappable; small gaps OK), all fully inside the visible table area for the current viewport. Layout is recomputed on resize/orientation change while keeping relative placement stable (normalized anchors passed back into `scatterLayout`). If cards do not fit, card size shrinks. Do not replace this with a grid.

## Card sets (Emotikony / Zdjęcia) and game menu
- Menu has a two-way switch Emotikony / Zdjęcia (pref `cardSet` in `memory.photoprefs.v1`). All 5 levels work with both sets; photo games use records/tally keys `zdjecia-<pairs>`. Photo cards are square; the table scrolls when needed (`scatterScrollable`, `followFlips`).
- `src/features/photos/`: `bundle.ts` (unlockBundle, refreshBundle), `vault.ts` (photos.bin crypto), `vaultkey.ts` (derived CryptoKey in IndexedDB `memory-vault-v1`, never the password), `store.ts` (IndexedDB `memory-photos-v1`), `prefs.ts`, `useCardBack.ts` (back `tyl` from the bundle for photos, default Louiks back for emoji), `image.ts`, `zip.ts`, `subset.ts`, `urls.ts`. There is NO import / delete UI any more.
- Zdjęcia while locked shows the inline password field ("Odblokuj"); unlock replaces the stored photos (add new, remove old) and keeps the derived key + bundle SHA-256. On every menu visit (online) photos.bin is revalidated (`cache: no-cache`); a different hash re-imports silently with the stored key; no usable key -> password asked once. `scripts/make-photos-bin.mjs` is deterministic (fixed salt, IV from plaintext hash, fixed zip mtime) so unchanged tiles give a byte-identical bin and the key stays valid across deploys. Devices that already have photos in IndexedDB count as unlocked.
- In-game: one HUD "Menu" button opens `GameMenu` (Wznów grę / Rozdaj ponownie / Menu główne); the clock, mismatch flip-back and bot pause while open (`useGame` `paused`).
- NEVER commit, bundle or deploy photos (owner's are copyrighted, kept in ../memory-solo-private). `.gitignore` blocks *.jpg/*.zip etc. Before merge/deploy check `git ls-files` and `dist/` for images.

## Rules
- Tests first for logic (TDD); UI gets component tests where sensible.
- Commit after each green step (typecheck + lint + test + build green). Single-line Conventional Commits, no co-author trailers.
- Strict TS; no `any`. Polish strings only via `src/texts.ts`.
- Game logic stays pure; timers (mismatch flip-back delay, clock) live in the UI layer.

## Deploy (GitHub Pages)
- Repo: https://github.com/Louiks/memory-solo (public). Live: https://louiks.github.io/memory-solo/
- Vite `base` is `/memory-solo/`; the PWA manifest `start_url`/`scope`/`id` use the same base, so the service worker is scoped to it. Change `BASE` in `vite.config.ts` if the repo is renamed.
- Workflow lives in `ci/deploy.yml` (not yet active: the gh token lacks the `workflow` scope, GitHub rejects pushes touching `.github/workflows`). To activate: `gh auth refresh -s workflow`, then `git mv ci/deploy.yml .github/workflows/deploy.yml`, enable Pages source "GitHub Actions" (`gh api -X PUT repos/Louiks/memory-solo/pages -f build_type=workflow`), push. Workflow: `npm ci`, lint, test, build, `upload-pages-artifact` + `deploy-pages`.
- Interim deploy (current): `npm run deploy:gh` builds and force-pushes `dist` to the `gh-pages` branch; Pages source is that branch.
- Push after every green commit; check with `gh run list` / `gh run watch`.
