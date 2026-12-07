# The Legend of Kratos — Легенда о Кратосе

_From the Ghost of Sparta to the God of War._

An unofficial, non-commercial, bilingual (Russian by default, English) fan encyclopedia and digital museum of the God of War saga. It is a static Next.js site with a cinematic home page, a full chaptered biography, interactive maps of the Nine Realms, relationship and family diagrams, and a 3D weapon museum.

God of War and all related names and characters are trademarks of Sony Interactive Entertainment LLC. This project is not affiliated with Sony or Santa Monica Studio.

## What's inside

| Section | Route | Highlights |
| --- | --- | --- |
| Home | `/` | Animated title over crossfading official 4K game environments, and an "Enter the world" flight into the Saga. Quietly preloads the 3D Blades of Chaos once the page is idle. |
| Saga | `/saga` | Cinematic parallax scenes over official game images. |
| History | `/history` | 15 chapters and 47 events. Each event has what happened, why, who, consequences and the game. Spoiler gate, reading progress and chapter navigation. |
| Timeline | `/timeline` | Story order or release order, filters by era and game, expandable entries. |
| Characters | `/characters`, `/characters/[id]` | 75 profiles: 23 full Greek and 17 full Norse, plus short ones. Game version vs myth, powers, outcome with Kratos, connections, myth artwork. Remembers recently viewed profiles. |
| Relationships | `/relationships` | SVG graph with six line types (parent, marriage, sibling, ally, enemy, killed) and type filters. Hover shows the ties; a click opens the profile. |
| Family tree | `/family` | Blood, marriage and sibling lines, plus a list of where the games depart from myth. |
| Battles | `/battles` | 52 encounters in six groups, each marked killed, defeated, fought or encountered. |
| Weapons | `/weapons` | The Blades of Chaos as a 3D model (two crossed pairs; Sketchfab, CC BY 4.0), official images of the other weapons, and 23 relics. |
| Nine Realms | `/realms`, `/realms/[realm]` | An atlas of all nine realms: pick one on the World Tree or in the tabs and its map opens with zoom, pan, regions and routes. 2018 / Ragnarök toggle, exploration limits and collectible counts per region. |
| Greece | `/greece` | 26 places, each with what the game shows vs what the place really is (real, myth, or invented for the game). |
| Gallery | `/gallery` | Official screenshots, renders and art with filters by era, character, game and type, and a keyboard lightbox. |
| Compare | `/compare` | Greek vs Norse, side by side. |
| Secrets | `/secrets` | 24 entries labelled Confirmed, Developer-confirmed, Mythological reference or Fan theory. |
| Search | `/search`, and Ctrl/⌘ + K anywhere | Searches characters, events, places, realms, weapons, secrets and games in both languages. |

## Accuracy and media rules

- **Canon comes from the games.** Myth is kept in separate "original mythology" fields, and fan theories are labelled as such.
- **Maps are schematics.** Positions on the realm maps are our own layout, not in-game coordinates. Collectibles appear only as per-region counts in a checklist, never as invented markers. Per-region numbers are checked against game totals, and where they don't add up only the total is shown. Completeness is not claimed.
- **Only official images, never AI.** Screenshots, renders and art come from PlayStation, Santa Monica Studio and Steam pages (the source of each is in `src/data/media.ts`); each carries a discreet © line. Images are kept at their native resolution, up to 4K, and never enlarged; the site serves a 960 px, a 1920 px or the full file to each screen (`srcset`). Characters with no official image yet show their emblem instead of an empty card, and no portrait is shared between characters.
- **Sound** is the owner's soundtrack (`public/audio/`). It starts by itself when the browser allows; otherwise an "Enable sound" button appears and the first click or key starts it. It loops, keeps playing across pages, and a pause is remembered.

## Tech

Next.js 16 (App Router, static export), React 19, TypeScript, Tailwind CSS 4, Three.js with React Three Fiber and drei, Motion, and self-hosted fonts (Fontsource, SIL OFL). Content lives in typed bilingual data files in `src/data`. Every string is `{ ru, en }`.

```
src/app/[locale]/…    pages (ru and en are generated at build time)
src/components/…      UI, 3D scenes, maps and diagrams
src/data/…            characters, history, realms, places, weapons, media, secrets
src/lib/…             i18n, metadata, search, browser-state hooks
tests/                data-integrity and helper unit tests (Vitest)
e2e/                  every route in both languages on desktop and mobile, plus interactions (Playwright)
public/media/         bundled official images (WebP: full size up to 4K, -md 1920 px, -sm 960 px)
```

## Commands

```bash
npm install
```

```bash
npm run dev          # http://localhost:3000
```

```bash
npm run check        # typecheck, lint, unit tests and production build
```

```bash
npm run test:e2e     # serves ./out and runs Playwright (build first)
```

```bash
npm start            # serve the static build from ./out on port 3100
```

## One-file version

```bash
npm run build:single
```

This writes `standalone/dist/index.html`: the whole site in one file of about 10 MB, with scripts, styles, fonts and images inside it. Open it with a double-click; no server or internet connection is needed. Pages, both languages, search, maps, the gallery and the 3D models all work. Routes live after `#` (for example `index.html#/en/history/`), so reload and back/forward work.

How it is built (`standalone/`):

- The same pages and components are rendered in the browser. A small in-page router (`router.ts`) and stand-ins for `next/link`, `next/navigation` and `next/dynamic` (`shims/`) take Next.js's place.
- Images are inlined at most 1000 px wide. The download is smaller than the site's, so the gallery shows these copies.
- `node standalone/build.mjs --laptop` writes a private copy, `standalone/dist-laptop/index.html` (about 85 MB), with every image at its native resolution (up to 4K), the 3D model and the soundtrack inside. Keep it to yourself: the soundtrack is not for publishing.

## Deploying

`npm run build` writes a fully static site to `out/`, which can be hosted on any static host. Set `NEXT_PUBLIC_SITE_URL` (for example `https://example.org`) at build time so canonical links, hreflang alternates and `sitemap.xml` use the real domain. The site root (`/`) sends visitors to `/ru/`, or to the language they chose last time.
