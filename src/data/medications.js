// RxCheck Medication Database
// Curated deterministic data for common OTC & prescription medications.
// Educational reference only. Not medical advice.

export const CYP_ENZYMES = ['CYP3A4', 'CYP2D6', 'CYP2C9', 'CYP2C19', 'CYP1A2'];

export const DRUG_CLASSES = {
  NSAID: 'NSAID',
  ANTICOAGULANT: 'Anticoagulant',
  ANTIPLATELET: 'Antiplatelet',
  SSRI: 'SSRI',
  SNRI: 'SNRI',
  STATIN: 'Statin',
  PPI: 'Proton Pump Inhibitor',
  LEVOTHYROXINE: 'Thyroid Hormone',
  CALCIUM: 'Calcium Supplement',
  IRON: 'Iron Supplement',
  ANTACID: 'Antacid',
  FLUOROQUINOLONE: 'Fluoroquinolone Antibiotic',
  MACROLIDE: 'Macrolide Antibiotic',
  ANTIBIOTIC_TETRACYCLINE: 'Tetracycline Antibiotic',
  OPIOID: 'Opioid Analgesic',
  BENZODIAZEPINE: 'Benzodiazepine',
  BETA_BLOCKER: 'Beta Blocker',
  ACE_INHIBITOR: 'ACE Inhibitor',
  DIURETIC: 'Diuretic',
  METFORMIN: 'Biguanide',
  ANTIHISTAMINE: 'Antihistamine',
  DECONGESTANT: 'Decongestant',
  ANALGESIC: 'Analgesic/Antipyretic',
  CORTICOSTEROID: 'Corticosteroid',
  ANTICONVULSANT: 'Anticonvulsant',
  ANTIARRHYTHMIC: 'Antiarrhythmic',
  ANTIPSYCHOTIC: 'Antipsychotic',
  TRIPTAN: 'Triptan',
  MUSCLE_RELAXANT: 'Muscle Relaxant',
  VITAMIN: 'Vitamin Supplement',
  HERBAL: 'Herbal Supplement',
  CALCIUM_CHANNEL_BLOCKER: 'Calcium Channel Blocker',
  H2_BLOCKER: 'H2 Blocker',
};

// Each medication entry:
// id, name, generic, drugClass, typicalDose, dosesPerDay, defaultTimes (hours in 24h format, 0-23),
// cypRoles: { enzyme: ['substrate'|'inhibitor'|'inducer', ...] } - array supports multiple roles per enzyme
// qtRisk: 0 (none) | 1 (low) | 2 (moderate) | 3 (high)
// bleedingRisk: 0 | 1 | 2 | 3
// serotonergicLoad: 0 | 1 | 2 | 3
// absorptionNotes: array of { interactsWith: [drugIds or classes], mechanism, spacing: hours, minHoursBefore?: hours, minHoursAfter?: hours }
// duplicatesWith: array of drug classes that represent duplicate therapy
// notes: string

