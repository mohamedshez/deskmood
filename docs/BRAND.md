# Brand

## Idea

Paint, not glow. Deskmood takes its form from race cars, ferries and airliners: one flat base colour, a few confident stripes, a number in a circle. It should look like something a signwriter painted on metal.

## The stripe

The set of three or four parallel bands is the only decoration. It appears once per screen, large, and it always means "this is the current look". It is drawn by `packages/core/src/wallpaper.ts`, never by hand, so the app, the website and the wallpaper match exactly.

## Colour

A look supplies `base`, `ink` and `stripes`. The interface takes its accent from the current look and keeps everything else neutral.

| Token | Light | Dark |
| --- | --- | --- |
| `paper` | `#FBFBF9` | `#17191B` |
| `panel` | `#F0F1EE` | `#202326` |
| `line` | `#D5D8D3` | `#363B3F` |
| `ink` | `#16191B` | `#F1F2EF` |
| `muted` | `#5A6166` | `#A3ABB0` |
| `good` / `warn` / `bad` | `#1F7A4D` / `#8F5B00` / `#B3261E` | `#6BCB98` / `#F0B656` / `#FF8A80` |

Text on a look colour uses `readableOn(colour)` from core, which guarantees contrast. The site opens in the **Marshal** look.

## Type

One family, **Archivo** (variable, with the width axis), self-hosted through `next/font`.

- Display: weight 800, width 118 to 125, tight leading, sentence case.
- Interface and body: weight 400 to 600, width 100, 15 to 17 px, line length under 68 characters.
- Figures: tabular numerals.

No second typeface, no monospace labels, no all-capitals eyebrow text.

## Layout and shape

- Square corners on painted surfaces, 6 px on controls. No pill-shaped everything.
- Separate with space and a single line before reaching for a box. No cards inside cards.
- No gradients, glass, blur or glow. No drop shadows except on real floating layers.
- Motion is one thing: stripes repaint when the look changes, about 400 ms. Off when the system asks for reduced motion.

## Voice

Short, plain and specific. Say what a control does. Name limits honestly. Sentence case. No exclamation marks, no hype, no emoji.
