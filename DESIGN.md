# Vislex redesign brief

## Direction
Light, clean research tool, like a modern policy or finance product. Calm, precise, credible. Not flashy.
Avoid: glowing gradients, glass or blur cards, heavy shadows, neon accents, gradient text, emoji as icons, effects on everything.

## Foundations (do these first)
- Put every color, font size, spacing step, radius, border and motion duration in CSS variables on `:root`. No hard-coded colors left in component rules.
- Palette: off-white page background, white surfaces, neutral grays for text (strong / body / muted), 1px hairline borders. ONE accent color (a deep ink-blue), used sparingly for links, focus rings, primary actions.
- Risk colors are semantic and muted (red / amber / green / gray) and must always come with a text label, never color alone. Text contrast at least WCAG AA.
- Typography: one clean sans for UI, tabular numbers for figures. No external font files unless `vercel.json` CSP is updated; prefer system fonts or self-hosted.
- Radii small (4 to 8px). Borders over shadows. Generous white space and a consistent spacing scale.
- Layouts must keep working in all 6 languages including Arabic RTL (use logical properties like margin-inline where practical), and on mobile.

## Motion rules
- Subtle and purposeful. 150 to 250ms, ease-out, transform and opacity only.
- Respect `prefers-reduced-motion`: every animation needs a no-motion fallback.
- No motion that delays the user from reading a result.

## Interactions to build (from my reference reel), in this order
1. Hold-to-confirm on "Clear saved data": press and hold, a fill progresses, release early and it drains back, completing the hold runs the existing clear function. Must also work with keyboard (hold Space/Enter) and touch.
2. Button becomes progress bar: Search / Analyze buttons morph into a progress bar while a request runs, then back. Keep the existing loader logic working.
3. Skeleton shimmer handoff: placeholder blocks with a shimmer while loading, and the shimmer reveals the real result with no hard swap.
4. Origin-aware menu and toasts: the Tools dropdown grows from the button that was clicked; Copy / Export confirmations appear as small toasts that open and close smoothly.

## Process
Work in phases and STOP after each one so I can test and commit:
- Phase 0: audit only. Report how colors, fonts, and spacing are currently defined in index.html (no edits).
- Phase 1: design tokens: replace hard-coded values with variables, keep the current look as close as possible.
- Phase 2: apply the new light theme to base elements (page, nav, sidebar, buttons, inputs, cards).
- Phase 3: restyle each tool page, one at a time: Deal Screener, Live Federal Search, Document Analyzer, Cicero panel, CFIUS slider, then About / How It Works / Questions / Privacy / Security.
- Phase 4: add the four interactions above, one at a time.
After every phase, list exactly what I should test, and run through the feature checklist in CLAUDE.md. Never remove a feature to make a design work.

## Phase 5 (later, only after Phase 4 is tested): second-wave micro-interactions
Subtle, 150-250ms, reduced-motion safe. Build one at a time:
- Toggle squash and checkbox check on settings controls
- Sliding active indicator (tap pill glide) for top nav and language picker
- Number pop-in for CFIUS percentage and risk counts
- Text swap on button labels and on language change
- Success check / icon swap on Copy
- Error shake on empty input or failed request
- Input clear with dissolve (Cicero and search fields)
- Shimmer text for "Generating analysis..." and gentle text reveal for results
- Arrow-shift hover on official-resource links
Do NOT build: confetti, like/heart, tilt effects, magnetic buttons, card/avatar stacks.
