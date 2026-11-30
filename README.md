# Backgammon board — parametric designer

A small browser tool for designing a wooden backgammon case: two dovetailed trays with bear-off
trays, cylinder hinges (Einbohrscharniere), and a solid-wood bottom held by interlocking table-saw
grooves (or a stepped lap). The points are cut out of the ground felt, so the bottom shows through (or is inlaid with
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
| `src/viewer.js` | three.js scene: walls with real dovetails and the bottom joint (grooves or stepped lap), bottom panel with its edge profile, felt, points, hinges, checkers; lid animation, exploded view and section cut |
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
  box (default) or in each open half. Wall height = felt-to-rim depth + felt + joint height
  (2k for the grooves, k for the stepped lap).
- **Bottom joint** (setting *Bottom joint → Joint*). The bottom is solid wood; its edge sits r1 in
  from the outside and the walls stand r2 above the table → the reveal. s is the clearance that takes
  the bottom's seasonal swelling (checked). Panel size = outer size − 2 r1.
  - **interlocking grooves, one saw setup:** fence k (kerf) from the blade, blade height
    g = t − r1 + s for walls and bottom. The wall's lip and the bottom's tongue hook over t − r1,
    which leaves only r1 − s of wall outside the groove. Panel thickness = r2 + 2k.
  - **stepped lap — two latches, one k:** each part gets one k-high step, cut in one pass with a
    sacrificial fence touching the blade. The walls sit on the bottom's r2 lip (wall latch a) and
    the bottom reaches under the walls (bottom latch b), with a + s + b = t − r1. Blade heights:
    walls b + s, bottom a + s — equal latches (the default) need only one. Panel thickness = r2 + k.
    Nothing hooks, so the bottom goes in from below after the glue-up and is glued only in the middle
    of its short ends (optionally screwed through slots along the long sides).
- **Dovetails:** laid out on the outside face from the bottom edge: bottom half-pin, tails and pins,
  top half-pin. The bottom half-pin must be ≥ the joint height + 1 (2k + 1 for the grooves, k + 1 for
  the lap) so the through-cut runs out inside it.
- **Bar:** the two hinge walls plus an optional strip glued inside each one; the strip also gives
  the hinge bores more wood.

## Things to verify before building

- **Hinge geometry** (bore depth, distance from the outside face) — the defaults are placeholders
  for a Ø10 mm 180° cylinder hinge. Enter the values from your hinge's datasheet.
- **Checker thickness** — measure your set; it drives the box depth.
- **Saw kerf** — measure your blade; it drives the bottom joint.
