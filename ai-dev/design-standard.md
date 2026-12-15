# Design standard

Rules drawn from the owner's feedback, so the first build of a screen already looks right. The app's own tokens (colours, spacing, fonts) live in its CSS; this file does not repeat them.

## Before building a screen
1. Name the existing page it should match, in the task brief. Reuse its templates and classes.
2. No close page? Show the owner a clickable prototype first. A prototype is not production code: rebuild it with the app's templates, tokens and tests.
3. Shared components before new CSS.

## The look
- Flat surfaces. No gradient washes, decorative stripes, dots, pills or dashed markers.
- One brand treatment. No per-item colours, no decorative shadow or tilt. Hover shows a border only.
- Sentence case for labels and headings. Plain English, no jargon.
- Radii on one scale: 12 px containers, 10 px cards, 8 px controls.
- Colour carries meaning (status, risk, target), never decoration. Status never by colour alone.
- Fewer, larger cards with a clear next action beat many small ones. No empty grid areas.
- Motion only where it explains a change. Under 400 ms, nothing loops, `prefers-reduced-motion` respected.
- "Looks generated" means gradients, glyph bullets, uniform card grids, Title Case everywhere, filler text. Remove on sight.

## Structure
- Navigation by task and role. Top bar: brand, language, account; links in a second row.
- Every number on a dashboard drills into the rows behind it.
- Long pages: a lead, sections with a jump list, key points at the end.
- Empty, loading and error states designed, each with one next step.
- Forms: mandatory fields marked, validation next to the field, destructive actions need a deliberate confirm.

## Must hold on every screen
- No inline `<script>`, no `style=""` (strict CSP).
- Every reader string in the translation tables for each language the app ships.
- Works at 390 px wide without horizontal scroll. Keyboard reachable, visible focus, WCAG 2 AA contrast.
- Assets are local: no CDN, no web fonts from the internet.
- A page shows only what the viewer's role allows.

## Verifying
`python tools/screenshots.py`, then the `app-review` skill (UI part). The owner approves the screenshots, not a description.
