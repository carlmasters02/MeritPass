# Design system

meritPass's visual system was derived from one reference screen and a short written brief from the design team (decision D-20261213-1). This document records what was taken from the reference, what was inferred, and the rules every screen follows.

## Source and method

- **Reference.** A single dashboard screenshot (an interview "conclusions" view). Values were read from the image at an estimated ×0.59 capture scale, so a 1440 px design is assumed. Every size is an estimate, rounded to the nearest token.
- **Brief.** Purple and white, a left sidebar, a top search and workspace bar, rounded cards, purple primary buttons, soft grey sections and simple tabs. It also covers screen-level content for the employer dashboard, the new opportunity form and the requirement analysis.
- **Verification.** The reference-equivalent screen (employer evidence review) was rebuilt first and compared element by element with the reference before any other screen was built. Every later screen uses only the kit below.

## Tokens (`apps/web/src/styles/tokens.css`)

| Role | Token | Value | Notes |
|---|---|---|---|
| Primary | `--mp-primary` | `#6462F1` | Periwinkle from the reference; primary actions and data bars. White text on it measures 4.6:1 |
| Primary, small text | `--mp-primary-strong` | `#4F4CE0` | Links and small primary text, 6.1:1 on white |
| Selected fill | `--mp-primary-tint` | `#CECDED` | Always paired with an ink outline, because the tint alone is 1.55:1 against white |
| Canvas | `--mp-canvas` | `#F7F6FB` | Panels and sidebar |
| Paper | `--mp-paper` | `#FFFFFF` | Cards and the app shell |
| Ink | `--mp-ink` | `#1B1A2E` | Violet-black derived from the primary, for headings and stamp outlines |
| Body | `--mp-text` | `#3A394B` | The reference's `#464647`, cooled |
| Muted | `--mp-muted` | `#5B5A6E` | 6.2:1 on canvas. Never placed on the tint, where it measures 4.34:1 |
| Signals | positive, caution and attention tint/ink pairs | e.g. `#DDFCDB` / `#1E6B2E` | Each signal always pairs color with an icon or words |

**Shape.** Hierarchy comes from radius, not shadow: panels use 20 px, cards 14 px and controls 10 px.

**Type.**
- **Latin:** Urbanist, chosen by rendering eight open fonts against the reference lettering. It is the closest match: geometric, with a single-story "a".
- **Japanese:** Zen Kaku Gothic New.
- **Vietnamese:** Be Vietnam Pro, because Urbanist lacks stacked diacritics.
- **Other scripts:** the platform's own fonts.
- **Weights:** body text is set at weight 500, because Urbanist 400 renders thinner than the reference.

## Logo and name

- **Name:** written **meritPass**: lowercase m, capital P, one word. Repository and URL names are unchanged.
- **Source:** the founder supplied a PNG on 2026-12-13. It was traced to vector, and the trace matches the original when rendered at 2×.
- **Files:**
  - `apps/web/public/brand/meritpass-logo.svg`: the lockup.
  - `apps/web/public/brand/meritpass-mark.svg`: the mark alone.
  - `apps/web/src/app/icon.svg`: the favicon, which turns white when the browser uses dark mode.
- **Colors:** the brand's own colors, black for the mark and `#424242` for the word, live in the SVG and are not restyled by tokens. The word measures about 9.6:1 against the canvas.
- **Use:** the `Wordmark` component sizes the logo by height:
  - 48 px in the sidebar;
  - 36 px in the mobile app bar;
  - 40–48 px in the public header.
- **Fit with the stamp:** the mark's offset double frame is a pass card with its edge showing. It is the same gesture as the stamp below, so the logo and the UI's one bold element read as one system.

## The stamp

The one bold element is the reference's ink outline with a hard offset shadow. It maps onto the 判子 (hanko) stamp that marks approvals in Japanese workplaces, and it is reserved for:
- primary actions, such as Analyze requirements, Approve, Publish, Submit application and Complete human review;
- the current selection (sidebar item, tab, step, chosen decision);
- decision cards.

Nothing else casts a shadow.

## Patterns adapted from the reference

| Reference | meritPass | Why |
|---|---|---|
| Overall score and final score 4.38/5 | Evidence strip: one segment per competency, tinted by level | No overall score (§3.2) |
| One-click Hire / Don't hire cards | Decision cards (interview, more information, decline), locked until per-competency review and attestation | FR-REV-08 and FR-REV-10 |
| Interview video with a timeline band | Written-answer viewer with a question timeline on the primary band | No surveillance |
| "AI Generated" chip | Provenance badge: live ai& (model), simulated, recorded or template | Labeling rules (§19.8) |
| Hand-drawn illustration | Original line doodles (stamp, sheets) | Same spirit, no copied artwork |
| Meta strings such as "Stage 3 · 21 Feb" | Labeled facts (`Facts`) | Clearer, and avoids a template tell |

## Accessibility rules

- Focus is always visible as a 2 px ink outline with a 3 px offset.
- Selection and status never rely on color alone.
- Every form field has a visible label; hints and errors are linked to the field with `aria-describedby`.
- The timer announces five minutes and one minute remaining. Reduced motion disables the stamp press and spinners.
- Axe runs in the browser E2E on every screen of both portals and requires zero serious or critical violations.
