# Pill buttons: optical padding and concentric icons

Source: Diego Haz (Ariakit), X post 2026-11-27, https://x.com/diegohaz/status/2126399656791822658
(video, 1:53, silent: no speech, only on-screen code and labels). Follow-up Haz linked in a reply:
https://x.com/diegohaz/status/2117004745047228730 (concentric border radius, 1:02).
Code below marked "on screen" is copied from the video frames, character for character.
Everything else (the derivations, the checks, the ready-to-use CSS, the cases) is worked out here.

## 1. The problem

A pill button is `padding: py px; border-radius: 999px`. The round ends cause two faults:

1. **The text side looks too tight.** The padding `px` is measured from the bounding box. The round
   end cuts away the corners of that box, so the *average* distance from the text to the outline is
   less than `px`. Video, 0:08-0:21: label "Optical space 12, not 16" (px = 16 px, average = 12 px).
2. **The icon side is off-centre.** The icon sits `px` from the box edge, but the end arc is centred
   `pill` (half the height) from the edge. When `px != py` the icon is not concentric with the arc.
   Video label: "Off-center". The fix makes the icon "Concentric", with "8 all around" (py = 8 px).

## 2. The maths

Names (the video's own custom properties):

| Name | Meaning |
|---|---|
| `--py`, `--px` | vertical and horizontal padding |
| `1lh` | the line height; the content row is `1lh` tall |
| `--pill` | half the button height: `py + 0.5lh` (height = `lh + 2·py`) |
| `--r` | the corner radius actually used |
| `--edge` | the extra inline margin a first or last child gets |

### 2a. Icon: concentric with the end arc

With `border-radius: var(--pill)` the end is a half circle of radius `pill`. Its centre is `pill`
from the outer edge, at mid height.

- An icon box of `1lh × 1lh` placed after padding `px` has its centre at `px + lh/2` from the edge.
- The arc centre is at `pill = py + lh/2`.
- To make them the same point, shift the icon by `(py + lh/2) − (px + lh/2) = py − px`.

So the icon's extra margin is `py − px` (negative when `px > py`: the icon moves out toward the
edge). Its distance from the edge is then `px + (py − px) = py`, the same as above and below it.
A round icon of diameter `lh` then has a ring of exactly `pill − lh/2 = py` around it on every side
("8 all around" in the video).

### 2b. Text: give back the area the round end removes

The round end turns each `r × r` corner square into a quarter disc. The area lost at one corner is

    r² − πr²/4 = r² · (1 − π/4)          (1 − π/4 ≈ 0.2146, the "≈ 0.2146" label at 0:02)

One end has two corners (top and bottom) over the full height `2·pill`. The average horizontal
distance lost across that height is

    2 · r²(1 − π/4) / (2 · pill)  =  r² · (1 − π/4) / pill

For a full pill, `r = pill`, so this is `pill · (1 − π/4) ≈ 0.2146 · pill`. The video writes it as
"same area: r × (1 − π/4) = 4" (0:36): a straight band of width `r(1 − π/4)` and height `r` has the
same area as the cut-away corner. Adding that width as margin after the text brings the *average*
optical space back to `px` ("Optical space 16", 0:57).

The `/ pill` form also works when the radius is smaller than a full pill: at `--r: 16px` and
`--r: 5px` (1:07-1:10) the label still reads "Optical space 16", because the correction shrinks
with `r²`.

**Checked here** by integrating the outline numerically (200,000 slices over the height) against the
formula, `pill = 20 px`:

| r | numeric average loss | `r²(1 − π/4)/pill` |
|---|---|---|
| 20 (full pill) | 4.2920 px | 4.2920 px |
| 16 | 2.7469 px | 2.7469 px |
| 5 | 0.2683 px | 0.2683 px |

