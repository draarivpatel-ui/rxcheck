# RxCheck

Offline Medication Interaction, CYP450 Pathway & Caregiver Schedule Safety Analyzer

Live App: https://aariv.xyz/rxcheck/
Repository: https://github.com/draarivpatel-ui/rxcheck
Demo Video: https://youtu.be/FacbIybp--M

## What It Does

RxCheck is a zero-backend, offline-first static web app that analyzes medication interactions, detects CYP450 enzyme pathway conflicts, and generates 24-hour dosing schedules that resolve spacing/timing conflicts while surfacing non-timing major clinical warnings for caregivers. Everything runs locally in the browser. No data ever leaves the device.

## Features

### Medication Database
- 54 common OTC and prescription medications plus custom medication entry with drug-class selection
- CYP450 substrate/inhibitor/inducer roles for CYP3A4, CYP2D6, CYP2C9, CYP2C19, CYP1A2
- Supports multiple roles per enzyme (e.g., fluoxetine is both a CYP2D6 substrate and inhibitor)
- Educational Heuristic Burden Index weights (0 to 3) for QT prolongation, bleeding, and serotonergic load
- Directional absorption interaction notes with asymmetric spacing (e.g., ciprofloxacin 2h before or 6h after divalent cations)

### Interaction Analyzer
- Pairwise, class-based (for custom medications), and multi-drug interaction detection
- Major, Moderate, Minor, and Beneficial / No Interaction Concern classifications
- Mechanism explanations, concise clinical source citations (FDA Label / DailyMed, Flockhart CYP450 Table), and actionable "Ask your pharmacist" prompts
- Duplicate therapy detection
- Cumulative Educational Heuristic Burden Index (not a validated clinical risk score) across QT, bleeding, and serotonergic dimensions
- CYP450 enzyme-mediated interaction detection (inhibition and induction)

### 24-Hour Dosing & Spacing Optimizer
- Detects timing-resolvable absorption conflicts including directional chelation spacing (ciprofloxacin 2h before / 6h after cations, levothyroxine 4h spacing, tetracyclines 2h before / 4h after cations)
- Never treats major non-timing interactions (such as omeprazole + clopidogrel CYP2C19 inhibition, warfarin + aspirin bleeding risk, or oxycodone + lorazepam CNS/respiratory depression) as resolved by spacing; surfaces an active clinical alert banner in the schedule and printable sheet
- Re-validates timing instructions against actual meal slots after conflict shifts (e.g., pre-dinner PPI dosing and lunch/dinner meal alignment)
- Auto-generates 24-hour pill schedule timelines that resolve spacing/timing conflicts while surfacing non-timing major clinical warnings, with deterministic per-drug color coding
- SVG timeline visualization with meal markers
- CSV export for spreadsheets
- JSON export for developers
- Printable caregiver sheet with safety warnings

### CYP450 Network Diagram
- Interactive SVG visualization of drug interactions
- Color-coded nodes: substrates (blue), inhibitors (red), inducers (amber)
- Edge thickness indicates interaction severity
- CYP450 enzyme-mediated edges shown as dashed lines with enzyme labels
- Enzyme role badges displayed under each node

### Patient Presets
1. Senior Polypharmacy: 72-year-old with hypertension, atrial fibrillation, osteoarthritis, and hyperlipidemia
2. Post-Surgery Pain + Anticoagulant: 58-year-old on apixaban with oxycodone and lorazepam (FDA boxed warning combination)
3. Cold/Flu OTC + SSRI: 34-year-old on sertraline with over-the-counter cold medications
4. Thyroid + Supplements: 45-year-old on levothyroxine with calcium, iron, and PPI