export const MEDICATIONS = [
  // === Cardiovascular ===
  {
    id: 'warfarin',
    name: 'Warfarin',
    generic: 'warfarin sodium',
    drugClass: DRUG_CLASSES.ANTICOAGULANT,
    typicalDose: '5 mg',
    dosesPerDay: 1,
    defaultTimes: [18],
    cypRoles: { CYP3A4: ['substrate'], CYP2C9: ['substrate'], CYP2C19: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 3,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.ANTICOAGULANT, DRUG_CLASSES.ANTIPLATELET],
    notes: 'Narrow therapeutic index. INR monitoring required.',
  },
  {
    id: 'aspirin',
    name: 'Aspirin',
    generic: 'acetylsalicylic acid',
    drugClass: DRUG_CLASSES.ANTIPLATELET,
    typicalDose: '81 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 2,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.NSAID, DRUG_CLASSES.ANTIPLATELET],
    notes: 'Low-dose for cardioprotection; higher doses for pain/fever.',
  },
  {
    id: 'clopidogrel',
    prodrug: true,
    name: 'Clopidogrel',
    generic: 'clopidogrel bisulfate',
    drugClass: DRUG_CLASSES.ANTIPLATELET,
    typicalDose: '75 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: { CYP2C19: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 2,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.ANTIPLATELET, DRUG_CLASSES.ANTICOAGULANT],
    notes: 'Prodrug activated by CYP2C19. Ask a pharmacist to review potential interactions.',
  },
  {
    id: 'apixaban',
    name: 'Apixaban',
    generic: 'apixaban',
    drugClass: DRUG_CLASSES.ANTICOAGULANT,
    typicalDose: '5 mg',
    dosesPerDay: 2,
    defaultTimes: [8, 20],
    cypRoles: { CYP3A4: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 3,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.ANTICOAGULANT, DRUG_CLASSES.ANTIPLATELET],
    notes: 'Direct oral anticoagulant (DOAC). Avoid with strong CYP3A4 inhibitors.',
  },
  {
    id: 'lisinopril',
    name: 'Lisinopril',
    generic: 'lisinopril',
    drugClass: DRUG_CLASSES.ACE_INHIBITOR,
    typicalDose: '10 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.ACE_INHIBITOR],
    notes: 'May cause dry cough. Monitor potassium.',
  },
  {
    id: 'metoprolol',
    name: 'Metoprolol',
    generic: 'metoprolol tartrate/succinate',
    drugClass: DRUG_CLASSES.BETA_BLOCKER,
    typicalDose: '50 mg',
    dosesPerDay: 2,
    defaultTimes: [8, 20],
    cypRoles: { CYP2D6: ['substrate'] },
    qtRisk: 1,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.BETA_BLOCKER],
    notes: 'CYP2D6 substrate. Poor metabolizers may need dose adjustment.',
  },
  {
    id: 'amiodarone',
    name: 'Amiodarone',
    generic: 'amiodarone HCl',
    drugClass: DRUG_CLASSES.ANTIARRHYTHMIC,
    typicalDose: '200 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: { CYP3A4: ['substrate'], CYP2C9: ['inhibitor'], CYP2D6: ['inhibitor'] },
    qtRisk: 3,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.ANTIARRHYTHMIC],
    notes: 'High QT risk. Inhibits multiple CYPs. Long half-life.',
  },
  {
    id: 'furosemide',
    name: 'Furosemide',
    generic: 'furosemide',
    drugClass: DRUG_CLASSES.DIURETIC,
    typicalDose: '40 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: {},
    qtRisk: 1,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.DIURETIC],
    notes: 'Loop diuretic. Monitor electrolytes (K+, Na+).',
  },
  {
    id: 'amlodipine',
    name: 'Amlodipine',
    generic: 'amlodipine besylate',
    drugClass: DRUG_CLASSES.CALCIUM_CHANNEL_BLOCKER,
    typicalDose: '5 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: { CYP3A4: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.CALCIUM_CHANNEL_BLOCKER],
    notes: 'Calcium channel blocker. CYP3A4 substrate. Monitor for hypotension with CYP3A4 inhibitors.',
  },

  // === Diabetes ===
  {
    id: 'metformin',
    name: 'Metformin',
    generic: 'metformin HCl',
    drugClass: DRUG_CLASSES.METFORMIN,
    typicalDose: '500 mg',
    dosesPerDay: 2,
    defaultTimes: [8, 18],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.METFORMIN],
    notes: 'Take with meals to reduce GI upset. Hold before contrast imaging.',
  },

  // === Cholesterol ===
  {
    id: 'atorvastatin',
    name: 'Atorvastatin',
    generic: 'atorvastatin calcium',
    drugClass: DRUG_CLASSES.STATIN,
    typicalDose: '20 mg',
    dosesPerDay: 1,
    defaultTimes: [20],
    cypRoles: { CYP3A4: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.STATIN],
    notes: 'CYP3A4 substrate. Avoid grapefruit. Risk of myopathy with inhibitors.',
  },
  {
    id: 'simvastatin',
    name: 'Simvastatin',
    generic: 'simvastatin',
    drugClass: DRUG_CLASSES.STATIN,
    typicalDose: '20 mg',
    dosesPerDay: 1,
    defaultTimes: [20],
    cypRoles: { CYP3A4: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.STATIN],
    notes: 'Take in evening. High sensitivity to CYP3A4 inhibitors.',
  },
  {
    id: 'pravastatin',
    name: 'Pravastatin',
    generic: 'pravastatin sodium',
    drugClass: DRUG_CLASSES.STATIN,
    typicalDose: '40 mg',
    dosesPerDay: 1,
    defaultTimes: [20],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.STATIN],
    notes: 'Not significantly metabolized by CYP450. Fewer interactions.',
  },

  // === Mental Health ===
  {
    id: 'sertraline',
    name: 'Sertraline',
    generic: 'sertraline HCl',
    drugClass: DRUG_CLASSES.SSRI,
    typicalDose: '50 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: { CYP2D6: ['substrate'], CYP2C19: ['substrate'] },
    qtRisk: 1,
    bleedingRisk: 1,
    serotonergicLoad: 3,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.SSRI, DRUG_CLASSES.SNRI],
    notes: 'SSRI. Serotonergic. Bleeding risk with NSAIDs/anticoagulants.',
  },
  {
    id: 'fluoxetine',
    name: 'Fluoxetine',
    generic: 'fluoxetine HCl',
    drugClass: DRUG_CLASSES.SSRI,
    typicalDose: '20 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: { CYP2D6: ['substrate', 'inhibitor'], CYP2C19: ['inhibitor'] },
    qtRisk: 1,
    bleedingRisk: 1,
    serotonergicLoad: 3,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.SSRI, DRUG_CLASSES.SNRI],
    notes: 'Potent CYP2D6 inhibitor. Long half-life.',
  },
  {
    id: 'escitalopram',
    name: 'Escitalopram',
    generic: 'escitalopram oxalate',
    drugClass: DRUG_CLASSES.SSRI,
    typicalDose: '10 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: { CYP2C19: ['substrate'], CYP3A4: ['substrate'], CYP2D6: ['substrate'] },
    qtRisk: 2,
    bleedingRisk: 1,
    serotonergicLoad: 3,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.SSRI, DRUG_CLASSES.SNRI],
    notes: 'QT prolongation risk at higher doses. Max 20mg/day.',
  },
  {
    id: 'venlafaxine',
    name: 'Venlafaxine',
    generic: 'venlafaxine HCl',
    drugClass: DRUG_CLASSES.SNRI,
    typicalDose: '75 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: { CYP2D6: ['substrate'] },
    qtRisk: 1,
    bleedingRisk: 1,
    serotonergicLoad: 3,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.SSRI, DRUG_CLASSES.SNRI],
    notes: 'SNRI. Monitor blood pressure. Serotonergic.',
  },
  {
    id: 'tramadol',
    name: 'Tramadol',
    generic: 'tramadol HCl',
    drugClass: DRUG_CLASSES.OPIOID,
    typicalDose: '50 mg',
    dosesPerDay: 4,
    defaultTimes: [8, 14, 20, 23],
    cypRoles: { CYP2D6: ['substrate'], CYP3A4: ['substrate'] },
    qtRisk: 1,
    bleedingRisk: 0,
    serotonergicLoad: 2,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.OPIOID],
    notes: 'Weak opioid + SNRI activity. Seizure risk. Serotonin syndrome risk with SSRIs.',
  },
  {
    id: 'oxycodone',
    name: 'Oxycodone',
    generic: 'oxycodone HCl',
    drugClass: DRUG_CLASSES.OPIOID,
    typicalDose: '5 mg',
    dosesPerDay: 4,
    defaultTimes: [8, 14, 20, 23],
    cypRoles: { CYP2D6: ['substrate'], CYP3A4: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.OPIOID],
    notes: 'CYP2D6 and CYP3A4 substrate. Respiratory depression risk.',
  },
  {
    id: 'lorazepam',
    name: 'Lorazepam',
    generic: 'lorazepam',
    drugClass: DRUG_CLASSES.BENZODIAZEPINE,
    typicalDose: '0.5 mg',
    dosesPerDay: 3,
    defaultTimes: [8, 14, 20],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.BENZODIAZEPINE],
    notes: 'Not CYP-metabolized (glucuronidation). Fall risk in elderly.',
  },
  {
    id: 'quetiapine',
    name: 'Quetiapine',
    generic: 'quetiapine fumarate',
    drugClass: DRUG_CLASSES.ANTIPSYCHOTIC,
    typicalDose: '25 mg',
    dosesPerDay: 2,
    defaultTimes: [8, 20],
    cypRoles: { CYP3A4: ['substrate'] },
    qtRisk: 2,
    bleedingRisk: 0,
    serotonergicLoad: 1,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.ANTIPSYCHOTIC],
    notes: 'CYP3A4 substrate. QT prolongation risk. Sedating.',
  },

  // === Thyroid ===
  {
    id: 'levothyroxine',
    name: 'Levothyroxine',
    generic: 'levothyroxine sodium',
    drugClass: DRUG_CLASSES.LEVOTHYROXINE,
    typicalDose: '50 mcg',
    dosesPerDay: 1,
    defaultTimes: [6],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [
      {
        interactsWith: ['calcium-carbonate', 'ferrous-sulfate', 'calcium', 'iron', DRUG_CLASSES.CALCIUM, DRUG_CLASSES.IRON],
        mechanism: 'Calcium and iron bind levothyroxine in the gut, reducing absorption by up to 40%.',
        spacing: 4,
        minHoursBefore: 4,
        minHoursAfter: 4,
      },
      {
        interactsWith: [DRUG_CLASSES.ANTACID, DRUG_CLASSES.PPI],
        mechanism: 'Altered gastric pH reduces levothyroxine dissolution and absorption.',
        spacing: 4,
        minHoursBefore: 4,
        minHoursAfter: 4,
      },
    ],
    duplicatesWith: [DRUG_CLASSES.LEVOTHYROXINE],
    notes: 'Take on empty stomach, 30-60 min before breakfast. Separate from calcium/iron by 4 hours.',
  },

  // === Supplements ===
  {
    id: 'calcium-carbonate',
    name: 'Calcium Carbonate',
    generic: 'calcium carbonate',
    drugClass: DRUG_CLASSES.CALCIUM,
    typicalDose: '500 mg',
    dosesPerDay: 2,
    defaultTimes: [8, 18],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [
      {
        interactsWith: ['levothyroxine'],
        mechanism: 'Calcium binds levothyroxine, reducing absorption.',
        spacing: 4,
        minHoursBefore: 4,
        minHoursAfter: 4,
      },
      {
        interactsWith: [DRUG_CLASSES.FLUOROQUINOLONE],
        mechanism: 'Calcium chelates fluoroquinolones, reducing antibiotic absorption.',
        spacing: 2,
        minHoursBefore: 2,
        minHoursAfter: 2,
      },
      {
        interactsWith: [DRUG_CLASSES.ANTIBIOTIC_TETRACYCLINE],
        mechanism: 'Calcium chelates tetracyclines, reducing antibiotic absorption.',
        spacing: 4,
        minHoursBefore: 4,
        minHoursAfter: 2,
      },
    ],
    duplicatesWith: [DRUG_CLASSES.CALCIUM],
    notes: 'Take with food for better absorption. Separate from levothyroxine and certain antibiotics.',
  },
  {
    id: 'ferrous-sulfate',
    name: 'Ferrous Sulfate',
    generic: 'ferrous sulfate',
    drugClass: DRUG_CLASSES.IRON,
    typicalDose: '325 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [
      {
        interactsWith: ['levothyroxine'],
        mechanism: 'Iron binds levothyroxine, reducing absorption significantly.',
        spacing: 4,
        minHoursBefore: 4,
        minHoursAfter: 4,
      },
      {
        interactsWith: [DRUG_CLASSES.FLUOROQUINOLONE],
        mechanism: 'Iron chelates fluoroquinolones, reducing antibiotic absorption.',
        spacing: 2,
        minHoursBefore: 2,
        minHoursAfter: 2,
      },
      {
        interactsWith: [DRUG_CLASSES.ANTIBIOTIC_TETRACYCLINE],
        mechanism: 'Iron chelates tetracyclines, reducing antibiotic absorption.',
        spacing: 4,
        minHoursBefore: 4,
        minHoursAfter: 2,
      },
      {
        interactsWith: [DRUG_CLASSES.ANTACID, DRUG_CLASSES.PPI],
        mechanism: 'Reduced stomach acid decreases iron absorption.',
        spacing: 2,
        minHoursBefore: 2,
        minHoursAfter: 2,
      },
    ],
    duplicatesWith: [DRUG_CLASSES.IRON],
    notes: 'Take with vitamin C for better absorption. Can cause constipation. Separate from levothyroxine.',
  },
  {
    id: 'vitamin-d3',
    name: 'Vitamin D3',
    generic: 'cholecalciferol',
    drugClass: DRUG_CLASSES.VITAMIN,
    typicalDose: '1000 IU',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.VITAMIN],
    notes: 'Fat-soluble. Take with largest meal of the day.',
  },
  {
    id: 'magnesium-oxide',
    name: 'Magnesium Oxide',
    generic: 'magnesium oxide',
    drugClass: DRUG_CLASSES.ANTACID,
    typicalDose: '400 mg',
    dosesPerDay: 1,
    defaultTimes: [20],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [
      {
        interactsWith: [DRUG_CLASSES.FLUOROQUINOLONE],
        mechanism: 'Magnesium chelates fluoroquinolones, reducing antibiotic absorption.',
        spacing: 2,
        minHoursBefore: 2,
        minHoursAfter: 2,
      },
      {
        interactsWith: [DRUG_CLASSES.ANTIBIOTIC_TETRACYCLINE],
        mechanism: 'Magnesium chelates tetracyclines, reducing antibiotic absorption.',
        spacing: 4,
        minHoursBefore: 4,
        minHoursAfter: 2,
      },
      {
        interactsWith: ['levothyroxine'],
        mechanism: 'Magnesium can bind levothyroxine.',
        spacing: 4,
        minHoursBefore: 4,
        minHoursAfter: 4,
      },
    ],
    duplicatesWith: [DRUG_CLASSES.ANTACID],
    notes: 'Also used as a laxative and supplement. Separate from certain antibiotics.',
  },
  {
    id: 'st-johns-wort',
    name: 'St. John\'s Wort',
    generic: 'Hypericum perforatum',
    drugClass: DRUG_CLASSES.HERBAL,
    typicalDose: '300 mg',
    dosesPerDay: 3,
    defaultTimes: [8, 14, 20],
    cypRoles: { CYP3A4: ['inducer'], CYP2C9: ['inducer'], CYP2C19: ['inducer'] },
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 2,
    absorptionNotes: [],
    duplicatesWith: [],
    notes: 'Potent CYP3A4 inducer. Reduces levels of many drugs. Serotonergic - avoid with SSRIs.',
  },

  // === GI ===
  {
    id: 'omeprazole',
    name: 'Omeprazole',
    generic: 'omeprazole',
    drugClass: DRUG_CLASSES.PPI,
    typicalDose: '20 mg',
    dosesPerDay: 1,
    defaultTimes: [7],
    cypRoles: { CYP2C19: ['substrate', 'inhibitor'] },
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [
      {
        interactsWith: ['levothyroxine'],
        mechanism: 'Reduced gastric acid decreases levothyroxine dissolution and absorption.',
        spacing: 4,
        minHoursBefore: 4,
        minHoursAfter: 4,
      },
      {
        interactsWith: ['ferrous-sulfate'],
        mechanism: 'Reduced gastric acid decreases iron absorption.',
        spacing: 2,
        minHoursBefore: 2,
        minHoursAfter: 2,
      },
    ],
    duplicatesWith: [DRUG_CLASSES.PPI],
    notes: 'Take 30-60 min before breakfast. CYP2C19 inhibitor - reduces clopidogrel efficacy.',
  },
  {
    id: 'pantoprazole',
    name: 'Pantoprazole',
    generic: 'pantoprazole sodium',
    drugClass: DRUG_CLASSES.PPI,
    typicalDose: '40 mg',
    dosesPerDay: 1,
    defaultTimes: [7],
    cypRoles: { CYP2C19: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.PPI],
    notes: 'Less CYP2C19 inhibition than omeprazole. Preferred with clopidogrel.',
  },
  {
    id: 'esomeprazole',
    name: 'Esomeprazole',
    generic: 'esomeprazole magnesium',
    drugClass: DRUG_CLASSES.PPI,
    typicalDose: '20 mg',
    dosesPerDay: 1,
    defaultTimes: [7],
    cypRoles: { CYP2C19: ['substrate', 'inhibitor'] },
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.PPI],
    notes: 'S-isomer of omeprazole. CYP2C19 substrate and inhibitor. Reduces clopidogrel efficacy.',
  },
  {
    id: 'famotidine',
    name: 'Famotidine',
    generic: 'famotidine',
    drugClass: DRUG_CLASSES.H2_BLOCKER,
    typicalDose: '20 mg',
    dosesPerDay: 2,
    defaultTimes: [8, 20],
    cypRoles: {},
    qtRisk: 1,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.H2_BLOCKER, DRUG_CLASSES.PPI],
    notes: 'H2 receptor antagonist. Minimal CYP interactions.',
  },
  {
    id: 'cimetidine',
    name: 'Cimetidine',
    generic: 'cimetidine',
    drugClass: DRUG_CLASSES.H2_BLOCKER,
    typicalDose: '400 mg',
    dosesPerDay: 2,
    defaultTimes: [8, 20],
    cypRoles: { CYP3A4: ['inhibitor'], CYP2D6: ['inhibitor'], CYP2C9: ['inhibitor'], CYP1A2: ['inhibitor'] },
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.H2_BLOCKER],
    notes: 'H2 blocker with significant CYP inhibition. Interacts with many drugs. Famotidine preferred.',
  },
  {
    id: 'calcium-antacid',
    name: 'Calcium Antacid (Tums)',
    generic: 'calcium carbonate antacid',
    drugClass: DRUG_CLASSES.ANTACID,
    typicalDose: '500 mg',
    dosesPerDay: 4,
    defaultTimes: [8, 12, 18, 22],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [
      {
        interactsWith: ['levothyroxine'],
        mechanism: 'Calcium binds levothyroxine, reducing absorption.',
        spacing: 4,
        minHoursBefore: 4,
        minHoursAfter: 4,
      },
      {
        interactsWith: [DRUG_CLASSES.FLUOROQUINOLONE],
        mechanism: 'Calcium antacids chelate fluoroquinolones, reducing absorption.',
        spacing: 2,
        minHoursBefore: 2,
        minHoursAfter: 2,
      },
      {
        interactsWith: [DRUG_CLASSES.ANTIBIOTIC_TETRACYCLINE],
        mechanism: 'Calcium antacids chelate tetracyclines, reducing absorption.',
        spacing: 4,
        minHoursBefore: 4,
        minHoursAfter: 2,
      },
    ],
    duplicatesWith: [DRUG_CLASSES.ANTACID, DRUG_CLASSES.CALCIUM],
    notes: 'Chewable antacid. Separate from levothyroxine and fluoroquinolones by at least 4 hours.',
  },

  // === Antibiotics ===
  {
    id: 'clarithromycin',
    name: 'Clarithromycin',
    generic: 'clarithromycin',
    drugClass: DRUG_CLASSES.MACROLIDE,
    typicalDose: '500 mg',
    dosesPerDay: 2,
    defaultTimes: [8, 20],
    cypRoles: { CYP3A4: ['inhibitor', 'substrate'] },
    qtRisk: 2,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.MACROLIDE],
    notes: 'Potent CYP3A4 inhibitor. Major interaction with statins, DOACs, and many others. QT risk.',
  },
  {
    id: 'azithromycin',
    name: 'Azithromycin',
    generic: 'azithromycin',
    drugClass: DRUG_CLASSES.MACROLIDE,
    typicalDose: '250 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: {},
    qtRisk: 2,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [
      {
        interactsWith: [DRUG_CLASSES.ANTACID],
        mechanism: 'Antacids reduce azithromycin absorption.',
        spacing: 2,
        minHoursBefore: 2,
        minHoursAfter: 2,
      },
    ],
    duplicatesWith: [DRUG_CLASSES.MACROLIDE],
    notes: 'Minimal CYP inhibition. QT prolongation risk. Separate from antacids.',
  },
  {
    id: 'ciprofloxacin',
    name: 'Ciprofloxacin',
    generic: 'ciprofloxacin HCl',
    drugClass: DRUG_CLASSES.FLUOROQUINOLONE,
    typicalDose: '500 mg',
    dosesPerDay: 2,
    defaultTimes: [8, 20],
    cypRoles: { CYP1A2: ['inhibitor'] },
    qtRisk: 2,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [
      {
        interactsWith: [DRUG_CLASSES.ANTACID, DRUG_CLASSES.CALCIUM, DRUG_CLASSES.IRON, 'calcium-carbonate', 'ferrous-sulfate', 'magnesium-oxide', 'calcium-antacid'],
        mechanism: 'Divalent/trivalent cations (Ca, Fe, Mg, Al) chelate ciprofloxacin, reducing absorption by up to 90%.',
        spacing: 2,
        minHoursBefore: 2,
        minHoursAfter: 6,
      },
    ],
    duplicatesWith: [DRUG_CLASSES.FLUOROQUINOLONE],
    notes: 'Take 2 hours before or 6 hours after antacids, calcium, iron, or zinc. QT risk. Tendon rupture warning.',
  },
  {
    id: 'levofloxacin',
    name: 'Levofloxacin',
    generic: 'levofloxacin',
    drugClass: DRUG_CLASSES.FLUOROQUINOLONE,
    typicalDose: '500 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: {},
    qtRisk: 2,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [
      {
        interactsWith: [DRUG_CLASSES.ANTACID, DRUG_CLASSES.CALCIUM, DRUG_CLASSES.IRON, 'calcium-carbonate', 'ferrous-sulfate', 'magnesium-oxide', 'calcium-antacid'],
        mechanism: 'Cations chelate levofloxacin, reducing absorption.',
        spacing: 2,
        minHoursBefore: 2,
        minHoursAfter: 2,
      },
    ],
    duplicatesWith: [DRUG_CLASSES.FLUOROQUINOLONE],
    notes: 'Once daily dosing. Separate from cations by 2 hours. QT risk.',
  },
  {
    id: 'amoxicillin',
    name: 'Amoxicillin',
    generic: 'amoxicillin',
    drugClass: 'Penicillin Antibiotic',
    typicalDose: '500 mg',
    dosesPerDay: 3,
    defaultTimes: [8, 14, 20],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: ['Penicillin Antibiotic'],
    notes: 'Minimal drug interactions. Take with or without food.',
  },

  // === Pain / Fever ===
  {
    id: 'ibuprofen',
    name: 'Ibuprofen',
    generic: 'ibuprofen',
    drugClass: DRUG_CLASSES.NSAID,
    typicalDose: '400 mg',
    dosesPerDay: 3,
    defaultTimes: [8, 14, 20],
    cypRoles: { CYP2C9: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 2,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.NSAID, DRUG_CLASSES.ANTIPLATELET],
    notes: 'NSAID. GI bleeding risk. Avoid with anticoagulants. Take with food.',
  },
  {
    id: 'naproxen',
    name: 'Naproxen',
    generic: 'naproxen sodium',
    drugClass: DRUG_CLASSES.NSAID,
    typicalDose: '220 mg',
    dosesPerDay: 2,
    defaultTimes: [8, 20],
    cypRoles: { CYP2C9: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 2,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.NSAID, DRUG_CLASSES.ANTIPLATELET],
    notes: 'Longer-acting NSAID. GI and cardiovascular risks.',
  },
  {
    id: 'acetaminophen',
    name: 'Acetaminophen',
    generic: 'acetaminophen (paracetamol)',
    drugClass: DRUG_CLASSES.ANALGESIC,
    typicalDose: '500 mg',
    dosesPerDay: 4,
    defaultTimes: [8, 14, 20, 23],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.ANALGESIC],
    notes: 'Max 3000-4000 mg/day. Hepatotoxicity risk. Found in many combination products.',
  },

  // === Cold/Flu OTC ===
  {
    id: 'pseudoephedrine',
    name: 'Pseudoephedrine',
    generic: 'pseudoephedrine HCl',
    drugClass: DRUG_CLASSES.DECONGESTANT,
    typicalDose: '30 mg',
    dosesPerDay: 4,
    defaultTimes: [8, 12, 18, 22],
    cypRoles: {},
    qtRisk: 1,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.DECONGESTANT],
    notes: 'Decongestant. Raises blood pressure. Avoid in hypertension. Behind-the-counter.',
  },
  {
    id: 'loratadine',
    name: 'Loratadine',
    generic: 'loratadine',
    drugClass: DRUG_CLASSES.ANTIHISTAMINE,
    typicalDose: '10 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: { CYP3A4: ['substrate'], CYP2D6: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.ANTIHISTAMINE],
    notes: 'Non-drowsy antihistamine. Minimal interactions.',
  },
  {
    id: 'diphenhydramine',
    name: 'Diphenhydramine',
    generic: 'diphenhydramine HCl',
    drugClass: DRUG_CLASSES.ANTIHISTAMINE,
    typicalDose: '25 mg',
    dosesPerDay: 4,
    defaultTimes: [8, 14, 20, 23],
    cypRoles: { CYP2D6: ['substrate'] },
    qtRisk: 1,
    bleedingRisk: 0,
    serotonergicLoad: 1,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.ANTIHISTAMINE],
    notes: 'Sedating antihistamine. Anticholinergic. Fall risk in elderly. Found in many PM products.',
  },
  {
    id: 'dextromethorphan',
    name: 'Dextromethorphan',
    generic: 'dextromethorphan HBr',
    drugClass: 'Cough Suppressant',
    typicalDose: '15 mg',
    dosesPerDay: 4,
    defaultTimes: [8, 14, 20, 23],
    cypRoles: { CYP2D6: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 2,
    absorptionNotes: [],
    duplicatesWith: ['Cough Suppressant'],
    notes: 'Serotonergic. Risk of serotonin syndrome with SSRIs/MAOIs. CYP2D6 substrate.',
  },
  {
    id: 'guaifenesin',
    name: 'Guaifenesin',
    generic: 'guaifenesin',
    drugClass: 'Expectorant',
    typicalDose: '400 mg',
    dosesPerDay: 4,
    defaultTimes: [8, 14, 20, 23],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: ['Expectorant'],
    notes: 'Expectorant. Drink plenty of fluids. Minimal interactions.',
  },

  // === Other Prescription ===
  {
    id: 'prednisone',
    name: 'Prednisone',
    generic: 'prednisone',
    drugClass: DRUG_CLASSES.CORTICOSTEROID,
    typicalDose: '10 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: { CYP3A4: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 1,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.CORTICOSTEROID],
    notes: 'Take with food in the morning. Taper if used long-term. Many side effects.',
  },
  {
    id: 'gabapentin',
    name: 'Gabapentin',
    generic: 'gabapentin',
    drugClass: DRUG_CLASSES.ANTICONVULSANT,
    typicalDose: '300 mg',
    dosesPerDay: 3,
    defaultTimes: [8, 14, 20],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [
      {
        interactsWith: [DRUG_CLASSES.ANTACID],
        mechanism: 'Antacids reduce gabapentin absorption.',
        spacing: 2,
        minHoursBefore: 2,
        minHoursAfter: 2,
      },
    ],
    duplicatesWith: [DRUG_CLASSES.ANTICONVULSANT],
    notes: 'Renally cleared. Not CYP-metabolized. Separate from antacids by 2 hours.',
  },
  {
    id: 'ondansetron',
    name: 'Ondansetron',
    generic: 'ondansetron HCl',
    drugClass: 'Antiemetic',
    typicalDose: '4 mg',
    dosesPerDay: 3,
    defaultTimes: [8, 14, 20],
    cypRoles: { CYP3A4: ['substrate'], CYP2D6: ['substrate'] },
    qtRisk: 2,
    bleedingRisk: 0,
    serotonergicLoad: 1,
    absorptionNotes: [],
    duplicatesWith: ['Antiemetic'],
    notes: '5-HT3 antagonist. QT prolongation risk. Serotonergic activity.',
  },
  {
    id: 'sumatriptan',
    name: 'Sumatriptan',
    generic: 'sumatriptan succinate',
    drugClass: DRUG_CLASSES.TRIPTAN,
    typicalDose: '50 mg',
    dosesPerDay: 2,
    defaultTimes: [8, 20],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 2,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.TRIPTAN],
    notes: 'Serotonergic. Avoid with SSRIs/SNRIs (serotonin syndrome risk). Cardiovascular contraindications.',
  },
  {
    id: 'cyclobenzaprine',
    name: 'Cyclobenzaprine',
    generic: 'cyclobenzaprine HCl',
    drugClass: DRUG_CLASSES.MUSCLE_RELAXANT,
    typicalDose: '10 mg',
    dosesPerDay: 3,
    defaultTimes: [8, 14, 20],
    cypRoles: { CYP3A4: ['substrate'] },
    qtRisk: 1,
    bleedingRisk: 0,
    serotonergicLoad: 2,
    absorptionNotes: [],
    duplicatesWith: [DRUG_CLASSES.MUSCLE_RELAXANT],
    notes: 'Structurally similar to tricyclic antidepressants. Serotonergic. Sedating.',
  },
  {
    id: 'allopurinol',
    name: 'Allopurinol',
    generic: 'allopurinol',
    drugClass: 'Xanthine Oxidase Inhibitor',
    typicalDose: '300 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: ['Xanthine Oxidase Inhibitor'],
    notes: 'For gout prevention. Reduce dose in renal impairment. Rash risk.',
  },
  {
    id: 'finasteride',
    name: 'Finasteride',
    generic: 'finasteride',
    drugClass: '5-Alpha Reductase Inhibitor',
    typicalDose: '5 mg',
    dosesPerDay: 1,
    defaultTimes: [8],
    cypRoles: { CYP3A4: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: ['5-Alpha Reductase Inhibitor'],
    notes: 'For BPH. Takes months for full effect.',
  },
  {
    id: 'tamsulosin',
    name: 'Tamsulosin',
    generic: 'tamsulosin HCl',
    drugClass: 'Alpha Blocker',
    typicalDose: '0.4 mg',
    dosesPerDay: 1,
    defaultTimes: [20],
    cypRoles: { CYP3A4: ['substrate'], CYP2D6: ['substrate'] },
    qtRisk: 0,
    bleedingRisk: 0,
    serotonergicLoad: 0,
    absorptionNotes: [],
    duplicatesWith: ['Alpha Blocker'],
    notes: 'Take 30 min after same meal each day. Orthostatic hypotension risk.',
  },
];

