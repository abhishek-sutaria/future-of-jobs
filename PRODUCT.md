# Product

<!-- impeccable:product-schema 1 -->

> Written by Impeccable `init` from the repository (README.md, AGENTS.md, docs/) and the owner's review brief. The owner was not interviewed for this pass: facts marked *(inferred)* come from the code and docs and should be confirmed.

## Platform

web

## Users

- **Primary: university students (Indiana University, including Kelley School of Business) choosing a field, a major or a first job.** They open the site on a laptop in class or on a phone, explore which jobs are more or less exposed to AI, and look for where they could move next. *(inferred from the Student Guide, the IU school filter and the "student tool" framing in the brief)*
- **Secondary: the faculty sponsor and career advisors** who demo the map in class and send students a link (the sponsor gets new features first on a separate preview link). *(inferred)*
- Most visitors are first-timers with no background in labour statistics; terms such as Job Zone, SOC code and O\*NET must be explained where they appear.

## Product Purpose

A 3D landscape of all 830 U.S. occupations (BLS) that shows how many people do each job, how that number is projected to change from 2025 to 2035, and how exposed each job's tasks are to today's generative AI. From any job a student can see its tasks split into AI-capable and still-needs-a-person, related jobs they could move to (Career Paths, on its own page or drawn on the map), and Claude-written planning help (Strategic Insight, Roadmap, Scenario, Defend / Build).

Success: a student leaves knowing where their target job sits, why, and one concrete next step, and every number they saw can be traced to a published source.

## Positioning

- One map of every BLS occupation, laid out by the official BLS families, fields and minor groups, where area is workers and height is jobs: the shape is the data, not decoration.
- AI Exposure is a **relative** score across the 783 scored occupations (colour thirds), published once so every visitor sees the same figure; it is never presented as a forecast or a job-loss prediction.
- Related-job moves come from O\*NET's Related Occupations and Job Zones, and are labelled as similar skills and work, never as records of real moves.

## Operating Context

- Desktop and laptop browsers (1280 to 1920 wide) in classes and advising sessions; phones in portrait and landscape, also installed as a home-screen app ("Future Jobs", standalone, safe-area insets).
- Live site at futureofjobs.vercel.app (branch `main`); new features ship first to the sponsor's preview branch.
- Claude answers go through a server gateway and are saved and shared per role; the app has a hard daily cost limit, so a view must never fire a Claude call the student did not ask for.
- A printable Student Guide (HTML and PDF) explains every feature.

## Capabilities and Constraints

- Views: 3D landscape (world, family, field levels), 2D state Map, Tasks; Career Paths page; Paths mode on the 3D map; role panel (`JobDetailPanel`) for scored jobs and a numbers-only panel for the 47 unscored "All Other" jobs.
- Planning tools: My Skills, Startup Ideas (résumé-based, never saved), Saved / Account (optional Supabase).
- Data: BLS OEWS May 2025 (employment, pay, state map), BLS Employment Projections 2025-35, O\*NET 30.1 (tasks, Related Occupations, Job Zones, CC BY 4.0 attribution required), published AI scores in `src/data/ai_scores_bls.json`.
- Terminology in use: "AI Exposure", "Job Security Index" (legend title), "Human Criticality", "Human Resilience", "Step up / Same level / Step down", "Job Zone". *(the legend title and the panel's "AI Exposure" naming differ; owner to confirm which is canonical)*
- Constraint: copy, numbers and published scores are owner-approved; design work must not change them without the owner's OK.

## Brand Commitments

- Name "AI & Future of Work" (short name "Future Jobs"); dark theme (`#101828` app colour, near-black radial background).
- Colour meanings are fixed: green / amber / red = lower / middle / higher AI Exposure third; slate = not scored. Paths colours: sky = step up, violet = same level, pink = step down, slate = level not available.
- The 3D landscape is the identity and the home screen.
- Sources are always named next to the numbers (BLS, O\*NET, "Claude" on AI text).

## Evidence on Hand

- Real data files in `src/data/` and `data/`; methodology in `docs/` (`scoring-decisions.md`, `career-paths.md`, `state-map.md`).
- Student Guide content in `src/components/Modals/studentGuideFeatures.ts`.
- No testimonials, usage numbers or outcome claims exist; do not invent any.

## Product Principles

1. **Accuracy and consistency before features.** Every number is published, sourced and the same for every visitor.
2. **Calm over clutter.** The map should stay readable; extra layers (paths, labels, filters) appear on request and leave cleanly.
3. **Explain in plain words where the term appears.** Students should never need the guide to read a label.
4. **No surprise cost.** Nothing calls Claude unless the student asks for that answer.
5. **Phone is first-class.** Every view must work one-handed in portrait and still be usable in landscape.

## Accessibility & Inclusion

- Target WCAG 2.2 AA *(inferred; not formally stated)*: keyboard routes exist for the 3D map (field picker, family label buttons), dialogs trap focus and close on Esc, touch targets are 44px on phones, and reduced motion is honoured in the 3D view.
- Colour is never the only signal for AI Exposure or path steps (numbers and words appear alongside).
