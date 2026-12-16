---
name: AI & Future of Work
description: A dark 3D landscape of all 830 U.S. occupations, coloured by relative AI Exposure, with career paths drawn on the map.
colors:
  app-ground: "#101828"
  page-ground-inner: "#111b2b"
  page-ground-outer: "#0a0e17"
  panel-glass: "rgba(17, 24, 39, 0.95)"
  chrome-glass: "rgba(17, 24, 39, 0.6)"
  hairline: "rgba(255, 255, 255, 0.06)"
  hairline-strong: "rgba(255, 255, 255, 0.1)"
  surface-tint: "rgba(255, 255, 255, 0.03)"
  signal-cyan: "#06b6d4"
  signal-cyan-text: "#22d3ee"
  signal-cyan-deep: "#0891b2"
  exposure-low: "#22c55e"
  exposure-mid: "#f59e0b"
  exposure-high: "#ef4444"
  exposure-unscored: "#596b80"
  path-up: "#38bdf8"
  path-same: "#a78bfa"
  path-down: "#f472b6"
  path-none: "#94a3b8"
  iu-crimson: "#990000"
  text-primary: "#ffffff"
  text-secondary: "#d1d5db"
  text-muted: "#9ca3af"
  text-faint: "#6b7280"
typography:
  display:
    fontFamily: "Outfit, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Outfit, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
  title:
    fontFamily: "Outfit, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.025em"
  body:
    fontFamily: "Inter, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.05em"
  micro:
    fontFamily: "Inter, sans-serif"
    fontSize: "10px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.05em"
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  touch: "44px"
components:
  button-group:
    backgroundColor: "{colors.surface-tint}"
    rounded: "{rounded.md}"
    padding: "2px"
  button-group-item:
    textColor: "{colors.text-secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "40px"
  button-group-item-active:
    backgroundColor: "rgba(6, 182, 212, 0.2)"
    textColor: "#a5f3fc"
  button-primary:
    backgroundColor: "{colors.signal-cyan-deep}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  dialog:
    backgroundColor: "{colors.panel-glass}"
    rounded: "{rounded.xl}"
    width: "672px"
  chrome-panel:
    backgroundColor: "{colors.chrome-glass}"
    rounded: "{rounded.xl}"
    padding: "16px 24px"
  paths-box:
    backgroundColor: "rgba(17, 24, 39, 0.8)"
    rounded: "{rounded.lg}"
    padding: "8px"
    width: "340px"
  pin-number:
    textColor: "{colors.text-primary}"
    rounded: "{rounded.full}"
    size: "20px"
---

# Design System: AI & Future of Work

> Recorded by Impeccable `document` (scan mode) from the code on `feat/continents-phase2` at 6cbfeb9: `src/index.css`, `tailwind.config.js`, `src/config/theme.ts`, `src/config/layers.ts`, `src/utils/mapPaths.ts`, `src/components/ui/Modal.tsx`, `Header.tsx`, `Legend.tsx`, `YearSlider.tsx`, `mapPaths/PathsUi.tsx`, `careerPaths/CareerPathsView.tsx`, `JobDetailPanel.tsx`. Values are as shipped; nothing here is a proposal. The North Star name below is proposed by the reviewer and needs the owner's OK.

## Overview

**Creative North Star: "The Night Survey"** *(proposed)*

The product is a survey map of the U.S. workforce read at night: a dark ground, one glowing landscape in the middle, and thin glass instruments around the edges. The landscape is the only loud thing on screen. Its colour carries one meaning (relative AI Exposure), its height carries one number (jobs), and its area carries one number (workers). Every panel, button and label around it is translucent, hairline-bordered and quiet so the map stays the subject.

Chrome is instrument-like: small uppercase labels with wide tracking, numbers set large in cyan or in the exposure colour, sources named in small type under the figure. Panels float over the map as glass (60 to 95% opaque gray-900 with a 6 to 25% white or cyan hairline) and never use solid fills except for the one primary action.

