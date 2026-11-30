# Backgammon board — parametric designer

A small browser tool for designing a wooden backgammon case: two dovetailed trays with bear-off
trays, cylinder hinges (Einbohrscharniere), and a solid-wood bottom held by interlocking table-saw
grooves. The points are cut out of the ground felt, so the bottom shows through (or is inlaid with
felt); a 1:1 SVG felt template can be downloaded from the Drawings tab.
Change any dimension and the 3D model, cut list, drawings and build steps update immediately.

## Run

ES modules need a web server (opening `index.html` as a file won't work):

```sh
python3 -m http.server 8765
# → http://localhost:8765
```

three.js is loaded from `cdn.jsdelivr.net`. Without it (or without WebGL), the cut list, drawings
and build steps still work.

## What's in it

| File | Purpose |
|---|---|
| `src/model.js` | **All the logic.** Parameters, derived dimensions, dovetail layout, BOM, checks, Markdown/CSV export. Pure JS, no DOM: `node -e "import('./src/model.js').then(m => console.log(m.compute({})))"` |
| `src/viewer.js` | three.js scene: walls with real dovetails and grooves, bottom panel with tongue/groove, felt, points, hinges, checkers; lid animation, exploded view and section cut |
| `src/drawings.js` | Dimensioned SVG drawings: wall/bottom joint detail, dovetail layout, closed section, top view |
| `src/app.js` | Parameter form, tabs, persistence, export buttons |

Parameters are saved in `localStorage` and in the URL hash (only values that differ from the
defaults), so **Link** gives you a shareable link to a variant. **Save / Load** writes or reads JSON.

## Simulation

The toolbar under the 3D view has a lid slider, an exploded view, a section cut and **Borne off**
sliders (0–15 per colour): with anything borne off, the remaining checkers sit in their home boards and
the borne-off ones go into the tray of the right half: white near, black far. Tray styles (setting
*Bear-off tray, cube & dice*):

- **rack** — compartments of N checkers standing on edge, leaning against small ribs; the lean angle
  follows from the compartment length
- **bay** — open tray with two cross dividers forming a cube & dice bay in the middle
- **open** — no dividers

The doubling cube sits in the middle bay of the right half, the two pairs of dice in the left half.

## How the dimensions are derived

- **Point** pitch = checker Ø + clearance, length = *n* × checker Ø + extra (n = "checkers in a row per point").
  The cut-out is the pitch minus a felt neck, so the ground felt stays one piece.
- **Playing field per half** = 6 points + margins; inner length = 2 points + gap + margins.
  The bear-off tray (divider + tray width) sits on the outer side of each half.
- **Depth:** a stack of *N* checkers (+ clearance) must fit either between the two felts of the closed
  box (default) or in each open half. Wall height = felt-to-rim depth + felt + 2 × kerf.
- **Bottom (interlocking grooves):** one saw setup — fence k (kerf) from the blade, blade height
  g = t − r + s. The bottom is solid wood; s must cover its seasonal swelling (checked). Panel thickness = r + 2k, panel size = outer size − 2r. The wall extends 2k below
  the panel's top face; the panel sits r above the table and r in from the outside → the reveal.
- **Dovetails:** laid out on the outside face from the bottom edge: bottom half-pin, tails and pins,
  top half-pin. The bottom half-pin must be ≥ 2k + 1 so the through-groove runs out inside it.
- **Bar:** the two hinge walls plus an optional strip glued inside each one; the strip also gives
  the hinge bores more wood.

## Things to verify before building

- **Hinge geometry** (bore depth, distance from the outside face) — the defaults are placeholders
  for a Ø10 mm 180° cylinder hinge. Enter the values from your hinge's datasheet.
- **Checker thickness** — measure your set; it drives the box depth.
- **Saw kerf** — measure your blade; it drives the bottom joint.
