# RxCheck: Devpost Submission Pack

GenHacks 2026, Health / Social Good Track

## Project Name

RxCheck

## Tagline

Offline Medication Interaction, CYP450 Pathway & Caregiver Schedule Safety Analyzer

## Live URL

https://aariv.xyz/rxcheck/

## Repository URL

https://github.com/draarivpatel-ui/rxcheck

## Track

Health / Social Good

## Problem Statement

Medication errors are a leading cause of preventable harm, especially for seniors managing multiple prescriptions and caregivers coordinating complex schedules. Existing interaction checkers require internet connectivity, raise privacy concerns by sending health data to remote servers, and often bury critical warnings under layers of disclaimers. Caregivers managing medications for elderly parents or disabled family members need a tool that works offline, respects privacy, and produces actionable schedules.

## Solution

RxCheck is a zero-backend, offline-first static web app that runs entirely in the browser. It provides:

1. Instant interaction analysis across 50 common medications with Major, Moderate, and Minor severity ratings
2. CYP450 enzyme pathway visualization showing substrate, inhibitor, and inducer relationships
3. Automatic 24-hour schedule generation that resolves absorption conflicts (levothyroxine + calcium, fluoroquinolones + antacids, etc.)
4. Cumulative risk scoring for QT prolongation, bleeding, and serotonergic load
5. CSV, JSON, and printable caregiver sheet exports
6. Four realistic patient presets and a six-step guided demo for judges

All processing happens locally. No health data ever leaves the device. The app works fully offline after first load thanks to a service worker.

## Key Innovations

### Deterministic Clinical Engine
Unlike AI-based checkers that may hallucinate or vary between runs, RxCheck uses a curated deterministic database and rule engine. Every interaction result is reproducible and auditable. The engine covers 50 medications with CYP450 roles, QT risk, bleeding risk, and serotonergic load across four major enzyme pathways (CYP3A4, CYP2D6, CYP2C9, CYP2C19).

### Conflict-Free Schedule Optimizer
The scheduling algorithm detects absorption conflicts and automatically spaces medications to avoid them. For example, it places levothyroxine at 6 AM on an empty stomach and moves calcium and iron supplements at least 4 hours away. The optimizer uses a constraint-resolution approach that prioritizes restrictive medications first.

### Privacy-First Architecture
Zero backend means zero data collection. The app makes no network requests after initial load. This is critical for health applications where privacy is paramount. The service worker caches all resources for full offline functionality.

### Caregiver-Centric Design
The printable caregiver sheet generates a clean, large-print schedule with medication names, doses, times, and special instructions. This addresses a real pain point for family caregivers managing medications for elderly relatives.

## Technical Details

- Frontend: Vanilla JavaScript (ES modules), HTML5, CSS3
- Backend: None (static files only)
- Storage: localStorage for theme preference only
- Offline: Service worker with cache-first strategy
- Testing: 259 deterministic unit tests using node:test
- Dependencies: Zero runtime dependencies
- Hosting: GitHub Pages with .nojekyll for zero-config deployment

## Testing

- Total tests: 259
- Passing: 259
- Failing: 0
- Test command: `npm test`
- Check command: `npm run check`

Test coverage includes:
- 50+ medication database validation tests
- 80+ interaction engine tests covering known major interactions (warfarin + aspirin, SSRI + tramadol, statin + clarithromycin, etc.)
- 40+ scheduling optimizer tests including conflict resolution and spacing verification
- 30+ export format tests (CSV, JSON, printable HTML)
- 20+ preset and guided demo tests

## AI-Assisted Development Disclosure

This project was developed with AI assistance. The AI assistant (Mistral Vibe) helped with:

- Code generation for the interaction engine, scheduling optimizer, and UI
- Writing the 259 unit tests
- Creating documentation and this submission pack
- Designing the CSS theme system

All clinical content, interaction rules, and severity classifications were curated from publicly available drug interaction references and verified by the development team. The deterministic nature of the engine means all outputs are reproducible and auditable.

## What Makes RxCheck Judge-Worthy

1. Real Social Good Impact: Medication errors harm millions. This tool puts safety information directly in the hands of patients and caregivers without privacy trade-offs.

2. Technical Excellence: Zero dependencies, zero backend, fully offline, 259 passing tests. The engineering is clean and auditable.

3. Clinical Depth: CYP450 pathway modeling, cumulative risk scoring, and absorption conflict resolution go beyond simple pairwise checkers.

4. Thoughtful UX: Light/dark editorial clinical theme, responsive design, SVG visualizations, and a guided demo that walks judges through real scenarios.

5. Practical Exports: CSV, JSON, and printable caregiver sheets mean the tool fits into existing workflows.

## Screenshots

The app includes four main views:

1. Interactions tab: Severity-categorized interaction cards with mechanisms and pharmacist prompts
2. CYP450 Network tab: SVG diagram showing enzyme-mediated interactions
3. Schedule tab: 24-hour timeline with conflict-free dosing and export buttons
4. Risk Summary tab: Cumulative QT, bleeding, and serotonergic risk gauges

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
