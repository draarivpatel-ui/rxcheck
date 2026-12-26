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
    demoScript: 'This 72-year-old takes 6 daily medications. RxCheck identifies the additive blood pressure effects of lisinopril and furosemide, flags the INR elevation risk from combining warfarin with acetaminophen, and shows example timing for pharmacist review.',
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
      moderateCount: 5,
      minorCount: 0,
      keyInteractions: [
        'Levothyroxine + Calcium (absorption - 4hr spacing needed)',
        'Levothyroxine + Iron (absorption - 4hr spacing needed)',
        'Levothyroxine + Omeprazole (absorption - pH dependent)',
        'Ferrous Sulfate + Calcium Carbonate (absorption - 2hr example spacing)',
        'Ferrous Sulfate + Omeprazole (acid suppression - review)',
      ],
      cumulativeRisk: {
        bleeding: 'none',
        qt: 'none',
        serotonergic: 'none',
      },
    },
    demoScript: 'The example spaces levothyroxine from calcium and iron and separates iron from calcium. Acid suppression can still affect absorption. Ask about monitoring.',
  },
];

export const GUIDED_DEMO_STEPS = [
  {
    step: 1,
    title: 'Welcome to RxCheck',
    description: 'The senior example flags bleeding risk with warfarin and regular high doses of acetaminophen. Medication checks run in this browser.',
    action: 'click-next',
    presetId: DEFAULT_PRESET_ID,
    tabId: 'interactions',
  },
  {
    step: 2,
    title: 'Cold/Flu OTC + SSRI',
    description: 'This example combines sertraline with over-the-counter cold remedies. Look for the major warning below.',
    action: 'load-preset',
    presetId: 'cold-flu-ssri',
    tabId: 'interactions',
  },
  {
    step: 3,
    title: 'Review the interaction',
    description: 'Sertraline and dextromethorphan can raise serotonin to dangerous levels. Changing dose times cannot resolve this risk.',
    action: 'observe',
    presetId: 'cold-flu-ssri',
    tabId: 'interactions',
  },
  {
    step: 4,
    title: 'Explore the CYP450 Network',
    description: 'The thick line connects sertraline and dextromethorphan. It marks the major serotonin syndrome warning. Dashed lines show enzyme interactions when present.',
    action: 'click-tab',
    presetId: 'cold-flu-ssri',
    tabId: 'network',
  },
  {
    step: 5,
    title: 'Thyroid + Supplements',
    description: 'Calcium and iron can each interfere with levothyroxine absorption. Calcium can also reduce iron absorption.',
    action: 'load-preset',
    presetId: 'thyroid-supplements',
    tabId: 'interactions',
  },
  {
    step: 6,
    title: 'Review example timing',
    description: 'Compare the time for iron with both calcium doses. Omeprazole can still affect absorption despite spacing. Ask about monitoring.',
    action: 'click-tab',
    presetId: 'thyroid-supplements',
    tabId: 'schedule',
  },
  {
    step: 7,
    title: 'Export for review',
    description: 'Use CSV, JSON or the printable caregiver sheet to discuss the example with a pharmacist. Check for unresolved pairs and unscheduled doses.',
    action: 'observe',
    presetId: 'thyroid-supplements',
    tabId: 'schedule',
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
