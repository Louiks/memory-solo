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
  - `reducer.ts` game state reducer (flip / hideMismatch / restart), elapsedMs
  - `layout.ts` scatter layout (positions + rotations)
- `src/features/<name>/` - UI features (currently `play/`: table, cards, game screen). New features (menu, best scores, sound) go here.
- `src/texts.ts` - ALL user-visible Polish strings.
- `src/test/setup.ts` - vitest setup.

## HARD requirement: scattered cards
Cards lie scattered on a table like in real life: random positions with slight random rotation (about +-15 deg). NOT a grid. No card may overlap another enough to hide it (each fully tappable; small gaps OK), all fully inside the visible table area for the current viewport. Layout is recomputed on resize/orientation change while keeping relative placement stable (normalized anchors passed back into `scatterLayout`). If cards do not fit, card size shrinks. Do not replace this with a grid.

## Photo level ("Moje zdjęcia") and scrollable table
- `src/features/photos/`: PhotosScreen (import, grid, pair chips, Graj), SheetDialog ("Arkusz z kartami": rows x cols, trim, rotate, cut-line preview), `store.ts` (IndexedDB `memory-photos-v1`, on-device only), `zip.ts` (fflate), `geometry.ts`, `subset.ts`, `image.ts` (browser canvas helpers, mocked in tests), `urls.ts` (object-URL cache). Photo scores/tally use key `zdjecia-<pairs>`.
- ALL cards are square (`CARD_ASPECT = 1` in layout.ts), like the real ones; photos use `createPhotoDeck`. The table scrolls when cards would be narrower than `MIN_CARD_WIDTH` (`scatterScrollable`); `followFlips` scrolls the bot's flips into view.
- Own card back: `store.ts` getBack/setBack (object store `back`, DB v2), `prefs.ts` (backAll, lastIsPhotos, one-time preselect after first import), `useCardBack`; zip entries named tyl*/back* become the back (`splitBack`). Default back is our own CSS design with "Louiks" (styles.css `.card__back`).
- Menu tile "Moje karty 🔒" (MenuScreen): unlocks photos.bin in place (`photos/bundle.ts` unlockBundle, pref `unlocked`), then selects the tile; Graj starts the photo level directly (`onPlayPhotos`). "Moje zdjęcia" stays for managing photos/back.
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
