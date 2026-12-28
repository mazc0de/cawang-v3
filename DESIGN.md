---
name: Cawang
description: A payday-to-payday money app. Violet, the one hue the money colours leave free, on open white sheets with very large condensed figures.
colors:
  ink: "#21112f"
  violet: "#4a1d80"
  violet-mid: "#7a45c4"
  lilac: "#d9c7fa"
  lilac-raised: "#c9b2f4"
  tint: "#f3eefa"
  sheet: "#ffffff"
  dock: "#2b1540"
  income: "#147a3a"
  expense: "#bf2f1d"
  transfer: "#2660b0"
  locked: "#855400"
  caution: "#ad4a08"
  coin-gold: "#e9b21a"
typography:
  family: "Archivo Variable (width axis 62-125%)"
  display: "800, width 76%, line-height 0.92-0.98"
  figure: "700, width 78%, tabular"
  section-title: "750, width 84%, 22px"
  body: "400-600, width 100%, 13-17px"
rounded:
  mark: "5px"
  control: "10px"
  dialog: "16px"
  button: "9999px"
---

# Design system: Cawang, "Gajian ke Gajian"

Tokens live in `src/index.css`, light and dark. This file says how to use them.

## The idea

Users are paid once a month and ask one question: does what is left last until payday? The interface
answers with one very large number and one picture, the Cycle strip. Everything else stays quiet.

## Colour

- Green is Income, red is Expense, blue is Transfer, amber is Locked Funds and Safe-Pay. These never
  trade places and never decorate. Violet is the hue they leave free, so it is the brand.
- **Violet** (`primary`): buttons, selection, focus, today, and payday's wall in the strip.
- **Lilac field** (`.shell`): top bar, Dashboard balance, landing hero, sign-in panel, and today in the
  Calendar. Flat, never a gradient. It re-points the shared tokens to inks that hold contrast on lilac.
- **Dock** (`dock`): the phone's floating navigation and the landing's closing band.
- **Gold** (`gold`): the logo's coin and Safe-Pay due dates only.
- Text keeps at least 4.5:1 and input borders and chart marks 3:1, in both themes.

## Type

One family, Archivo, with its width axis doing the display work. Rupiah amounts are long; condensed
figures let them be set very large on a phone.

- `display`: page titles and landing headlines. `figure`: amounts and calendar numerals.
  `section-title`: headings inside a page. Reading text keeps the normal width.
- Every amount renders through `Money`: "Rp" at 0.62em, never under 11px, in regular weight.
- Sentence case everywhere. No letter-spaced capitals. Join facts with commas, not middle dots.

## Layout

- Pages are open sheets. Use `Section`, `Stat` and `EmptyNote` (`src/components/section.tsx`) and
  `list-row` lines. Do not put sections in cards.
- Rows bleed 8px past the text column (`-mx-2` on the list) so hover tints do not touch the text.
- Desktop has a top bar with the seven money and planning screens; setup screens sit in the account
  menu. Phones have the floating bar with the add button in the middle.
- Column: 1200px, gutters 16 / 24 / 40px. `full-bleed` runs a band to the window's edges.

## The Cycle strip

Days gone by stand as tall as what was spent, days to come as tall as the allowance per day, on one
square-root scale. A gold coin marks a Safe-Pay due date. The next payday ends the row as a solid violet
wall. Used on the Dashboard and, with sample money, in the landing hero. Always show its legend.

## Motion

One authored moment: the strip's days rise once on load. Otherwise only responses to an action. All of
it is off under reduced motion.
