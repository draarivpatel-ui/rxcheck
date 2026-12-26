# RxCheck: Devpost Submission Pack

GenHacks 2026, Healthcare & Environmental Track

## Project Name

RxCheck

## Tagline

Offline Medication Interaction, CYP450 Pathway & Caregiver Schedule Safety Analyzer

## Live URL

https://aariv.xyz/rxcheck/

## Demo Video

https://youtu.be/XCF5II6a8Y0

## Repository URL

https://github.com/draarivpatel-ui/rxcheck

## Track

Healthcare & Environmental

## Problem Statement

Caregivers managing several prescriptions may need to check a list offline and bring questions about timing and interactions to a pharmacist.

## Solution

RxCheck runs medication checks in the browser. It offers the following features.

1. A database of 54 medications with rule references. Custom entries support limited class-based checks and have no individual CYP profiles.
2. CYP450 enzyme pathway visualization showing substrate, inhibitor, and inducer relationships across five enzyme pathways (CYP3A4, CYP2D6, CYP2C9, CYP2C19, CYP1A2)
3. An example timeline that attempts directional spacing and flags unresolved pairs, unscheduled doses and major warnings separately
4. Educational Heuristic Burden Index (not a validated clinical risk score) for QT prolongation, bleeding, and serotonergic load
5. CSV, JSON, and printable caregiver sheet exports
6. Four realistic patient presets and a seven-step guided demo for judges
7. A caregiver overview above the detail tabs with a top finding, review badges and four day sections. The dose list expands on mobile.

Medication inputs stay in the browser. Users can download files to discuss the results with a pharmacist.

## Key Innovations

### Deterministic Clinical Engine
The rules cover selected interactions, duplicate therapies and five enzyme pathways. When a prodrug has no specific CYP rule, the app flags its activation pathway for pharmacist review.

### Spacing-Aware Schedule Optimizer
The scheduler tries the most restrictive medicines first. The thyroid example separates levothyroxine from iron and calcium, then checks the gap between iron and calcium. Acid suppression still calls for monitoring. If a dose cannot be placed, the app lists it separately and marks the CSV for review. The search can miss a possible arrangement.

### Privacy-First Architecture
The service worker caches the app files for offline use. Cache misses can fetch resources from the host. Medication checks run locally.

### Caregiver-Centric Design
The printable caregiver sheet generates a clean, large-print schedule with medication names, doses, times, and special instructions. This addresses a real pain point for family caregivers managing medications for elderly relatives.

## Technical Details

- Frontend: Vanilla JavaScript (ES modules), HTML5, CSS3
- Backend: None (static files only)
- Storage: localStorage for theme preference only
- Offline: Service worker with cache-first strategy
- Testing: 334 deterministic unit tests using node:test
- Dependencies: Zero runtime dependencies
- Hosting: GitHub Pages with .nojekyll for zero-config deployment

## Testing

- Total tests: 334
- Passing: 334
- Failing: 0
- Test command: `npm test`
- Check command: `npm run check` (36 checks passed, zero warnings, zero errors)

Test coverage includes:
- Medication database and custom medication validation tests including CYP450 role integrity, directional absorption notes, defaultTimes range validation, and drug class consistency
- Interaction engine tests covering known major interactions (warfarin + aspirin, SSRI + tramadol, statin + clarithromycin, oxycodone + lorazepam, etc.), class-based custom medication rules, source citations, beneficial classification, CYP450 enzyme-mediated detection, and rule-to-database referential integrity
- Scheduling optimizer tests including directional chelation spacing, meal-aware instruction consistency, non-timing major interaction alerts, and spacing verification
- Export format tests (CSV, JSON, printable HTML)
- Preset and guided demo tests including automated verification that every preset's expected findings exactly match engine output

## Clinical References

Public references used for selected rules include the following.

- [MedlinePlus guidance on iron supplements](https://medlineplus.gov/ency/article/007478.htm) for separating calcium and iron
- [Plavix labeling, sections 7.1 and 7.2](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=de8b0b67-eb25-4684-83b5-7ad785314227) for clopidogrel activation
- [Pantoprazole crossover study](https://pubmed.ncbi.nlm.nih.gov/37259094/) for monitoring despite timing changes
- FDA Drug Labeling and DailyMed (https://dailymed.nlm.nih.gov/dailymed/) for boxed warnings, contraindications, and drug interaction sections
- Indiana University Flockhart CYP450 Interaction Table (https://drug-interactions.medicine.iu.edu/) for substrate, inhibitor, and inducer classifications
- FDA Drug Development and Drug Interactions guidance for CYP450-mediated interaction mechanisms

## AI-Assisted Development Disclosure

This project was developed with AI assistance. AI coding assistance under human direction helped with:

- Code generation for the interaction engine, scheduling optimizer, and UI
- Writing the 334 unit tests
- Creating documentation and this submission pack
- Designing the CSS theme system
- Building the caregiver overview strip and plain-English alert sentences

The 334 tests check implemented logic and examples. The app has limited coverage and has not been clinically validated.

## What Makes RxCheck Judge-Worthy

1. Caregivers can prepare questions for a pharmacist using a local example.

2. The app uses no backend or external runtime libraries and has 334 passing tests.

3. Pairwise findings appear alongside CYP450 pathways, educational burden indicators and spacing checks.

4. The inline tour uses the same presets and interaction findings as the rest of the app.

5. CSV, JSON and printable sheets retain warnings for review.

## Screenshots

The app includes five main views:

1. Caregiver overview above the tabs with the top finding, review badge and example schedule
2. Interactions tab: Severity-categorized interaction cards with mechanisms and pharmacist prompts
3. CYP450 Network tab: SVG diagram showing enzyme-mediated interactions with dashed CYP edges and enzyme labels
4. Schedule tab with example timing, unplaced doses, review warnings and export buttons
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
Demo Video: https://youtu.be/XCF5II6a8Y0
