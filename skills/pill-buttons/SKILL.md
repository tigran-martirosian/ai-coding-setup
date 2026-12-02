---
name: pill-buttons
description: Pill buttons (fully rounded ends) with an icon sitting concentric in the round end and text padding that stays optically even, from Diego Haz's method. Use when building or fixing a pill-shaped button, chip, tag or segmented control, when an icon in a rounded button looks off-centre or its text side looks tight, or when card, badge or button padding looks uneven around the text (text-box trim).
---

# Pill buttons

A round end cuts the corners off the padding box, so `padding: py px; border-radius: 999px` gets two things
wrong: the text side looks tighter than `px`, and an icon is off-centre from the arc (its centre sits at
`px + lh/2` from the edge, while the arc's centre is at `py + lh/2`). The fix is **concentric** icons and an
**area-matched** text margin, both computed, never eyeballed.

Source: Diego Haz (Ariakit), https://x.com/diegohaz/status/2126399656791822658. The maths, its numeric check
and the square-icon case are in [reference.md](reference.md).

## The CSS

```css
.pill {
  --py: 0.5em;
  --px: 1em;
  --pill: calc(var(--py) + 0.5lh);   /* half the height: the end arc's radius */
  --r: var(--pill);                  /* the real radius; 999px breaks the formula below */
  display: inline-flex;
  align-items: center;
  padding: var(--py) var(--px);
  gap: max(var(--py), var(--px) - (1lh - 1cap) / 2);
  border-radius: var(--r);
}
.pill .icon {
  flex: none;
  width: 1lh;
  height: 1lh;
  --edge: calc(var(--py) - var(--px));          /* moves the icon onto the arc's centre */
}
.pill .label {
  --edge: calc(var(--r) * (1 - pi / 4) * var(--r) / var(--pill));   /* area the round corners took */
}
@supports not (width: calc(1px * 1px / 1px)) {  /* no length × length: exact for a full pill only */
  .pill .label { --edge: calc(var(--pill) * (1 - pi / 4)); }
}
.pill > :first-child { margin-inline-start: var(--edge, 0px); }
.pill > :last-child  { margin-inline-end:   var(--edge, 0px); }
```

## Applying it

1. **Markup:** every child is an element: `<span class="icon">` for the icon and `<span class="label">` for the text.
   A bare text node gets no margin. Icon left, icon right, text only and icon only all come from the same rules,
   and an icon-only pill comes out as an exact circle.
2. **Sizes come from the variables:** set `--py`, `--px` and the font size. Never hand-tune an icon's margin. The icon
   and the label keep the button's font size and line height, because `em` and `lh` are resolved on each element.
3. **A smaller radius** (`--r: 16px`, a rounded rectangle) needs no change: the label's formula scales with `r²`.
   In browsers without typed arithmetic (Firefox today), set the label's `--edge` by hand for that case.
4. **Icon shape:** the slot is round, so pick a round or circled glyph (check-circle, not check-square). If the
   glyph has to be square, draw it at 70.7% of the box (`.icon[data-shape="square"] > svg { width: 70.7%; height: 70.7%; }`)
   so its corners clear the arc by `py`. The other option is `--edge: 0px` on that icon. See reference.md §5.
5. **Check:** open [check.html](check.html) next to your pills, or measure one. Done when the icon centre sits
   `--pill` from the edge, the space after the text is `px + r²(1 − π/4)/pill` (16px text, py 8: 20.29px), and an
   icon-only pill's width equals its height.

## Cards, badges and plain boxes: trim the text box

Text sits in a line box taller than its letters (half-leading above and below), so equal padding looks bottom-heavy
or top-heavy, worst with big display type or tight badges. `text-box` removes that space, so the padding is measured
to the capital letters and the baseline:

```css
.card-title, .badge, .button-label {
  text-box: trim-both cap alphabetic;   /* top edge at cap height, bottom edge at the baseline */
}
```

- Put it on the text element inside the box, then give the box the padding you actually want to see.
- Use it on card titles, badges, tags and buttons with plain rectangular padding. Not inside the pill formula above:
  that formula counts the full line height (`lh`), so on a pill keep the line box and use the formula.
- Text with descenders (g, p, y) hangs below the baseline edge; that is correct, the same as in print. For all-caps or
  numbers use `cap alphabetic`; for lower-case-heavy text `ex alphabetic` is the other common choice.
- Supported in current Chrome, Safari and Firefox (MDN: Baseline 2026). Without it the text falls back to the normal
  line box, so nothing breaks.
- Source: a design-engineering tip by @Nil_phy_dreamer (X, 2026-11-29): "balance by eye, not by equal padding".
