# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Git

- Do not mention Claude in commit messages: no `Co-Authored-By: Claude` trailer and no other attribution lines.

## Commands

```bash
npm run dev      # Start dev server (Vite, default port 5173)
npm run build    # Production build to dist/
npm run preview  # Preview production build
```

No test suite is configured.

## Environment

- `.env` — dev: `VITE_NODE_HOST=http://localhost:3001/`
- `.env.production` — prod: `VITE_NODE_HOST=https://api.jisho.no`

The backend API must be running locally on port 3001 for development.

Stack: Vue 3, Vite 8, vue-router 5, vue-i18n 11 (Composition mode, `legacy: false`), Axios.

## Architecture

This is a Vue 3 SPA for [jisho.no](https://www.jisho.no), a Norwegian–Japanese online dictionary. Deployed as a static site; `public/_redirects` rewrites all paths to `index.html`.

**Server-side search.** `Search.vue` holds the query `q`. On each valid change it pushes `/search/:query`, then calls `GET /search?q=` (debounced 500 ms; stale responses are dropped by comparing against the current `q`) and `GET /suggestions?q=` for "did you mean" suggestions. Results are rendered 30 at a time ("show more" adds 30). Input is lowercased, trimmed and validated against Norwegian letters/digits. If there is no exact headword match, a button posts `POST /request-translation`. Example sentences (`GET /example_sentences/:id`) and conjugations (`POST /conjugations/:id`) are fetched lazily on demand. `POST /visit` is sent on startup.

**API module:** `src/api.js` exports a single Axios instance with `VITE_NODE_HOST` as `baseURL`. It sends an `x-visitor-id` header with a random UUID persisted in `localStorage` (`visitor-id`).

**Data model fields used in templates:**
- `oppslag` — Norwegian headword
- `lemma_id` — unique word ID
- `definisjoner` — array of definitions (`def_id`, `definisjon`, `prioritet`, `source` = `WIKI` | `AI` | `USER`, `ai_approvals`); the source drives attribution notes on the card
- `uttale` — pronunciation array (`transkripsjon`)
- `boy_tabell` — part-of-speech code (`subst`, `verb`, `adj`, `adv`, `det`, `pron`, `uttrykk`, etc.); no conjugation button for `uttrykk`
- `pos` — gender/paradigm array (used to derive `en`/`ei`/`et` prefix for nouns)
- `relatert` — array of related word strings (clipped with a "show more" toggle when long)
- `has_examples` — whether to show the example-sentence button
- `example_sentences` — lazily loaded array of `{no_setning, ja_setning}`, paginated 10 per page

**Routing (`src/router/index.js`):** All routes render `Search.vue`, wrapped in `<keep-alive>` in `App.vue`. Routes: `/` (alias `/search`), `/search/:query`, `/about`, and a catch-all. `/about` sets `showAbout = true`, which renders `About` inline. Note: `/` and `/search/:query` share the name `Search`, so the later one replaces the first and `/` is served by the catch-all (harmless, since every route renders `Search`). Code only reads `$route.params.query` and `$route.path`.

**i18n:** Two locales — `ja` (Japanese, default) and `no` (Norwegian). Locale is persisted in `localStorage` (`locale`). Translation keys are in `src/locales/ja.json` and `src/locales/no.json`. Some translations contain HTML and are rendered with `v-html` (About, FeedbackDialog); keep them static.

**jQuery/Bootstrap dependency:** Bootstrap 4.5 + jQuery 3.5 (slim) + Popper are loaded via CDN in the root `index.html`, alongside Font Awesome 4.7 and Material Design Icons. The collapse behavior for example sentences and conjugations uses `window.$(str).collapse('toggle')` (Bootstrap jQuery plugin), accessed as `window.$` to avoid conflicts with Vue's module system.

**Furigana rendering:** `ResultBox.vue` parses a custom bracket notation (e.g. `漢字[かんじ]`) into HTML `<ruby>` tags via `addFurigana`/`addRuby`, rendered with `v-html`. `addFurigana` HTML-escapes the definition first, because definitions can be user-sourced. Keep that escaping when touching this code.

**Components:**
- `Header.vue` — logo linking to `/search/`
- `Footer.vue` — locale switcher, links to About/Github/Baksida
- `ResultBox.vue` — per-word card: headword, pronunciation, POS/gender, definitions with source notes, related words, lazy example sentences, conjugations, feedback button
- `ConjugationBox.vue` — conjugation table rendered from paradigm data; splits columns for mobile vs desktop
- `FeedbackDialog.vue` — modal overlay for submitting word feedback (`POST /words/:id/feedback`)
- `About.vue` — static about page content (all text via i18n)

**Leftovers:** `public/index.html` is a stale Vue CLI template; Vite uses the root `index.html`, which overwrites it in `dist/`.
