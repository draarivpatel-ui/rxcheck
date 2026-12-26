# RxCheck: Devpost Submission Pack

GenHacks 2026, Healthcare & Environmental Track

## Project Name

RxCheck

## Tagline

Offline Medication Interaction, CYP450 Pathway & Caregiver Schedule Safety Analyzer

## Live URL

https://aariv.xyz/rxcheck/

## Demo Video

https://youtu.be/FacbIybp--M

## Repository URL

https://github.com/draarivpatel-ui/rxcheck

## Track

Healthcare & Environmental

## Problem Statement

Medication errors are a leading cause of preventable harm, especially for seniors managing multiple prescriptions and caregivers coordinating complex schedules. Existing interaction checkers require internet connectivity, raise privacy concerns by sending health data to remote servers, and often bury critical warnings under layers of disclaimers. Caregivers managing medications for elderly parents or disabled family members need a tool that works offline, respects privacy, and produces actionable schedules.

## Solution

RxCheck is a zero-backend, offline-first static web app that runs entirely in the browser. It provides:

1. Instant interaction analysis across 54 common medications plus custom medication entry with class-based interaction checking, per-interaction source citations, and distinct Beneficial / No Interaction Concern badges
2. CYP450 enzyme pathway visualization showing substrate, inhibitor, and inducer relationships across five enzyme pathways (CYP3A4, CYP2D6, CYP2C9, CYP2C19, CYP1A2)
3. Automatic 24-hour schedule generation with directional chelation spacing (ciprofloxacin 2h before / 6h after cations, levothyroxine 4h spacing), meal-aware instruction re-validation, and explicit alerts when active major non-timing interactions cannot be resolved by timing
4. Educational Heuristic Burden Index (not a validated clinical risk score) for QT prolongation, bleeding, and serotonergic load
5. CSV, JSON, and printable caregiver sheet exports
6. Four realistic patient presets and a seven-step guided demo for judges
7. An always-visible caregiver overview strip: one plain-English sentence for the top interaction, spacing-can-help vs clinician-review badges, jump-to-detail severity totals, and a ruled four-column day schedule with real dose times and asymmetric spacing pills

All processing happens locally. No health data ever leaves the device. The app works fully offline after first load thanks to a service worker.

## Key Innovations

### Deterministic Clinical Engine
Unlike AI-based checkers that may hallucinate or vary between runs, RxCheck uses a curated deterministic database and rule engine. Every interaction result is reproducible and auditable. The engine covers 54 medications with CYP450 roles, QT risk, bleeding risk, and serotonergic load across five major enzyme pathways (CYP3A4, CYP2D6, CYP2C9, CYP2C19, CYP1A2). The CYP450 engine supports multiple roles per enzyme, correctly detecting when a drug is both a substrate and an inhibitor of the same enzyme (e.g., fluoxetine and CYP2D6, omeprazole and CYP2C19).

### Spacing-Aware Schedule Optimizer
The scheduling algorithm detects absorption conflicts and automatically spaces medications to resolve timing conflicts, while surfacing non-timing major clinical warnings that spacing cannot resolve. For example, it places levothyroxine at 6 AM on an empty stomach and moves calcium and iron supplements at least 4 hours away. The optimizer uses a constraint-resolution approach that prioritizes restrictive medications first.

### Privacy-First Architecture
Zero backend means zero data collection. The app makes no network requests after initial load. This is critical for health applications where privacy is paramount. The service worker caches all resources for full offline functionality.

### Caregiver-Centric Design
The printable caregiver sheet generates a clean, large-print schedule with medication names, doses, times, and special instructions. This addresses a real pain point for family caregivers managing medications for elderly relatives.

## Technical Details

- Frontend: Vanilla JavaScript (ES modules), HTML5, CSS3
- Backend: None (static files only)
- Storage: localStorage for theme preference only
- Offline: Service worker with cache-first strategy
- Testing: 322 deterministic unit tests using node:test
- Dependencies: Zero runtime dependencies
- Hosting: GitHub Pages with .nojekyll for zero-config deployment

