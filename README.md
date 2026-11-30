# Backgammon board — parametric designer

A small browser tool for designing a wooden backgammon case: two dovetailed trays with felt,
cylinder hinges (Einbohrscharniere) and a bottom held by interlocking table-saw grooves.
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

## How the dimensions are derived

- **Point** = checker Ø + clearance wide, *n* × checker Ø + extra long (n = "checkers in a row per point").
- **Playing field per half** = 6 points + margins; inner length = 2 points + gap + margins.
- **Depth:** a stack of *N* checkers (+ clearance) must fit either between the two felts of the closed
  box (default) or in each open half. Wall height = felt-to-rim depth + felt + 2 × kerf.
- **Bottom (interlocking grooves):** one saw setup — fence k (kerf) from the blade, blade height
  g = t − r + s. Panel thickness = r + 2k, panel size = outer size − 2r. The wall extends 2k below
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