**Key Characteristics:**
- Dark radial ground (`#111b2b` centre to `#0a0e17` edge), white text, `color-scheme: dark`.
- One accent (signal cyan) for "you are here" and primary actions; green / amber / red only for AI Exposure; four path colours only on paths.
- Outfit for titles, Inter for everything else.
- Glass panels with hairline borders, large radii (12 to 16px), no heavy shadows except dialogs.
- Uppercase, tracked micro-labels for every section and control group.

## Colors

A near-black ground with one cyan accent and two fixed meaning systems (exposure and paths) that must never be reused for anything else.

### Primary
- **Signal Cyan** (`#06b6d4`, text `#22d3ee`, deep `#0891b2`): the current view in the view switcher, the year readout, the slider thumb, focus and selection, primary buttons ("Explore the Landscape", "Download PDF"), panel hairlines (`cyan-400` at 25%).

### Meaning colours (not decoration)
- **Lower AI Exposure** (`#22c55e`), **Middle** (`#f59e0b`), **Higher** (`#ef4444`): the three thirds of the 783 scored occupations (`RISK_BAND_COLORS`); the terrain uses a continuous ramp between them (`riskColorRGB`).
- **Not scored** (`#596b80`, slate): the 47 occupations with no O\*NET tasks.
- **Step up** (`#38bdf8`), **Same level** (`#a78bfa`), **Step down** (`#f472b6`), **Level not available** (`#94a3b8`): path lines, pins, chips and list numbers (`PATH_COLORS`).
- **IU Crimson** (`#990000`): only the hidden IU school filter rings.

### Neutral
- **App ground** (`#101828`, manifest theme colour), **page ground** (radial `#111b2b` to `#0a0e17`).
- **Panel glass** (gray-900 at 95%) for dialogs and the role panel; **chrome glass** (gray-900 at 60%, `backdrop-blur-xl`) for the slider and legend.
- **Hairlines**: white at 6% (dividers), 8% (button groups), 10% (dialog edge).
- **Text**: white for titles and values, gray-300 for body, gray-400 for secondary, gray-500 for captions.

### Named Rules
**The One Meaning Rule.** Green, amber and red mean AI Exposure thirds and nothing else; sky, violet and pink mean path steps and nothing else. A category, cluster or status never borrows them.
**The Quiet Chrome Rule.** Only the landscape and the one primary action are saturated; every other control is a tint over glass.

## Typography

**Display / headline / title font:** Outfit (Google Fonts, 300 to 700), geometric, used for `h1` to `h6` and the brand line.
**Body and label font:** Inter (300 to 600) with `cv11` and `ss01`, used for all other text; `tabular-nums` on figures.

### Hierarchy
- **Display** (Outfit 600, 36px on desktop and 24px on phones, tight tracking): page heroes ("Career Paths"; "Inside each job" is 30px).
- **Headline** (Outfit 700, 24px, 20px on phones): role names in panels.
- **Title** (Outfit 600, 18px, 20px for the header wordmark, slight tracking): dialog titles, card titles, the brand line.
- **Body** (Inter 400, 14px, 1.5): descriptions, tasks, guide text (15 to 16px in the Student Guide).
- **Label** (Inter 600, 12px, uppercase, 0.05em tracking): buttons, group controls, section heads ("NUMBER OF JOBS", "STEP UP").
- **Micro** (Inter 600, 10px, uppercase or plain): sources, badges, captions, legend detail. Used about 130 times; 8 and 9px also appear on phones (legend, markers).

## Layout

- Full-viewport canvas (`100dvh`, no page scroll) with chrome pinned to the edges: header top (brand left, controls right, search on a second row), world bar and breadcrumb under it at left, year slider bottom centre, legend bottom right, Sources / Status bottom left.
- Stacking order is fixed in `config/layers.ts`: header 20, year slider 110, sidebar 150, role panel 200, full-page views 230, modals 250 / 300, toast 9000.
- Edge offsets 24px on desktop (`1.5rem`), 16px on phones, always plus `var(--safe-*)` insets (zero in a browser tab, `env()` in the installed app).
- Breakpoints: Tailwind `sm` 640, `md` 768 (phone vs desktop chrome), `lg` 1024 (Career Paths button label), Career Paths lanes at 1080px of content, plus `max-height: 480px` rules for landscape phones.
- Dialogs: `max-w-md` / `2xl` / `4xl` / `6xl`, centred, `max-h: 90vh` minus safe areas, 16px outer padding.
- Touch: 44px minimum on coarse pointers (`min-h-[44px]`, `[@media(pointer:coarse)]` variants).