With 16 px text, `py = 8`, `lh = 24`: `pill = 20`, the correction is 4.29 px, the average optical
space without it is 16 − 4.29 ≈ 11.7 (the video's "12, not 16"), and the text-side padding becomes
20.29 px (the video's "20").

### 2c. Why `--r: 999px` must go

The browser clamps a 999px radius to `pill` when it draws, but `var(--r)` in the formula is still
999px: `999² · 0.2146 / 20 ≈ 10,709 px`. The video shows this at 0:52 ("Optical space 10720, not
16", a measured 10725). So the radius must be the real value: `--r: var(--pill)`.

### 2d. The gap (shown, not explained)

The gap line is on screen from the first frame and never changes:

    gap: max(var(--py), var(--px) - (1lh - 1cap) / 2);

The video does not derive it. A reading that fits the numbers: `(1lh − 1cap)/2` is the empty band
above and below the capital letters, and the gap gives that much back, so the gap between icon and
text is `px` less that band, but never less than `py`. At 16 px Inter (`cap ≈ 0.727em`, `lh = 24`):
`16 − (24 − 11.6)/2 ≈ 9.8`, the video's measured "10".

## 3. The CSS

### 3a. On screen, word for word (final state, 0:57 and 1:32-1:51)

```css
button {
  --py: 0.5em;
  --px: 1em;
  --pill: calc(var(--py) + 0.5lh);
  --r: var(--pill);
  padding: var(--py) var(--px);
  gap: max(var(--py), var(--px) - (1lh - 1cap) / 2);
  border-radius: var(--r);
}

.icon {
  width: 1lh;
  height: 1lh;
  --edge: calc(var(--py) - var(--px));
}

.label {
  --edge: calc(
    var(--r) * (1 - pi / 4) * var(--r) / var(--pill)
  );
}

button > :first-child {
  margin-inline-start: var(--edge);
}
button > :last-child {
  margin-inline-end: var(--edge);
}
```

How the video gets there: it starts from `--r: 999px` and the same padding and gap (0:08). It
first puts `margin-inline-start: calc(var(--py) - var(--px))` on `.icon` (0:23-0:29) and
`margin-inline-end: calc(var(--r) * (1 - pi / 4) * var(--r))` on `.label` (0:44-0:50), then adds
`/ var(--pill)`, sees 10725 px, and replaces 999px with `--pill` (0:39-0:57). At 1:13 it moves the
icon to the right: the hard-coded margins are now on the wrong sides (gap 6, "Off-center"), so it
turns both margins into an `--edge` property and lets `:first-child` / `:last-child` pick the side
(1:17-1:32). Between 0:59 and 1:10 it shows the result holds at `--py: 0.7em` ("11 all around"),
`--px: 1.5em`, `--r: 16px` and `--r: 5px`.

### 3b. Ready to use

The same method, with four additions marked `added`. Each is explained under it.

```css
.pill {
  --py: 0.5em;
  --px: 1em;
  --pill: calc(var(--py) + 0.5lh);
  --r: var(--pill);
  display: inline-flex;            /* added: one row, children centred */
  align-items: center;             /* added */
  padding: var(--py) var(--px);
  gap: max(var(--py), var(--px) - (1lh - 1cap) / 2);
  border-radius: var(--r);
}

.pill .icon {
  flex: none;                      /* added: never squeeze the icon */
  width: 1lh;
  height: 1lh;
  --edge: calc(var(--py) - var(--px));
}

.pill .label {
  --edge: calc(var(--r) * (1 - pi / 4) * var(--r) / var(--pill));
}

/* added: browsers without CSS typed arithmetic (length × length ÷ length) drop the line above.
   For a full pill (--r = --pill) the formula reduces to pill × (1 − π/4). */
@supports not (width: calc(1px * 1px / 1px)) {
  .pill .label { --edge: calc(var(--pill) * (1 - pi / 4)); }
}

.pill > :first-child { margin-inline-start: var(--edge, 0px); }  /* added: 0px fallback */
.pill > :last-child  { margin-inline-end:   var(--edge, 0px); }
```

- `display: inline-flex; align-items: center` is not on screen, but `gap` needs a flex or grid box.
- The `@supports` fallback: `calc(var(--r) * … * var(--r) / var(--pill))` multiplies two lengths.
  That is CSS typed arithmetic, shipped in Chrome 140 (September 2025). Firefox has an open bug for
  it (1827404); Safari's state was not confirmed here. Where it is missing the whole declaration is
  dropped and the text gets no correction, so the fallback keeps the full-pill case right. It is
  exact only when `--r` equals `--pill`; a smaller radius in those browsers gets a correction that is
  too big, so set `--edge` by hand there.
- `var(--edge, 0px)`: a child with no `--edge` of its own (a badge, a count) gets no extra margin.
- Text must be inside an element (`<span class="label">`). A bare text node is not `:first-child`
  and gets no margin.
- `em` and `lh` inside `--py` and `--pill` are worked out on each element that uses them. Keep the
  icon and the label at the button's font size and line height, or the numbers drift.
- Logical properties (`margin-inline-start/end`) make it right-to-left safe with no extra rules.
- Units needed: `lh` (Chrome 109, Firefox 120, Safari 16.4), `cap` (Chrome 118, Firefox 97,
  Safari 17.2), `pi` in `calc()` (all current browsers).

## 4. Applying it to the four kinds of pill

The `:first-child` / `:last-child` rule does the work; you only choose which children exist.

| Pill | Markup | Start side gets | End side gets | Result |
|---|---|---|---|---|
| Icon left | `<button class="pill"><span class="icon">…</span><span class="label">Approve</span></button>` | icon: `py − px` (icon moves out to `py` from the edge) | label: `r²(1−π/4)/pill` | icon concentric, text side optically `px` |
| Icon right | `<button class="pill"><span class="label">Next</span><span class="icon">…</span></button>` | label: `r²(1−π/4)/pill` | icon: `py − px` | mirror of icon left |
| Text only | `<button class="pill"><span class="label">Approve</span></button>` | label: correction | label: correction | both ends optically `px` (the one span is first and last child) |
| Icon only | `<button class="pill" aria-label="Approve"><span class="icon">…</span></button>` | icon: `py − px` | icon: `py − px` | width = `lh + 2·py` = height: a circle, icon centred |

Icon only, checked: content width `lh` + padding `2·px` + margins `2·(py − px)` = `lh + 2·py`, which
is the height, so the button is a perfect circle with no extra rule.

Two icons (icon, label, icon) work the same way: each icon gets `py − px` on its outer side.

## 5. Edge case: a square icon in a pill

From the replies. @Govizlora, replying to the post: "It gets annoying when the icon has sharp corners.
The square here is already smaller than the circle, but its corners still look a bit too close to
the curve of the pill." That post's picture measures: round icon 22 px wide, closest gap 9.0 px; square
icon 20 px wide, closest gap 5.9 px.

The maths, checked against those numbers (`pill = r = 20`):

- A round icon of diameter `d`, concentric: gap = `r − d/2` = 20 − 11 = **9.0** (matches).
- A square icon of side `s`, concentric: its corners are `s/√2` from the centre, so the closest gap
  is `r − s/√2` = 20 − 14.14 = **5.86** (matches 5.9). The flat sides are `r − s/2` = 10 away, so
  the gap swings from 10 to 5.9: it looks crowded at the corners.

Diego's answer: "in that case, you'll want to avoid mixing different border radii like that", with a
link to an earlier concentric-radius post. That post's rule (code on screen at 0:56):

```css
.outer {
  --outer-radius: 12px;
  --border: 1px;
  --padding: 4px;
  border-radius: var(--outer-radius);
  border: var(--border) solid;
  padding: var(--padding);
}

.inner {
  border-radius: calc(
    var(--outer-radius) - var(--border) - var(--padding)
  );
}

/* From about 16px of distance: its own radius */
```

Its points, in on-screen captions: "Same radius, inside and out." gives a gap that "swells at the
corners"; "Share one center: inner radius = outer − padding." makes it even; "A border is part of
the distance. Subtract it too."; "A dialog has more room. The formula runs out of radius." and
"From about 16px, let controls keep their own radius."

Applied to a pill: the space around the icon is `py` (8 px, below the 16 px limit), so the inner
shape should follow the arc. The concentric inner radius is `pill − py = lh/2`, which on a `1lh`
box is a full circle. So in a concentric pill the icon should read as round. What to do with a
square icon (this part is worked out here, not from Diego):

1. **Prefer a round or circled glyph** for the icon slot of a pill (check-circle, not check-square).
2. **If the glyph must be square, shrink it until its corners clear the arc by `py`:**
   `r − s/√2 ≥ py` gives `s ≤ √2 · (pill − py) = lh/√2 ≈ 0.707lh`. Keep the box `1lh` (so the
   centring maths is unchanged) and draw the square at about 70% of it.
3. **Or do not make it concentric:** treat it like text (`--edge: 0px` on that icon), so it sits a
   full `px` from the edge.

As @Govizlora notes, a component library cannot see the glyph's shape, so this needs an input from
the caller, for example `data-shape="square"` on the icon:

```css
.pill .icon[data-shape="square"] > svg { width: 70.7%; height: 70.7%; }  /* option 2 */
/* or: .pill .icon[data-shape="square"] { --edge: 0px; }                     option 3 */
```

A square at 70% looks small next to the text (see the test page); a round glyph is the better fix.

## 6. Checked in a browser

Test page: `check.html` next to this file (naive and fixed pills, 13, 16 and 22 px,
all four kinds, plus the square-icon row; a dashed ring at `py` around each icon box shows the arc
the icon should share). Chrome headless, measured on the 16 px icon-left pill:

| | height | icon left edge | icon centre | space after text |
|---|---|---|---|---|
| naive | 40 | 16 | 28 (arc centre is 20) | 16 |
| fixed | 40 | 8 | 20 (= arc centre) | 20.28 (= 16 + 20 × 0.2146) |

`CSS.supports('width', 'calc(1px * 1px / 1px)')` was true, so the exact typed-arithmetic formula ran,
not the fallback. Forcing the fallback rule in the same Chrome gave the same 20.28 for this full
pill. In the screenshot the fixed rings sit on the end arcs, the naive rings do not, and
the naive icon-only button is an oval while the fixed one is a circle.
