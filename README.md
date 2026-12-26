# RxCheck

Offline Medication Interaction, CYP450 Pathway & Caregiver Schedule Safety Analyzer

Live App: https://aariv.xyz/rxcheck/
Repository: https://github.com/draarivpatel-ui/rxcheck
Demo Video: https://youtu.be/XCF5II6a8Y0

## What It Does

RxCheck checks a medication list against a limited set of interaction rules and builds example timing for pharmacist review. The checks run in the browser. Medication inputs stay local. The service worker caches app files and may request missing resources from the host.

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
- Tries to meet directional spacing rules, including ciprofloxacin at least 2 hours before or 6 hours after calcium. The thyroid example separates levothyroxine from calcium and iron by at least 4 hours and keeps calcium and iron at least 2 hours apart.
- Keeps major warnings separate from timing, including omeprazole with clopidogrel. A monitoring notice stays visible for persistent acid suppression.
- Re-validates timing instructions against actual meal slots after conflict shifts (e.g., pre-dinner PPI dosing and lunch/dinner meal alignment)
- Checks same-drug gaps and reports unplaced doses separately. The greedy search can miss a possible arrangement. Completed timing describes the modeled constraints only. Moderate and minor findings remain available for review.
- SVG timeline visualization with meal markers
- CSV includes an educational disclaimer. Incomplete timing produces a review sheet with unresolved pairs and unscheduled doses first. Formula-like fields are quoted and prefixed for spreadsheet import. Spreadsheet handling varies, especially after saving and reopening.
- JSON retains the original field values, warning counts and timing status.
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
- Overview above the detail tabs with a plain-English summary of the highest-ranked finding
- A review badge distinguishes risks that persist despite spacing from timing-sensitive absorption findings
- Major, moderate, minor, and spacing totals that jump straight to the matching detail tab
- Four day sections with example times, spacing notes and an educational warning. On narrow screens a button expands the dose list.
- Quick access to edit medications and clear all

### Guided Judge Demo
The seven-step tour pairs each example with its detail tab. Next and Previous both restore the selected example and view. The inline panel leaves the findings accessible.

## Technology

- Zero external runtime dependencies
- No external runtime libraries or CDN assets
- Pure HTML, CSS, and JavaScript (ES modules)
- Service worker for offline support
- Responsive at 390px and 1280px
- Light and dark editorial clinical themes
- System fonts only

## Testing

- 334 deterministic unit tests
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
    overview.test.js      Caregiver overview and warning count tests
  scripts/
    check.js              Pre-submission validation script
```

## Clinical References

Public references used for selected rules include the following.

- [MedlinePlus guidance on iron supplements](https://medlineplus.gov/ency/article/007478.htm) for separating calcium and iron
- [Plavix labeling, sections 7.1 and 7.2](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=de8b0b67-eb25-4684-83b5-7ad785314227) for clopidogrel activation
- [Pantoprazole crossover study](https://pubmed.ncbi.nlm.nih.gov/37259094/) for monitoring despite timing changes
- FDA Drug Labeling and DailyMed (https://dailymed.nlm.nih.gov/dailymed/) for boxed warnings, contraindications, and drug interaction sections
- Indiana University Flockhart CYP450 Interaction Table (https://drug-interactions.medicine.iu.edu/) for substrate, inhibitor, and inducer classifications
- FDA Drug Development and Drug Interactions guidance for CYP450-mediated interaction mechanisms

## Medical Disclaimer

RxCheck is an educational tool only. It is not medical advice, diagnosis, or treatment. Always consult your pharmacist or healthcare provider before making any medication decisions. Do not stop or change medications based on this tool.

## AI-Assisted Development Disclosure

A solo developer used AI assistance for implementation, testing, the caregiver overview and documentation. The 334 tests exercise software behavior. Clinical validity and individual treatment decisions require professional review.

## License

MIT

## Contest

GenHacks 2026, Healthcare & Environmental Track
