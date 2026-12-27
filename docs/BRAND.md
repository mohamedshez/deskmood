# Brand

## Idea

Paint, not glow. Deskmood takes its form from race cars, ferries and airliners: one flat base colour, a few confident stripes, a number in a circle. It should look like something a signwriter painted on metal.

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

These are the app's values. The website keeps its own in `apps/web/app/globals.css`.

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

## Voice

Short, plain and specific. Say what a control does. Name limits honestly. Sentence case. No exclamation marks, no hype, no emoji.