export const MEDICATIONS_BY_ID = Object.fromEntries(
  MEDICATIONS.map((m) => [m.id, m])
);

export const MEDICATIONS_BY_CLASS = MEDICATIONS.reduce((acc, m) => {
  if (!acc[m.drugClass]) acc[m.drugClass] = [];
  acc[m.drugClass].push(m);
  return acc;
}, {});

const CUSTOM_MEDICATIONS_BY_ID = new Map();

const CLASS_DUPLICATE_MAP = {
  [DRUG_CLASSES.NSAID]: [DRUG_CLASSES.NSAID, DRUG_CLASSES.ANTIPLATELET],
  [DRUG_CLASSES.ANTICOAGULANT]: [DRUG_CLASSES.ANTICOAGULANT, DRUG_CLASSES.ANTIPLATELET],
  [DRUG_CLASSES.ANTIPLATELET]: [DRUG_CLASSES.ANTIPLATELET, DRUG_CLASSES.ANTICOAGULANT, DRUG_CLASSES.NSAID],
  [DRUG_CLASSES.SSRI]: [DRUG_CLASSES.SSRI, DRUG_CLASSES.SNRI],
  [DRUG_CLASSES.SNRI]: [DRUG_CLASSES.SSRI, DRUG_CLASSES.SNRI],
  [DRUG_CLASSES.H2_BLOCKER]: [DRUG_CLASSES.H2_BLOCKER, DRUG_CLASSES.PPI],
  [DRUG_CLASSES.ANTACID]: [DRUG_CLASSES.ANTACID, DRUG_CLASSES.CALCIUM],
};