## Testing

- Total tests: 322
- Passing: 322
- Failing: 0
- Test command: `npm test`
- Check command: `npm run check` (36 checks passed, zero warnings, zero errors)

Test coverage includes:
- 65+ medication database and custom medication validation tests including CYP450 role integrity, directional absorption notes, defaultTimes range validation, and drug class consistency
- 95+ interaction engine tests covering known major interactions (warfarin + aspirin, SSRI + tramadol, statin + clarithromycin, oxycodone + lorazepam, etc.), class-based custom medication rules, source citations, beneficial classification, CYP450 enzyme-mediated detection, and rule-to-database referential integrity
- 55+ scheduling optimizer tests including directional chelation spacing, meal-aware instruction consistency, non-timing major interaction alerts, and spacing verification
- 30+ export format tests (CSV, JSON, printable HTML)
- 40+ preset and guided demo tests including automated verification that every preset's expected findings exactly match engine output

## Clinical References

All clinical content was curated from publicly available sources:

- FDA Drug Labeling and DailyMed (https://dailymed.nlm.nih.gov/dailymed/) for boxed warnings, contraindications, and drug interaction sections
- Indiana University Flockhart CYP450 Interaction Table (https://drug-interactions.medicine.iu.edu/) for substrate, inhibitor, and inducer classifications
- FDA Drug Development and Drug Interactions guidance for CYP450-mediated interaction mechanisms

## AI-Assisted Development Disclosure

This project was developed with AI assistance. The AI assistants (Mistral Vibe and Devin) helped with:

- Code generation for the interaction engine, scheduling optimizer, and UI
- Writing the 322 unit tests
- Creating documentation and this submission pack
- Designing the CSS theme system
- Building the caregiver overview strip and plain-English alert sentences (Devin)

All clinical content, interaction rules, and severity classifications were curated from publicly available drug interaction references by a solo developer and verified by an automated suite of 322 deterministic unit tests. The deterministic nature of the engine means all outputs are reproducible and auditable.

## What Makes RxCheck Judge-Worthy

1. Real Social Good Impact: Medication errors harm millions. This tool puts safety information directly in the hands of patients and caregivers without privacy trade-offs.

2. Technical Excellence: Zero dependencies, zero backend, fully offline, 322 passing tests. The engineering is clean and auditable.

3. Clinical Depth: CYP450 pathway modeling with multi-role enzyme support, cumulative risk scoring, and absorption conflict resolution go beyond simple pairwise checkers.

4. Thoughtful UX: Light/dark editorial clinical theme, responsive design, SVG visualizations with CYP450 enzyme-labeled edges, and a guided demo that walks judges through real scenarios with live findings at every step.

5. Practical Exports: CSV, JSON, and printable caregiver sheets mean the tool fits into existing workflows.

## Screenshots

The app includes five main views:

1. Caregiver overview strip (always visible above the tabs): top interaction sentence, clinician review badge, and ruled day schedule
2. Interactions tab: Severity-categorized interaction cards with mechanisms and pharmacist prompts
3. CYP450 Network tab: SVG diagram showing enzyme-mediated interactions with dashed CYP edges and enzyme labels
4. Schedule tab: 24-hour timeline with spacing-resolved dosing, non-timing major warning surfacing, and export buttons
5. Risk Summary tab: Cumulative QT, bleeding, and serotonergic risk gauges

## Future Roadmap

- Expand medication database to 200+ drugs
- Add drug-food interaction detection
- Implement user-customizable timing preferences
- Add multi-language support
- Create native mobile wrapper for app store distribution

## Team

Solo developer entry for GenHacks 2026.

## Contact

GitHub: https://github.com/draarivpatel-ui/rxcheck
Live App: https://aariv.xyz/rxcheck/
Demo Video: https://youtu.be/FacbIybp--M
