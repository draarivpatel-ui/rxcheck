// RxCheck Patient Presets & Guided Demo
// Pre-configured realistic scenarios for demonstration and testing.

export const DEFAULT_PRESET_ID = 'senior-polypharmacy';

export const PATIENT_PRESETS = [
  {
    id: 'senior-polypharmacy',
    name: 'Senior Polypharmacy',
    description: '72-year-old with hypertension, atrial fibrillation, osteoarthritis, and high cholesterol. Typical complex medication regimen requiring careful interaction monitoring.',
    age: 72,
    avatar: 'SC',
    color: '#0f4c81',
    conditions: ['Hypertension', 'Atrial Fibrillation', 'Osteoarthritis', 'Hyperlipidemia'],
    medications: [
      'warfarin',
      'metoprolol',
      'lisinopril',
      'atorvastatin',
      'furosemide',
      'acetaminophen',
    ],
    expectedFindings: {
      majorCount: 0,
      moderateCount: 1,
      minorCount: 1,
      keyInteractions: [
        'Warfarin + Acetaminophen (INR elevation with high-dose acetaminophen - Moderate)',
        'Lisinopril + Furosemide (additive hypotension - Minor)',
      ],
      cumulativeRisk: {
        bleeding: 'moderate',
        qt: 'low',
        serotonergic: 'none',
      },
    },
    demoScript: 'This 72-year-old takes 6 daily medications. RxCheck identifies the additive blood pressure effects of lisinopril and furosemide, flags the INR elevation risk from combining warfarin with acetaminophen, and generates a schedule that separates interacting drugs appropriately.',
  },
  {
    id: 'post-surgery-anticoagulant',
    name: 'Post-Surgery Pain + Anticoagulant',
    description: '58-year-old recovering from knee replacement surgery. Takes apixaban for DVT prophylaxis, oxycodone for pain, and lorazepam for post-op anxiety and sleep. High risk scenario: opioid + benzodiazepine combination carries an FDA boxed warning.',
    age: 58,
    avatar: 'PS',
    color: '#c0392b',
    conditions: ['Post-Op Knee Replacement', 'DVT Prophylaxis', 'Pain Management', 'Post-Op Anxiety'],
    medications: [
      'apixaban',
      'oxycodone',
      'lorazepam',
      'acetaminophen',
      'ondansetron',
    ],
    expectedFindings: {
      majorCount: 1,
      moderateCount: 0,
      minorCount: 0,
      keyInteractions: [
        'Oxycodone + Lorazepam (opioid + benzodiazepine - FDA boxed warning, MAJOR)',
        'Apixaban bleeding risk (cumulative)',
        'Ondansetron QT risk (cumulative)',
      ],
      cumulativeRisk: {
        bleeding: 'moderate',
        qt: 'low',
        serotonergic: 'low',
      },
    },
    demoScript: 'Post-surgical patient on apixaban (blood thinner) needs pain control and anxiety management. RxCheck flags the MAJOR interaction between oxycodone and lorazepam - the FDA boxed warning combination for profound sedation and respiratory depression. The schedule optimizer and cumulative risk gauges help caregivers understand the full risk picture.',
  },
  {
    id: 'cold-flu-ssri',
    name: 'Cold/Flu OTC + SSRI',
    description: '34-year-old on sertraline for depression catches a bad cold. Reaches for over-the-counter cold medicine. Hidden danger: many OTC products contain serotonergic ingredients.',
    age: 34,
    avatar: 'CF',
    color: '#8a5600',
    conditions: ['Major Depressive Disorder', 'Upper Respiratory Infection'],
    medications: [
      'sertraline',
      'dextromethorphan',
      'pseudoephedrine',
      'acetaminophen',
      'guaifenesin',
      'diphenhydramine',
    ],
    expectedFindings: {
      majorCount: 1,
      moderateCount: 0,
      minorCount: 0,
      keyInteractions: [
        'Sertraline + Dextromethorphan (serotonin syndrome - MAJOR)',
      ],
      cumulativeRisk: {
        bleeding: 'low',
        qt: 'moderate',
        serotonergic: 'high',
      },
    },
    demoScript: 'A patient on sertraline picks up a typical cold remedy containing dextromethorphan. RxCheck immediately flags the MAJOR serotonin syndrome risk. This scenario shows how OTC medications can be dangerous with prescription drugs - and how RxCheck helps caregivers catch these hidden interactions.',
  },
  {
    id: 'thyroid-supplements',
    name: 'Thyroid + Supplements',
    description: '45-year-old with hypothyroidism takes levothyroxine plus calcium and iron supplements for bone health and anemia. Classic absorption conflict scenario.',
    age: 45,
    avatar: 'TS',
    color: '#07534e',
    conditions: ['Hypothyroidism', 'Osteopenia', 'Iron Deficiency Anemia'],
    medications: [
      'levothyroxine',
      'calcium-carbonate',
      'ferrous-sulfate',
      'vitamin-d3',
      'omeprazole',
    ],
    expectedFindings: {
      majorCount: 0,
      moderateCount: 3,
      minorCount: 0,
      keyInteractions: [
        'Levothyroxine + Calcium (absorption - 4hr spacing needed)',
        'Levothyroxine + Iron (absorption - 4hr spacing needed)',
        'Levothyroxine + Omeprazole (absorption - pH dependent)',
      ],
      cumulativeRisk: {
        bleeding: 'none',
        qt: 'none',
        serotonergic: 'none',
      },
    },
    demoScript: 'Levothyroxine absorption is notoriously sensitive to calcium, iron, and stomach acid. RxCheck detects all three absorption conflicts and automatically generates a schedule that separates levothyroxine (6 AM, empty stomach) from calcium and iron (4+ hours later), ensuring optimal thyroid medication absorption.',
  },
];