## Elevation & Depth

Depth comes from translucency and blur, not shadow. The 3D scene is the bottom layer; glass chrome floats over it; dialogs dim everything (`bg-black/70` plus `backdrop-blur-sm`).

**Shadow Vocabulary**
- `shadow-2xl` (Tailwind default): dialogs and the role panel only.
- `0 10px 15px rgba(6,182,212,0.05)` (`shadow-lg shadow-cyan-500/5`): the year slider's faint cyan lift.
- `0 1px 4px rgba(0,0,0,0.3)`: the slider thumb.

## Shapes

- Radii: 6px for buttons inside a group, 8px for standalone buttons and inputs, 12px for cards and the paths box, 16px for dialogs, the slider and the legend, full for pins, dots and the Sources pill.
- Borders are 1px hairlines; a cyan hairline marks chrome that belongs to the map (slider, legend, paths box), a white hairline marks everything else.
- Pins are 20px circles with a white number on the path colour; exposure dots are 8 to 10px circles.

## Components

- **Button group** (view switcher, tools, help): one glass strip (`white/3%`, 8% hairline, 8px radius, 2px padding) holding 40px-tall uppercase label buttons; the active one gets a cyan tint and ring. Hover lightens to `white/6%`.
- **Primary button**: solid cyan-600, white semibold text, 8px radius, full width in dialogs; hover cyan-500.
- **Dialog (`ui/Modal`)**: gray-900 at 95%, 16px radius, 10% hairline, title bar with Outfit title and a close button, scrolling body with thin custom scrollbar, optional footer; focus trap, Esc closes, focus returns to the opener; portals to `<body>` when opened from the header.
- **Chrome panel** (year slider, legend): gray-900 at 60% with `backdrop-blur-xl`, cyan hairline at 25%, 16px radius, micro uppercase heading.
- **Paths box** (Paths mode): 340px glass card at top left, title plus Exit, step chips that double as the line legend and filters, numbered list (pin number, title, step), O\*NET note; collapses to a "Jobs (n)" toggle on phones.
- **Paths card**: small glass card near the chosen pin with step and Job Zone change, pay difference, AI Exposure dot and two actions ("Paths from here", "Open job").
- **Career Paths lanes**: full-page view, Step down lane left, chosen-job card centre, Step up lane right, cards with exposure dot, title, pay delta and "median · AI %", curved connectors; stacks below 1080px.
- **Role panel (`JobDetailPanel`)**: large glass dialog: field tag, SOC, Career Paths and "Show paths on map" chips, title and pay, source badges, four stat tiles (AI Exposure ring, Human Criticality, Growth, Human Resilience), Strategic Insight, AI Exposure and Human Skills task columns, actions (Roadmap, Scenario, Defend / Build).
- **Job label (3D)**: dark pill with an exposure dot and the title, decluttered per level.

## Do's and Don'ts

### Do:
- **Do** keep the landscape the brightest thing on screen; chrome stays glass (`gray-900` at 60 to 95%).
- **Do** use cyan (`#06b6d4`) for the current view, focus and the single primary action.
- **Do** pair every exposure colour with its number or word ("42%", "amber on the map").
- **Do** add `var(--safe-*)` to every control pinned to a screen edge.
- **Do** keep 44px touch targets on coarse pointers.
- **Do** name the source under every figure (BLS, O\*NET, Claude).

### Don't:
- **Don't** use green, amber or red for anything but AI Exposure, or the four path colours for anything but paths.
- **Don't** add solid saturated buttons beside the cyan primary (the role panel's blue Roadmap and purple Scenario buttons and the Role Selector's blue "Select All" break this today).
- **Don't** set readable text below 10px, or use gray-600 (`#4b5563`) for text on the dark ground (2.35:1).
- **Don't** mount full-screen dialogs inside the header (`pointer-events-none`); portal them to `<body>`.
- **Don't** let a view fire a Claude call the student did not ask for.