### Caregiver Overview
- Always-visible overview strip above the detail tabs, showing the single most important interaction as one plain-English caregiver sentence
- Amber clinician review badge when spacing cannot resolve the top finding, or a spacing-can-help badge for absorption conflicts the schedule resolves
- Major, moderate, minor, and spacing totals that jump straight to the matching detail tab
- A ruled four-column day schedule (Morning, Midday, Evening, Bedtime) with real dose times, asymmetric spacing pills, and a visible example-not-prescription note
- Quick access to edit medications and clear all

### Guided Judge Demo
Seven-step interactive walkthrough that loads presets, highlights interactions, explores the CYP450 network, generates a schedule, and demonstrates export functions. Every step shows real live findings from the loaded preset.

## Technology

- Zero external runtime dependencies
- Zero CDNs or external URLs
- Pure HTML, CSS, and JavaScript (ES modules)
- Service worker for offline support
- Responsive at 390px and 1280px
- Light and dark editorial clinical themes
- System fonts only

## Testing

- 322 deterministic unit tests
- Test runner: `node --test tests/`
- Coverage: medication database, custom medication entry and class-based rules, interaction engine, source citations, directional scheduling optimizer, instruction-time validation, non-timing major interaction alerts, export functions, patient presets, guided demo, CYP450 pathway analysis
- Regression tests assert every preset's expected findings exactly match engine output
- Regression tests assert every interaction rule references only existing medication IDs
- Regression tests assert all defaultTimes hours are in valid 0-23 range

### Run Locally

Serve the folder locally (ES modules require HTTP):

```
python3 -m http.server 8000
```

Then open http://localhost:8000/ in any modern browser. The app loads the Senior Polypharmacy preset automatically. Click "Show me" in the header for the guided walkthrough.

### Run Tests

```
npm test
```

### Run Checks

```
npm run check
```

Checks validate: JavaScript syntax, zero external runtime URLs, .nojekyll presence, required files, medication count, and documentation format. 36 checks passed, zero warnings, zero errors.

## Project Structure

```
rxcheck/
  index.html              Main application shell
  LICENSE                 MIT License
  manifest.json           PWA manifest
  sw.js                   Service worker for offline support
  .nojekyll               GitHub Pages zero-config file
  package.json            NPM scripts for test and check
  src/
    data/
      medications.js      54-medication clinical database
      presets.js          4 patient presets + 7-step demo
    engine/
      interactions.js     Pairwise and multi-drug interaction analyzer
      scheduler.js        24-hour dosing and spacing optimizer
    ui/
      app.js              Main application logic
      overview.js         Caregiver overview helpers (plain-English top alert)
      styles.css          Light/dark editorial clinical theme
  tests/
    medications.test.js   Database validation tests
    interactions.test.js  Interaction engine tests
    scheduler.test.js     Scheduling and export tests
    presets.test.js       Preset and demo tests
    overview.test.js      Caregiver overview and clinical safety flag tests
  scripts/
    check.js              Pre-submission validation script
```

## Clinical References

Interaction rules, CYP450 roles, and severity classifications were curated from publicly available sources:

- FDA Drug Labeling and DailyMed (https://dailymed.nlm.nih.gov/dailymed/) for boxed warnings, contraindications, and drug interaction sections
- Indiana University Flockhart CYP450 Interaction Table (https://drug-interactions.medicine.iu.edu/) for substrate, inhibitor, and inducer classifications
- FDA Drug Development and Drug Interactions guidance for CYP450-mediated interaction mechanisms

## Medical Disclaimer

RxCheck is an educational tool only. It is not medical advice, diagnosis, or treatment. Always consult your pharmacist or healthcare provider before making any medication decisions. Do not stop or change medications based on this tool.

## AI-Assisted Development Disclosure

This project was developed with AI assistance as part of GenHacks 2026. AI coding assistance under human direction helped with code generation, test writing, the caregiver overview design, and documentation. All clinical content was curated from publicly available drug interaction references. The deterministic engine, database, and all decision logic were designed by a solo developer and verified by an automated test suite of 322 deterministic unit tests.

## License

MIT

## Contest

GenHacks 2026, Healthcare & Environmental Track
