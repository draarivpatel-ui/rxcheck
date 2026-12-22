# RxCheck

Offline Medication Interaction, CYP450 Pathway & Caregiver Schedule Safety Analyzer

Live App: https://aariv.xyz/rxcheck/
Repository: https://github.com/draarivpatel-ui/rxcheck

## What It Does

RxCheck is a zero-backend, offline-first static web app that analyzes medication interactions, detects CYP450 enzyme pathway conflicts, and generates conflict-free 24-hour dosing schedules for caregivers. Everything runs locally in the browser. No data ever leaves the device.

## Features

### Medication Database
- 50 common OTC and prescription medications
- CYP450 substrate/inhibitor/inducer roles for CYP3A4, CYP2D6, CYP2C9, CYP2C19
- QT prolongation risk scoring (0 to 3)
- Bleeding risk scoring (0 to 3)
- Serotonergic load scoring (0 to 3)
- Absorption interaction notes with required spacing

### Interaction Analyzer
- Pairwise and multi-drug interaction detection
- Major, Moderate, and Minor severity classifications
- Mechanism explanations for each interaction
- Actionable "Ask your pharmacist" prompts
- Duplicate therapy detection
- Cumulative risk scoring across QT, bleeding, and serotonergic dimensions

### 24-Hour Dosing & Spacing Optimizer
- Detects absorption conflicts (levothyroxine + calcium/iron, fluoroquinolones + antacids, etc.)
- Auto-generates conflict-free 24-hour pill schedule timelines
- SVG timeline visualization with meal markers
- CSV export for spreadsheets
- JSON export for developers
- Printable caregiver sheet with safety warnings

### CYP450 Network Diagram
- Interactive SVG visualization of drug interactions
- Color-coded nodes: substrates (blue), inhibitors (red), inducers (amber)
- Edge thickness indicates interaction severity

### Patient Presets
1. Senior Polypharmacy: 72-year-old with hypertension, atrial fibrillation, osteoarthritis, and hyperlipidemia
2. Post-Surgery Pain + Anticoagulant: 58-year-old on apixaban with post-op pain management
3. Cold/Flu OTC + SSRI: 34-year-old on sertraline with over-the-counter cold medications
4. Thyroid + Supplements: 45-year-old on levothyroxine with calcium, iron, and PPI

### Guided Judge Demo
Six-step interactive walkthrough that loads a preset, highlights interactions, explores the CYP450 network, generates a schedule, and demonstrates export functions.

## Technology

- Zero external runtime dependencies
- Zero CDNs or external URLs
- Pure HTML, CSS, and JavaScript (ES modules)
- Service worker for offline support
- Responsive at 390px and 1280px
- Light and dark editorial clinical themes
- System fonts only

## Testing

- 259 deterministic unit tests
- Test runner: `node --test tests/`
- Coverage: medication database, interaction engine, scheduling optimizer, export functions, patient presets, guided demo

### Run Tests

```
npm test
```

### Run Checks

```
npm run check
```

Checks validate: JavaScript syntax, zero external runtime URLs, .nojekyll presence, required files, medication count, and documentation format.

## Project Structure

```
rxcheck/
  index.html              Main application shell
  manifest.json           PWA manifest
  sw.js                   Service worker for offline support
  .nojekyll               GitHub Pages zero-config file
  package.json            NPM scripts for test and check
  src/
    data/
      medications.js      50-medication clinical database
      presets.js          4 patient presets + 6-step demo
    engine/
      interactions.js     Pairwise and multi-drug interaction analyzer
      scheduler.js        24-hour dosing and spacing optimizer
    ui/
      app.js              Main application logic
      styles.css          Light/dark editorial clinical theme
  tests/
    medications.test.js   Database validation tests
    interactions.test.js  Interaction engine tests
    scheduler.test.js     Scheduling and export tests
    presets.test.js       Preset and demo tests
  scripts/
    check.js              Pre-submission validation script
```

## Medical Disclaimer

RxCheck is an educational tool only. It is not medical advice, diagnosis, or treatment. Always consult your pharmacist or healthcare provider before making any medication decisions. Do not stop or change medications based on this tool.

## AI-Assisted Development Disclosure

This project was developed with AI assistance as part of GenHacks 2026. The AI assistant helped with code generation, test writing, and documentation. All clinical content was curated from publicly available drug interaction references. The deterministic engine, database, and all decision logic were designed and verified by the development team.

## License

MIT

## Contest

GenHacks 2026, Health / Social Good Track