function buildCustomAbsorptionNotes(drugClass) {
  if (drugClass === DRUG_CLASSES.ANTIBIOTIC_TETRACYCLINE) {
    return [
      {
        interactsWith: [DRUG_CLASSES.ANTACID, DRUG_CLASSES.CALCIUM, DRUG_CLASSES.IRON, 'calcium-carbonate', 'ferrous-sulfate', 'magnesium-oxide', 'calcium-antacid'],
        mechanism: 'Divalent/trivalent cations chelate tetracyclines, reducing antibiotic absorption.',
        spacing: 2,
        minHoursBefore: 2,
        minHoursAfter: 4,
      },
    ];
  }
  if (drugClass === DRUG_CLASSES.FLUOROQUINOLONE) {
    return [
      {
        interactsWith: [DRUG_CLASSES.ANTACID, DRUG_CLASSES.CALCIUM, DRUG_CLASSES.IRON, 'calcium-carbonate', 'ferrous-sulfate', 'magnesium-oxide', 'calcium-antacid'],
        mechanism: 'Divalent/trivalent cations chelate fluoroquinolones, reducing antibiotic absorption.',
        spacing: 2,
        minHoursBefore: 2,
        minHoursAfter: 6,
      },
    ];
  }
  if (drugClass === DRUG_CLASSES.LEVOTHYROXINE) {
    return [
      {
        interactsWith: [DRUG_CLASSES.CALCIUM, DRUG_CLASSES.IRON, DRUG_CLASSES.ANTACID, DRUG_CLASSES.PPI],
        mechanism: 'Calcium, iron, and gastric acid reducers impair thyroid hormone absorption.',
        spacing: 4,
        minHoursBefore: 4,
        minHoursAfter: 4,
      },
    ];
  }
  return [];
}

