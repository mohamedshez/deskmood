# Brand

The app and the website share the name, the looks, the stripe, the typeface and the voice. Their layouts differ: the sections below describe the app unless they say otherwise, and [The website](#the-website) describes the site.

## Idea

Paint, not glow. Deskmood takes its form from race cars, ferries and airliners: one flat base colour, a few confident stripes, a number in a circle. It should look like something a signwriter painted on metal.

## App icon

Midnight is the folded orange and coral D on a deep navy glass tile. Use the same artwork on macOS, Windows, Ubuntu and the website, regardless of the selected look. The Mac menu bar uses a monochrome D so the system can tint it. Keep the stripes for wallpaper previews.

The master is [midnight.png](images/midnight.png). Run `node tools/make-icons.mjs` on macOS to rebuild the native icons, tray images and interface assets.

## The stripe

The set of three or four parallel bands is the only decoration. It appears once per screen, large, and it always means "this is the current look". It is drawn by `packages/core/src/wallpaper.ts`, never by hand, so the app, the website and the wallpaper match exactly.

## Colour

A look supplies `base`, `ink` and `stripes`. The interface takes its accent from the current look and keeps everything else neutral.

| Token | Light | Dark |
| --- | --- | --- |
| `paper`, the window | `#F3F4F1` | `#121416` |
| `card`, a surface on the window | `#FFFFFF` | `#1B1E20` |
| `panel`, set into a card | `#E9EBE7` | `#272B2E` |
| `line` | `#D9DCD6` | `#32373A` |
| `ink` | `#16191B` | `#F1F2EF` |
| `muted` | `#5A6166` | `#A3ABB0` |
| `good` / `warn` / `bad` | `#1F7A4D` / `#8F5B00` / `#B3261E` | `#6BCB98` / `#F0B656` / `#FF8A80` |

These are the app's values. The website has its own, below.

Light and dark are equal: the window follows the system until someone picks one in the top bar or in Settings, and nothing is finished until it has been seen in both.

Text on a look colour uses `readableOn(colour)` from core, which guarantees contrast. The site opens in the **Marshal** look.

## Type

One family, **Archivo** (variable, with the width axis), self-hosted through `next/font`.

- Display: weight 800, width 118 to 125, tight leading, sentence case.
- Interface and body: weight 400 to 600, width 100, 15 to 17 px, line length under 68 characters.
- Figures: tabular numerals.

No second typeface, no monospace labels, no all-capitals eyebrow text.

## Layout and shape

- The app is a studio: grouped sidebar, a top bar with search and the light or dark switch, then cards.
- Cards have 14 px corners, controls 8 px. Only switches are pill-shaped.
- Two columns of cards when there is room, one when there is not. No cards inside cards: use `panel` or a line.
- A preview shows the real look, never a mock-up of something the app cannot do.
- No gradients, glass, blur or glow. No drop shadows except on real floating layers.
- Motion is one thing: stripes repaint when the look changes, about 400 ms. Off when the system asks for reduced motion.

## The website

Changed on 2026-12-27. The owner asked for a site with the pacing and restraint of a polished product page: little text, one idea at a time, and a large viewer that shows the product. Before that, the chosen look covered the whole page and headings were extra wide. Only the approach was borrowed. The pictures, words, typeface and icons are ours.

- **Neutral page.** The chosen look paints the stage and tints the accent, and nothing else.
- **The stage** is a large rounded surface with the live drawing of a desktop on it. The drawing shows only what the app can do.
- **Sections** alternate white and very light grey, with 80 to 144 px of space above and below, one centred heading and at most one sentence under it.
- **Shape.** Cards and the stage have 28 px corners, 20 on phones. Buttons and options are pills at least 44 px high. Swatches are round.
- **One filled button per view:** Download. The floating bar keeps its own, so it is always in reach.
- **Type.** Archivo at normal width, weight 640 for headings, with slightly tight letter spacing. Headline 40 to 80 px, section heading 32 to 52, lead 19 to 22, body 17.
- **Motion** happens only when something changes: 400 to 560 ms, ease-out. A new look is painted across the stage from the left. No movement when the system asks for reduced motion.
- **Blur** is allowed on the floating bar only, and it turns solid when the system asks for less transparency.
- No decorative gradients, glow or fake 3D.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `paper` | `#FFFFFF` | `#0D0E0F` | The page |
| `panel` | `#F5F5F6` | `#17191B` | A grey section, or a card on the page |
| `fill` | `#E9E9EC` | `#26282B` | Something set into grey, a grey pill |
| `line` / `edge` | `#DCDDE0` / `#85888E` | `#303337` / `#74787E` | Thin rule / outline of a control (3:1) |
| `ink` / `muted` | `#121416` / `#5C6066` | `#F3F3F4` / `#A6AAB0` | Words |
| `accent`, `on-accent` | from the look | from the look | Filled shapes, and words on them |

The values are in `apps/web/app/globals.css`, the shared parts in `apps/web/components/ui`.

## Voice

Short, plain and specific. Say what a control does. Name limits honestly. Sentence case. No exclamation marks, no hype, no emoji.
