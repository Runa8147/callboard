# Callboard

A tiny call sheet for small film crews. Type in the shoot day, scenes and cast — or paste messy notes and let the helper sort them out — then share a clean, time-ordered sheet that anyone can open on their phone.

No sign-in, no account, no database. Everything is saved in the browser, and shared links carry the whole sheet in the URL.

**Live app:** [runa8147.github.io/callboard](https://runa8147.github.io/callboard/) — static build, so the helper runs with the built-in on-device parser there.
**Source:** [github.com/Runa8147/callboard](https://github.com/Runa8147/callboard)
**With the AI proxy (recommended):** deploy this repo to Netlify (see [Deploy](#deploy)) and add `OPENROUTER_API_KEY`; the same link then uses real AI.

## Screenshots

| Call sheet | Editor | AI helper |
| --- | --- | --- |
| ![Call sheet on a phone](screenshots/01-call-sheet-mobile.png) | ![Editor on a phone](screenshots/02-editor-mobile.png) | ![AI helper preview](screenshots/03-ai-helper-mobile.png) |

| Share dialog | Desktop |
| --- | --- |
| ![Share dialog](screenshots/04-share-dialog-mobile.png) | ![Call sheet on desktop](screenshots/05-call-sheet-desktop.png) |

## What it does

- **A call sheet that reads at a glance.** Production name, date, location and general call sit on one card; every scene and cast call is merged into one timeline, earliest first, with mono times, black call pills and a single orange accent. Scenes and cast at the same time are ordered scenes-first.
- **Edit in place.** Add, change and remove scenes and cast; the timeline re-sorts itself, and every change is saved to `localStorage` straight away. Clearing a filled sheet asks for confirmation first.
- **Opens with a sample.** First visit shows a realistic sample shoot for the upcoming Saturday so the sheet is never empty; `Start blank` clears it.
- **Notes helper.** Paste a scene list or freeform notes in plain text. The helper extracts title, date, location, call time, scenes and cast, shows a time-ordered **row-by-row preview** and only adds rows after you press **Add to sheet**. Existing rows are kept; duplicates are skipped by content; a new scene whose number clashes gets the next free number. The on-device parser handles both tidy lists (`SCENE 1 — Platform at dawn — 08:15`, `Maya Chen as Maya — 07:45`) and simple freeform notes (`Scene1 home`, scenes without times, `mayan 8:00`, `Maya Chen 7:45`, `SCENES`/`CAST` blocks). Untimed rows show as `TBC`; repeated scene numbers are combined unless their times conflict. It is a deterministic **fallback** for static hosts (badged `On-device`) so the feature still works without a backend; with the Netlify proxy, real AI models do the parsing instead.
- **Share without a backend.** **Share** packs the whole sheet into a base64url-encoded snapshot in the URL fragment (`#s1.…`), which is never sent to a server. Anyone who opens it lands on the clean read-only Call Sheet view with Edit hidden and only **Edit a copy** offered, so crew can't accidentally change the shared view or the sheet saved on their own device. There is also Web Share, native copy, and a JSON backup download. If title, date, location or general call are still blank, the Share dialog shows a gentle **non-blocking warning** that crew will see placeholders like "Untitled shoot" — sharing is never blocked. Because a link is a snapshot, a schedule change means sending a fresh link — see [Cut for time / next steps](#cut-for-time--next-steps) for the backend next step.
- **Print / PDF.** A dedicated print stylesheet prints just the sheet — from the call sheet view or straight from the editor — in a clean A4/Times-friendly layout.
- **Installable PWA.** Installable on Android/desktop and Add-to-Home-Screen on iOS, with an offline app shell via a precaching service worker (`vite-plugin-pwa`), maskable icons and an install button in the Share dialog when the browser offers it.
- **Swiss/editorial mobile-first UI.** Warm off-white background, white rounded cards, Inter + JetBrains Mono, a single orange accent, floating black pill navigation, 44px tap targets, reduced-motion support, visible focus styles and a layout that scales from 320px phones to desktop.

## Quick start

```bash
npm install
cp .env.example .env    # add your OpenRouter key here; never commit .env
npm run dev             # http://localhost:5173
```

The Vite dev server mounts the same serverless handler used in production at `/api/ai-parse`, so the AI helper works locally with no extra setup. Without a key it returns `503` and the client falls back to the on-device parser.

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server + local AI proxy + PWA dev service worker |
| `npm run build` | Type-check and build the production bundle to `dist/` |
| `npm run preview` | Serve the production build (useful for checking the installed PWA and offline mode) |
| `npm test` | Vitest + Testing Library suite (57 tests) |
| `npm run typecheck` | TypeScript, no emit |
| `npm run icons` | Regenerate PWA icons and the Open Graph image from `scripts/make-icons.mjs` |
| `npm run shots` | Regenerate `screenshots/*.png` with Playwright (Chromium) |

## AI helper architecture

```
browser ──POST /api/ai-parse──▶ Netlify Function (or Vite dev middleware in dev)
                                  │  holds OPENROUTER_API_KEY, never sent to the client
                                  └──▶ OpenRouter  (free models only, raced, 12s deadline)
```

- `src/lib/ai.ts` calls our own `/api/ai-parse` with `{ text }`. It never sees or sends an API key.
- `netlify/functions/ai-parse.ts` is a standard `Request → Response` handler, reused by Vite in dev through `ssrLoadModule`.
- **Free models only.** Models are raced via `Promise.any` in waves of three (12s deadline each): `OPENROUTER_MODEL` if it is free, then the built-in fallbacks `nvidia/nemotron-3.5-lightning:free`, `nvidia/nemotron-3-ultra-550b-a55b:free`, `nvidia/nemotron-3.5-super-vl:free` and finally `openrouter/free`. Any model ID that doesn't end in `:free` (or is exactly `openrouter/free`) is ignored, even if set in env. Reasoning is capped with `reasoning: { max_tokens: 128 }`: `effort: 'low'` was not enough for some free reasoning models, which burned the whole 1500-token budget on thinking and returned no content. The token cap keeps real AI responses around ~2–4s.
- **Abuse limits.** Method/body validation, 6000-character input cap, and a best-effort in-memory rate limit of 12 requests/minute per IP.
- **Never leaks the key.** The key lives only in the server environment (gitignored `.env` locally, Netlify environment variables in production). The client bundle contains no key and error messages are generic; upstream errors are logged server-side without secrets.
- **Graceful fallback.** If the proxy is missing (GitHub Pages, offline), rate-limited or the model returns nothing usable, `src/lib/parse.ts` parses the notes deterministically on-device and the UI says so.
- **Privacy.** Notes are sent only for parsing and are not stored by the app or the function.

### Deploy

**Netlify (full app, AI helper enabled):** connect the repo or drag the folder in. `netlify.toml` sets the build command (`npm run build`), publish directory (`dist`), functions directory and the `/api/ai-parse` redirect. Add `OPENROUTER_API_KEY` (and optionally `OPENROUTER_MODEL`) in Site configuration → Environment variables, available to builds and functions (not scoped to build only), then redeploy so the function picks it up. If the variable is missing the app still works and falls back to the on-device parser. Keep `.env` out of the repo and any uploaded folder; `SECRETS_SCAN_OMIT_KEYS = "OPENROUTER_API_KEY"` in `netlify.toml` prevents Netlify's scanner from failing the build, since the key is only read server-side and never bundled into `dist`. `public/_headers` adds CSP and other security headers.

**GitHub Pages (static, no key needed):** pushing to `main` runs `.github/workflows/deploy.yml` (tests → build → deploy `dist`). On this host `/api/ai-parse` does not exist, so the helper automatically uses the on-device parser. Relative `base: './'` keeps assets, the manifest and the service worker working from a project subpath.

## Testing

```bash
npm test
```

57 tests across 8 files:

- `time.test.ts` — 12/24h formatting, validation, sorting, ISO-date formatting without timezone drift, upcoming-Saturday sample date.
- `shoot.test.ts` — timeline ordering, scene numbering, untrusted-data normalisation, merge/duplicate/renumber logic.
- `parse.test.ts` — on-device parser for headers, sections, tidy and freeform lines (`Scene1 home`, untimed scenes, `mayan 8:00` cast calls, repeated scene numbers), 12/24h times, several date formats, LLM alias normalisation, JSON extraction.
- `share.test.ts` — share link round-trip including unicode, damaged/oversized fragment rejection.
- `storage.test.ts` — local save round-trip, migration from the old `first-call` storage key, unreadable data.
- `ai.test.ts` — client posts to our proxy with no key in headers, falls back on 503/404/empty/HTML, handles aborts.
- `ai-handler.test.ts` — serverless handler: validation (405/400/413), 503 without key, **paid models rejected**, free-model allowlist, low reasoning, no key leakage, friendly 502 when all models fail.
- `App.test.tsx` — renders the ordered sample sheet, adds a scene through the editor and checks it lands in the right time slot, parses freeform notes on-device with a row preview before adding, builds/copies a share link and closes with Escape, warns when header details are missing, opens shared links read-only and copies them to the editor.

Checked by hand as well: Lighthouse-style PWA install/offline check against `vite preview` (service worker active and controlled, sheet renders offline with the network disabled), AI proxy called end-to-end through the Vite dev middleware with real OpenRouter free models, and the print stylesheet inspected via the generated PDF.

## Design notes

- Mobile-first at 390px with a 320px floor; desktop caps the sheet column at a comfortable reading width and hides the floating bottom pill.
- The timeline is a single ordered list, so screen readers and keyboard users get the same order as the visual layout; every edit control has a label.
- Share, Escape-to-close and focus management are implemented in the dialog; toasts use `role="status"`.
- Icons and the OG card are generated locally by `scripts/make-icons.mjs` (no external image services).

## AI tools used (honest disclosure)

- **Coding agent:** most of the code, tests, copy and these docs were written with **OpenCode** running a coding model (DeepSeek V4.1 Flash) from a product brief, with the UI reference images as design direction. I set the architecture, reviewed output, checked every screenshot, and iterated on the result.
- **Product AI:** the in-app helper uses **OpenRouter free models only** (`nvidia/nemotron-3.5-lightning:free`, `nvidia/nemotron-3-ultra-550b-a55b:free`, `nvidia/nemotron-3.5-super-vl:free`, with `openrouter/free` as the last fallback).
- **What I fixed by hand after testing:**
  - Free reasoning models were blowing past a 9s deadline (13–18s) — capping reasoning (`max_tokens: 128`) and racing free models brought real AI responses to ~2–4s. The original hardcoded `z-ai/glm-5.3:free` / `google/gemma-4-26b-a4b-it:free` pair both started returning upstream 429s, so the fallback list now uses several working free models and spills over to a second wave if the first is rate-limited.
  - `parseDateText('2026-02-30')` rolled over to March via JS `Date` and `Lunch is at 13:00` was mis-read as cast (`is` treated as `as`); both were caught by tests and fixed in `src/lib/parse.ts`.
  - Re-pasting notes after a scene-number clash created duplicates; changed merging to de-duplicate by content and renumber clashing new scenes, covered by a new test.
  - Visual passes on real screenshots: taller AI example + textarea so the parsed-preview shot fits without awkward scroll, and full-page mobile screenshots taken at content height so the fixed bottom pill doesn't sit over the timeline.
  - After testing freeform notes like `Scene1 home / mayan 8:00 / Scene 2 …` on the static link, the on-device parser failed because every line needed a time and a type cue. Rewrote it to accept untimed scene lines, combined repeated scene numbers, infer simple name-and-time cast lines, and added the row preview so its guesses are visible before adding; also added the share warning for missing header fields. Renamed the app to Callboard (with a storage-key migration so sheets saved under the old name survive).
- **Reference images:** used only for look and feel (palette, card shapes, mono times, pill navigation); no assets were copied.

## Cut for time / next steps

**Cut from v1**
- Backend database, live real-time syncing and user authentication, to stay inside the 2–4 hour scope.
- Because the app saves to `localStorage`, edits live only in each person's own browser: a crew member opening the link can't overwrite the producer's sheet (nor anyone else's), and the producer can't push a changed schedule to them without sending a new link. A shared link is a **read-only snapshot** (`#s1.…`) that opens straight to the clean Call Sheet view with Edit hidden; only **Edit a copy** is offered, so nobody can accidentally change the shared view.
- One shoot per browser (no project list) and one day per shoot.
- No native app; printing is via the browser's Print / Save as PDF.
- On the static GitHub Pages link the helper is the on-device parser only; real AI needs the Netlify function (or any host that can run `netlify/functions/ai-parse.ts`).

**Next if I had another day**
1. **Server-backed sheets with capability links (the real fix for "the schedule changed").** Add a small backend such as Supabase with two unguessable URLs per shoot: a **crew read-only link** (`/sheet/<token>` — no sign-in, always pulls the latest version, view/print only) and a **secret producer edit link** (`/edit/<secret-token>` or auth for the AD). Then a call time moving from 06:00 to 07:00 updates live for everyone without resending a link, while crew still can't edit. Keep the URL snapshot and local-first mode as the zero-setup fallback.
2. Crew contact sheet (phone numbers as `tel:` links, nearest hospital/weather notes) for a more complete call sheet.
3. Multiple days / shoot projects, plus export and re-import of JSON backups into the editor.
4. PWA share-target so iOS/Android "Share to Callboard" can receive pasted notes directly.
5. Share the AI fallback chain with more free models and a circuit breaker for 429s; add a lightweight integration test against a mock OpenRouter server.

**One-paragraph submission answer**
> **What I cut:** Backend database, live real-time syncing and user authentication, to stay within the 2–4 hour scope. Because it saves to `localStorage`, edits stay local to each device and can't break anyone else's sheet — but the producer also can't push a changed schedule to the crew; sharing is a read-only URL snapshot, so a schedule change means sending a new link. **What I'd do next:** Add a backend (e.g. Supabase) with separate capability links — a read-only view link for crew (no sign-in, no edit access, always the latest version) and a secret edit link/auth for the producer — so updates reach everyone live without resending a link.

## Time

About **4¾ hours** end to end, including design, implementation, tests, screenshots, docs, deploy and a post-testing pass:

| Phase | Time |
| --- | --- |
| Design direction, scaffolding, data model/parser | ~45 min |
| UI components and stylesheet (mobile + desktop + print) | ~1 h 15 min |
| AI proxy, OpenRouter racing, fallback parser, debugging timeouts | ~45 min |
| Tests, fixes found by tests | ~35 min |
| Icons, PWA/offline check, Playwright screenshots + visual polish | ~30 min |
| README, deploy config, release | ~15 min |
| Post-testing pass: freeform parser, row preview, share warning, Callboard rename | ~40 min |

## Tech

Vite 8, React 19, TypeScript 7, hand-written CSS, `lucide-react`, Fontsource Inter Variable + JetBrains Mono, `vite-plugin-pwa`; Vitest 5 + Testing Library + jsdom, `playwright-core` for icons/screenshots. Netlify Functions (v2, Web-standard Request/Response).

## License

MIT
