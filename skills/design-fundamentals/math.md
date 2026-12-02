# The numbers of design

Rules of thumb that hold across most work. Each gives a number, so a choice can be checked, not argued.

## Space

- **One base unit: 4 px**, with a scale built on it: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Every margin, padding
  and gap is a step from the scale. A value off the scale is a mistake or needs a reason.
- **Proximity:** the gap between groups is at least twice the gap inside a group (8 inside, 16 or more between).
  This one rule fixes most layouts that look flat or crowded.
- **Landing page rhythm:** sections 80 to 128 px apart (top and bottom padding together), content column 1100 to
  1280 px wide, text column 640 to 720 px. App screens are denser: 12 to 16 px between rows, 24 to 32 between groups.
- **Grid:** 12 columns, gutters 16 to 32 px. Two-column splits at 1:1, 2:1 or 1.618:1 (golden ratio); never an
  arbitrary 55:45 that looks like a mistake.
- **Separate in this order:** space first, then a background shift, then a hairline border, then a shadow. Reaching
  for a border or shadow before space is the usual cause of a cluttered look.

## Type

- **Scale:** size(n) = base × ratio^n. Ratios: 1.125 (dense apps), 1.2 (apps, docs), 1.25 or 1.333 (landing pages),
  1.5 or 1.618 (dramatic headlines). Base 16 px for reading pages, 13 to 14 px for dense app UI.
- **At most 4 sizes in an app screen, 5 or 6 on a landing page**, 2 to 3 weights, 1 or 2 families. Each extra size or
  weight must carry a distinct job.
- **Line height:** body 1.4 to 1.6; headings 1.1 to 1.25 (the larger the type, the tighter the line height).
- **Line length:** 45 to 75 characters, 66 ideal (`max-width: 65ch`). Longer lines tire the eye; shorter ones chop.
- **Letter spacing:** large display type −1% to −3%; small all-caps labels +4% to +8%; body text 0.
- **Numbers in tables and prices:** tabular figures (`font-variant-numeric: tabular-nums`), right-aligned.

## Colour and contrast

- **Contrast (WCAG 2.2):** body text 4.5:1; large text (24 px, or 18.66 px bold) 3:1; icons, borders and input
  outlines that carry meaning 3:1. 7:1 is the higher AAA tier for long reading. Measure it, never judge by eye.
- **Shares: about 60% neutral background, 30% secondary surfaces and text, 10% one accent.** One accent colour
  that means "act here"; a second hue only for state (error, success).
- **Neutrals take a hint of the brand hue** (3 to 8% saturation) instead of pure grey. Build each colour as a ramp of
  lightness steps (50 to 950), and pick text and surfaces from the ramp, not new values.
- **Dark mode is its own palette, not an inversion:** higher surfaces are lighter, not shadowed; pure white text on
  pure black glares, so use about 90% white on about 8% black.
- **Shadows:** low opacity (6 to 15%), two layers (a tight one and a wide soft one), offset down more than blur is
  wide on small cards. A hard black shadow is a tell.

## Shape and alignment

- **Nested radii:** outer radius = inner radius + the padding between them. Equal radii on a box inside a box make
  the corners look pinched.
- **Optical beats mathematical:** circles and triangles overshoot a line by about 2 to 3% to look equal to squares;
  an icon next to text centres on the text's cap height, not the line box; padding around text is measured to the
  capitals and baseline (`text-box`, see `pill-buttons`).
- **Icons:** stroke weight about equal to the stems of the text beside them; size equal to the line height or one
  step below it (16 px icon beside 14 px text); one icon family per product, one stroke width and corner style.
- **Touch and click targets:** at least 24 px (WCAG 2.2 minimum), 44 px for touch (Apple's guidance), 48 px on
  Android. A small visible icon can sit in a larger hit area.

## Hierarchy

- **One primary action per view.** Hierarchy is made of size, weight, colour and space; change at most two of them
  per level. If everything is bold, nothing is.
- **Squint test:** blur the screenshot; the one thing that should be seen first must still be seen first.
- **Gestalt in practice:** things close together read as related (proximity), things that look alike read as the
  same kind (similarity), aligned edges read as order (alignment), a shared background reads as a group (enclosure).
- **Choices cost time (Hick's law):** more equal options on screen means slower decisions; group them or cut them.

## Motion

- **Duration:** 100 to 200 ms for hover and press, 200 to 300 ms for panels and menus, 500 ms at most for a large
  page change. Entering things ease out (fast start, slow stop), leaving things ease in.
- **Animate `transform` and `opacity` only;** animating size or position properties re-lays-out the page.
- **Respect `prefers-reduced-motion`:** swap movement for a fade or nothing.
- Motion shows where something came from or went; motion that only decorates is the tell "animate everything".

## Diagnose

| It looks | Usual cause | Fix |
|---|---|---|
| Flat or crowded | Gaps all the same | Make group gaps 2× inner gaps |
| Messy, "AI-made" | Many sizes, weights, colours | Cut to the scale: 4 or 5 sizes, 2 or 3 weights, 1 accent |
| Hard to read | Contrast under 4.5:1 or lines over 75 characters | Measure and fix; cap the column |
| Slightly off, can't say why | Edges don't line up; padding not optical | `gridlines`; `text-box`; nested radii |
| Heavy, boxy | Borders and shadows everywhere | Space first, then background shift |
