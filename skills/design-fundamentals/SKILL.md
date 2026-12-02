---
name: design-fundamentals
description: The numbers and theory of visual design (spacing and type scales, line length, contrast, radii, optical alignment, colour shares, hierarchy, motion timing) plus the tells that make an interface or landing page look machine-made, and where good icon packs and component libraries are. Use when designing or reviewing any page, landing page, website, app screen or component, when picking sizes, spacing, colours or fonts, or when something looks off and the cause is unclear.
---

# Design fundamentals

Taste is built from a few rules applied without exceptions. When a choice is open, take the number from
[math.md](math.md) instead of guessing, and check the result against [tells.md](tells.md). The two files are the
reference; this page says when to use which.

## When

- **Starting a page or screen:** pick the base unit, type scale, line length and colour shares from math.md first,
  write them down as tokens, then build. A landing page and an app window use the same rules with different
  numbers (math.md gives both).
- **Reviewing or polishing:** read tells.md, then walk math.md's checks against the real render. Look at it zoomed
  in, region by region, not once at full size.
- **Something looks off and you can't say why:** it is almost always one of four causes: spacing without a system,
  too many sizes or weights, low contrast, or edges that don't line up. math.md's Diagnose table maps each to its fix.
- **Choosing icons, components or inspiration:** [sources.md](sources.md).

## The design map: start here, then go to the one that fits

Anything about how something looks starts on this page. It holds the shared numbers and tells, and sends the
job to the right tool.

| The job | Use | What it gives |
|---|---|---|
| Numbers, theory, "why does this look off" | this skill (math.md) | scales, contrast, radii, motion, a diagnosis table |
| Spot machine-made defaults | this skill (tells.md) | the slop list |
| Icon packs, component libraries, inspiration | this skill (sources.md) | named packs and sites |
| Design, redesign, critique, polish or animate a real frontend (`impeccable`, if installed) | `impeccable` plugin | the full design workflow, its bans, a detector that must pass before a screen is shown |
| A distinct look for new UI (`frontend-design`, if installed) | `frontend-design` plugin | aesthetic direction, type and colour choices |
| Edges, paddings and sidebars that don't line up | `gridlines` | guide lines, an audit of misses, the fixes |
| Pill buttons; even padding around text | `pill-buttons` | concentric icons, `text-box` trim |
| A custom icon set that fits the product | `draw-icons` skill | `ICONS.md` rules and SVGs |
| Charts, KPI rows, dashboards | `dataviz` | form choice, palette, a colour validator |
| The project's own colours, fonts and Do's and Don'ts | `design-system` (its `DESIGN.md`) | the project's tokens; wins over this skill |
| UI wireframes and mockups to look at | `mockuplm` | `.mockup.html` files |
| A newcomer's blind look at a finished screen or text | `blind-reviewer` agent | what a first-time reader sees |

A project's own design notes sit next to its code (this setup's dashboard: `docs/dashboard-design.md`; the app
redo: `docs/stratus/design.md`) and override anything general here.

The tells are defaults to question, not bans: a choice that is deliberate for the product stays, and the reason
goes in the project's `DESIGN.md`.
