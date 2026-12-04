# Backgammon board — parametric designer

A small browser tool for designing a wooden backgammon case: two dovetailed trays with bear-off
trays, cylinder hinges (Einbohrscharniere), and a solid-wood bottom floating in a routed groove.
One piece of felt is glued onto the whole bottom before the glue-up and goes into the groove with it;
the bar strip and the tray dividers stand on it, the dividers in routed slots. The points are cut out of the felt, so the bottom shows through (or is
inlaid with felt); a 1:1 SVG felt template can be downloaded from the Drawings tab. Frame and bottom
can be different woods (colours under *Material & look*).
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
| `src/viewer.js` | three.js scene: walls with real dovetails, the bottom groove and the divider slots, the floating bottom, felt, points, slotted dividers, hinges, checkers; lid animation, exploded view and section cut |
| `src/drawings.js` | Dimensioned SVG drawings: bottom groove detail, inside faces with the groove and slot layout, dovetail layout, router templates, closed section, top view; 1:1 laser files (felt, router templates) |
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
  box (default) or in each open half. Wall height = felt-to-rim depth + groove width (bottom
  + felt) + groove offset; the walls stand on the table.
- **Bottom** (group *Bottom & slots (routed)*). A solid-wood panel with the felt glued on edge to
  edge, floating in a groove routed into the inside face of all four walls (straight bit Ø = groove
  width = bottom + felt thickness, fence = groove offset from the bottom edge, bit height = groove
  depth). No glue: s is the clearance at the groove's floor that takes the bottom's seasonal
  swelling (checked), and the bottom must stay ≥ 2 mm in the groove when it has shrunk. Panel size = inner size + 2 × (depth − s).
  The groove runs through in the tail boards (it comes out in the half-pin sockets) and is stopped
  t − depth before the ends in the pin boards, so it stays hidden inside the bottom half-pins.
- **Felt & dividers:** one felt per half, the size of the bottom panel, glued onto it on the bench
  before the glue-up (so the inside of the walls is finished first). Bar strip, tray divider and
  cross dividers stand on it. The divider sits in slots in the end walls, the cross dividers in
  slots in the front wall and in the divider (at most half its thickness deep). Wall slots run from
  the rim down to the felt's top, so the dividers slide in from above after the glue-up.
- **Dovetails:** laid out on the outside face from the bottom edge: bottom half-pin, tails and pins,
  top half-pin. The bottom half-pin must be ≥ groove offset + groove width + 1 so the groove runs
  out inside it. Cut by router (default) the slope is the dovetail bit's angle; by hand it is free.

## Router templates (laser cutter)

Setting *Dovetails → Cut with: router + laser-cut templates* (group *Router templates*). Through
dovetails the Leigh / Keller way, with a hand router and a guide bushing:

- The wall stands **end-up** in the vise. The template lies on its end; the router rides on the
  template and the bit cuts down t + proud into the end.
- **Tail template:** dovetail bit, straight slots: the bit's angle makes the slope. Slot edges sit
  (bushing − bit tip) / 2 outside the flanks at the baseline.
- **Pin template:** straight bit, slots slanted like the tails seen from the end. Slot edges sit
  (bushing − bit) / 2 outside the flanks (measured square to them), plus the fit allowance. Fit
  only goes into this template, so after a test joint you re-cut just this one.
- Each slot is modelled as the region the bit's centre may visit; the hole is that region grown by
  the bushing radius (`roundedHull` in `model.js`), so the bushing can never take the bit past a
  flank. Each slot runs from the air in front of the inside face to 1 mm past the outside face.
- Every plate has two mirrored **stations**: L for wall ends whose bottom edge is on your left
  (standing at the inside face), R for the others; the layout is measured from the bottom edge.
- **Registration:** a fence glued under the plate (tabs in slots) bears on the inside face; a stop
  glued into the fence bears on the wall's bottom edge, below the bit's reach. The fence has a notch
  where the bit passes. A sacrificial support board on the outside face carries the plate and
  backs the exit, so the outside face doesn't tear out.
- **Laser file** (Drawings → Tail / Pin template): 1:1 in mm, red = cut, blue = engrave; plate,
  fence and two stops per template. Holes shrink and outlines grow by half the kerf.
  Without the browser: `node tools/export-laser.mjs [backgammon-params.json | '<link>'] [--out DIR]`
  writes both templates and the felt template (default `laser/`); it refuses while the checks
  report errors.
- **Limits** (checks): a dovetail bit leaves interior pins at least as wide as the bit is at the pin
  board's outside face (Ø19.1 × 7°, t = 14 → 15.7 mm), and the straight bit must fit the tail sockets.
  On a low wall that leaves room for one tail; the checks say how many fit and what wall height more
  tails need. The plates are sized so the whole router base is supported (*Router base Ø*).
- **Bar:** the two hinge walls plus an optional strip glued inside each one; the strip also gives
  the hinge bores more wood.

## Things to verify before building

- **Hinge geometry** (bore depth, distance from the outside face) — the defaults are placeholders
  for a Ø10 mm 180° cylinder hinge. Enter the values from your hinge's datasheet.
- **Checker thickness** — measure your set; it drives the box depth.
- **Bottom + felt vs. groove** — measure your felt (it varies) and plane the bottom so it slides into
  a test groove with a felt scrap on top; router bits often cut slightly over or under their nominal Ø.
- **Router bits, bushing, laser kerf** — measure the dovetail bit's tip Ø, the bushing's outside Ø
  (and that its bore clears the bit), and the laser's kerf on a test square. Rout a test corner in
  offcuts before the real walls.