function defaultTimesForCustom(dosesPerDay, timingPreference) {
  if (dosesPerDay === 1) {
    if (timingPreference === 'empty-stomach') return [6];
    if (timingPreference === 'evening') return [20];
    return [8];
  }
  if (dosesPerDay === 2) {
    return timingPreference === 'with-food' ? [8, 18] : [8, 20];
  }
  if (dosesPerDay === 3) {
    return timingPreference === 'with-food' ? [7, 12, 18] : [8, 14, 20];
  }
  return [8, 12, 16, 20];
}

export function getAvailableDrugClasses() {
  const classes = new Set([
    ...Object.values(DRUG_CLASSES),
    ...MEDICATIONS.map((m) => m.drugClass),
  ]);
  return [...classes].sort();
}

export function addCustomMedication({
  name,
  drugClass = 'Other / Custom',
  typicalDose = 'As directed',
  dosesPerDay = 1,
  timingPreference = 'any',
}) {
  const cleanName = String(name || '').trim();
  if (!cleanName) return null;

  const cleanClass = String(drugClass || '').trim() || 'Other / Custom';
  const cleanDose = String(typicalDose || '').trim() || 'As directed';
  const doses = Math.max(1, Math.min(4, parseInt(dosesPerDay, 10) || 1));
  const validPrefs = ['any', 'morning', 'evening', 'with-food', 'empty-stomach'];
  const pref = validPrefs.includes(timingPreference) ? timingPreference : 'any';

  const slug = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'med';

  let id = `custom-${slug}`;
  let suffix = 2;
  while (MEDICATIONS_BY_ID[id] || CUSTOM_MEDICATIONS_BY_ID.has(id)) {
    id = `custom-${slug}-${suffix++}`;
  }

  const duplicatesWith = cleanClass === 'Other / Custom'
    ? []
    : (CLASS_DUPLICATE_MAP[cleanClass] || [cleanClass]);

  const bleedingRisk = cleanClass === DRUG_CLASSES.ANTICOAGULANT ? 3
    : (cleanClass === DRUG_CLASSES.NSAID || cleanClass === DRUG_CLASSES.ANTIPLATELET) ? 2
    : (cleanClass === DRUG_CLASSES.SSRI || cleanClass === DRUG_CLASSES.SNRI || cleanClass === DRUG_CLASSES.CORTICOSTEROID) ? 1
    : 0;

  const serotonergicLoad = (cleanClass === DRUG_CLASSES.SSRI || cleanClass === DRUG_CLASSES.SNRI) ? 3
    : cleanClass === DRUG_CLASSES.TRIPTAN ? 2
    : 0;

  const customMed = {
    id,
    name: cleanName,
    generic: cleanName.toLowerCase(),
    drugClass: cleanClass,
    typicalDose: cleanDose,
    dosesPerDay: doses,
    defaultTimes: defaultTimesForCustom(doses, pref),
    timingPreference: pref,
    cypRoles: {},
    qtRisk: 0,
    bleedingRisk,
    serotonergicLoad,
    absorptionNotes: buildCustomAbsorptionNotes(cleanClass),
    duplicatesWith,
    notes: 'Custom user-entered medication. Interactions checked by selected drug class only; verify with your pharmacist.',
    isCustom: true,
  };

  CUSTOM_MEDICATIONS_BY_ID.set(id, customMed);
  return customMed;
}

export function removeCustomMedication(id) {
  return CUSTOM_MEDICATIONS_BY_ID.delete(id);
}

export function clearCustomMedications() {
  CUSTOM_MEDICATIONS_BY_ID.clear();
}

export function getCustomMedications() {
  return [...CUSTOM_MEDICATIONS_BY_ID.values()];
}

export function getMedication(id) {
  return MEDICATIONS_BY_ID[id] || CUSTOM_MEDICATIONS_BY_ID.get(id) || null;
}

export function searchMedications(query) {
  const q = query.toLowerCase().trim();
  if (!q) return MEDICATIONS;
  return MEDICATIONS.filter(
    (m) =>
      m.name.toLowerCase().includes(q) ||
      m.generic.toLowerCase().includes(q) ||
      m.drugClass.toLowerCase().includes(q)
  );
}

export function getMedicationCount() {
  return MEDICATIONS.length;
}