export const GUIDED_DEMO_STEPS = [
  {
    step: 1,
    title: 'Welcome to RxCheck',
    description: 'RxCheck is an offline-first medication safety analyzer. Everything runs locally in your browser - no data ever leaves your device. Let us walk through a real scenario.',
    action: 'click-next',
    highlight: null,
  },
  {
    step: 2,
    title: 'Load a Patient Preset',
    description: 'Click on "Cold/Flu OTC + SSRI" preset. This loads a 34-year-old on sertraline (an SSRI antidepressant) who has added typical cold medications. Watch the medication list populate instantly.',
    action: 'load-preset',
    presetId: 'cold-flu-ssri',
    highlight: '#preset-cold-flu-ssri',
  },
  {
    step: 3,
    title: 'Interaction Analysis Appears',
    description: 'RxCheck instantly analyzes all medication pairs. See the MAJOR interaction flagged between sertraline and dextromethorphan - a serotonin syndrome risk that many patients and caregivers miss. The cumulative serotonergic load gauge shows HIGH risk.',
    action: 'observe',
    highlight: '#interaction-results',
  },
  {
    step: 4,
    title: 'Explore the CYP450 Network',
    description: 'Switch to the Network tab. The SVG diagram shows how medications interact through CYP450 enzyme pathways. Red nodes indicate inhibitors, blue nodes are substrates. Hover over connections to see mechanisms.',
    action: 'click-tab',
    tabId: 'network',
    highlight: '#tab-network',
  },
  {
    step: 5,
    title: 'Load the Thyroid Preset',
    description: 'Now load the "Thyroid + Supplements" preset. This 45-year-old takes levothyroxine with calcium, iron, and a PPI - a classic absorption conflict scenario. Watch as RxCheck flags all three levothyroxine absorption interactions.',
    action: 'load-preset',
    presetId: 'thyroid-supplements',
    highlight: '#preset-thyroid-supplements',
  },
  {
    step: 6,
    title: 'Generate a Safe Schedule',
    description: 'Click the Schedule tab. RxCheck automatically generates a 24-hour timeline that spaces interacting medications. Watch how levothyroxine is placed at 6 AM on an empty stomach, with calcium and iron moved 4+ hours away to ensure optimal absorption.',
    action: 'click-tab',
    tabId: 'schedule',
    highlight: '#tab-schedule',
  },
  {
    step: 7,
    title: 'Export & Share',
    description: 'Export the schedule as CSV for spreadsheets, JSON for developers, or a printable caregiver sheet. Everything works offline - no internet required. RxCheck: medication safety that respects your privacy.',
    action: 'observe',
    highlight: '#export-buttons',
  },
];

/**
 * Get a preset by ID
 */
export function getPreset(presetId) {
  return PATIENT_PRESETS.find((p) => p.id === presetId) || null;
}

/**
 * Get all presets
 */
export function getAllPresets() {
  return PATIENT_PRESETS;
}

/**
 * Get demo steps
 */
export function getDemoSteps() {
  return GUIDED_DEMO_STEPS;
}

/**
 * Validate a preset's medications exist in the database
 */
export function validatePreset(preset, medicationsDb) {
  const errors = [];
  for (const medId of preset.medications) {
    if (!medicationsDb[medId]) {
      errors.push(`Unknown medication: ${medId}`);
    }
  }
  return {
    valid: errors.length === 0,
    errors,
  };
}
