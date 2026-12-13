# Design system

meritPass's visual system now follows the UI designer's prototype, `MeritPass_updated.zip` (decision D-20261213-7). It replaces the first system, which had been estimated from a single reference screenshot (D-20261213-1). This document records:
- what was taken from the prototype;
- where meritPass deliberately differs;
- the rules every screen follows.

## Source and method

- **Prototype.** A Figma Make export: one React/Tailwind screen file, a stylesheet, and the "mP" mark in black and in white. Because it is code, every colour, radius, shadow and size is exact rather than estimated.
- **Content is not design.** The prototype's sample screens show scores, match percentages, an "inclusion index", shortlists, a "best match first" sort and invented figures such as "+28% reach". meritPass forbids all of these (protected requirements S-1 to S-6: no overall score, no ranking, AI never decides, no invented figures). We took the **visual language** and kept meritPass's real screens, data and words.
- **Verification.**
  - Each prototype screen was rendered to static HTML with the repo's own React and Tailwind; the zip's build configuration was not run.
  - The rendered prototype was screenshotted at 1440 px and 390 px and compared with the rebuilt app.
  - Every page of both portals was checked for overflow at 390 px.
  - Axe ran on every screen.

## Tokens (`apps/web/src/styles/tokens.css`)

| Role | Token | Value | Notes |
|---|---|---|---|
| Page | `--mp-page` | `#F6F5F8` | App background |
| Paper | `--mp-paper` | `#FFFFFF` | Cards and header |
| Inset | `--mp-canvas` | `#F7F5FA` | Quick actions, inset rows, search field |
| Border | `--mp-line` / `--mp-line-soft` | `#E6E2E9` / `#EEEAF1` | Card borders / row dividers |
| Input border | `--mp-line-strong` | `#8C859A` | Prototype `#DED9E5` measures 1.4:1. Inputs need 3:1 (WCAG 1.4.11), so it was darkened |
| Sidebar | `--mp-sidebar` | `#201B2E` | Dark aubergine. Item text `#BCB7C7` measures 8.5:1; labels `#9A93A5` measure 4.8:1 on the raised workspace card |
| Active item | `--mp-sidebar-active` | `#7254F7` | White text on it measures 4.9:1. Also the focus ring |
| Primary | `--mp-primary` | `#6C4DF6` | Primary actions. White text on it measures 5.2:1 |
| Primary, small text | `--mp-primary-strong` | `#5C3FE5` | Hover state and links, 6.4:1 |
| Selected | `--mp-primary-tint` / `--mp-primary-ring` | `#EEEAFD` / `#BCAEF3` | Fill plus outline |
| Ink / body / muted | `--mp-ink` / `--mp-text` / `--mp-muted` | `#211E2A` / `#4C4655` / `#6E6879` | Prototype muted `#8D8695` measures 3.5:1, so `#6E6879` (5.4:1) is used |
| Hero | `--mp-hero` | `#211A32` | Dark dashboard card, with a violet glow |
| Signals | positive, caution, attention | tints `#E8F7EF`, `#FFF4DC`, `#FFF0EC` | Prototype inks were darkened to pass 4.5:1: `#1D6E4C`, `#855409`, `#A2412A` |

**Shape.**
- **Radii:** panels 22 px, cards 14 px and controls 12 px. Badges are pills.

**Elevation.**
- **Cards and panels:** soft, low-contrast shadows (`--mp-shadow-card`) plus a hairline border.
- **Primary buttons:** a violet glow, plus a 2 px lift on hover.
- **Dashboard hero:** its own deeper shadow.

**Type.**
- **Latin:** DM Sans, as in the prototype, at weights 400–800.
- **Japanese:** Zen Kaku Gothic New.
- **Vietnamese:** Be Vietnam Pro (stacked diacritics).
- **Other scripts:** the platform's fonts.
- **Scale:** 12 px (smallest), 14, 15, 16, 18, 30 (page titles) and 36 px (dashboard greeting).

## Layout

- **Sidebar.** Dark, 252 px wide, and sticky, containing:
  - the white logo lockup;
  - a workspace card (organisation initial and name);
  - nav items (icon and label in a row; the current item is filled violet);
  - the demo label and Sign out at the bottom.

  Below 1024 px it becomes a dark top band with a scrollable nav.
- **Header.** White at 90% opacity with a blur, sticky and 80 px tall. It holds:
  - search;
  - the language switch;
  - the primary action (employers);
  - an avatar tile with a gradient.
- **Dashboard.** A greeting with the primary action, then:
  - a **dark "Needs attention" hero**, showing the most urgent item and the other items listed below it;
  - four **count tiles** (active opportunities, ready to review, pending requirement reviews, assessment drafts);
  - an **opportunities card** with quick actions;
  - a **recent applicants** card.

  The tiles are plain counts that link to their lists. Nothing on the dashboard is a score.
- **Tabs.** A segmented bar; the current tab is a dark pill.
- **Public pages.** A white 80 px header with the dark lockup, on the page background.

## Logo and name

- **Lockup.** The designer's double-framed "mP" mark beside the name set in DM Sans bold. It uses the white mark on the sidebar and the black mark on light surfaces.
  - Files: `apps/web/public/brand/mp-mark-white.png` and `mp-mark-black.png` (426 × 552, transparent).
  - Component: `Wordmark` with `tone="light" | "dark"`. The lockup is one image to assistive technology, named "meritPass".
- **Name.** Written **meritPass**, as the founder decided (D-20261213-4). The prototype writes "MeritPass"; this was kept as a question for the founder.
- **Favicon.** The adaptive `apps/web/src/app/icon.svg` (the same mark, turning white in dark browser themes) is kept in place of the prototype's black-only PNG, which would disappear on dark tabs.
- **README lockup.** `docs/images/meritpass-lockup-light.png` and `meritpass-lockup-dark.png` are rendered from the `Wordmark` component (DM Sans, transparent, 2×), so the README matches the app in GitHub's light and dark themes.

## Patterns adapted from the prototype

| Prototype | meritPass | Why |
|---|---|---|
| "Fair hiring index 84/100" hero | "Needs attention" hero: the most urgent task, linked | No scores or indexes |
| KPI tiles with "+18% this week" | Count tiles linking to the lists, with no trend figures | No invented figures |
| "Opportunity health" bars (92, 78, 64) | Active opportunities list with applicant counts | No scores |
| Candidate "match 94%", "91/100", "Shortlist" | Per-competency levels with evidence, human review, no shortlist | S-1 to S-6 |
| "Best match first" sort, "Inclusion score" | Not built | No ranking |
| Strikethrough "AI-suggested" rewrites with "Apply suggestions" | Flagged requirements; the employer chooses keep, preferred, assess instead or remove | The employer decides; nothing is rewritten for them |
| 10–11 px labels | 12 px minimum | Legibility |
| Uppercase tracked eyebrows | Not added | Each would need new EN/JA strings; can follow |

## Accessibility rules

- Focus is always visible as a 2 px violet outline with a 2 px offset (4.8:1 against white).
- Selection and status never rely on color alone.
- Every form field has a visible label; hints and errors are linked to the field with `aria-describedby`.
- Reduced motion disables the hover lift and transitions.
- Axe runs in the browser E2E on every screen of both portals and requires zero serious or critical violations.
