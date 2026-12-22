// RxCheck Interaction Analyzer Engine
// Pure deterministic JavaScript. Zero external dependencies.
// Educational reference only. Not medical advice.

import { MEDICATIONS_BY_ID, getMedication, DRUG_CLASSES } from '../data/medications.js';

export const SEVERITY = {
  MAJOR: 'Major',
  MODERATE: 'Moderate',
  MINOR: 'Minor',
  NONE: 'None',
};

export const SEVERITY_SCORE = {
  [SEVERITY.MAJOR]: 3,
  [SEVERITY.MODERATE]: 2,
  [SEVERITY.MINOR]: 1,
  [SEVERITY.NONE]: 0,
};

// Known interaction rules - deterministic pair-based rules
// Each rule: [drugA, drugB, severity, mechanism, action]
const INTERACTION_RULES = [
  // === MAJOR Interactions ===
  {
    pair: ['warfarin', 'aspirin'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Additive anticoagulant and antiplatelet effects significantly increase bleeding risk. Both drugs affect hemostasis through different pathways.',
    action: 'Ask your pharmacist or prescriber about bleeding risk. May need INR monitoring and gastroprotection.',
    tags: ['bleeding'],
  },
  {
    pair: ['warfarin', 'ibuprofen'],
    severity: SEVERITY.MAJOR,
    mechanism: 'NSAIDs displace warfarin from protein binding sites and inhibit platelet function, dramatically increasing bleeding risk.',
    action: 'Ask your prescriber about alternative pain relief. If NSAID is necessary, monitor INR closely.',
    tags: ['bleeding'],
  },
  {
    pair: ['warfarin', 'naproxen'],
    severity: SEVERITY.MAJOR,
    mechanism: 'NSAIDs increase bleeding risk through antiplatelet effects and possible INR elevation.',
    action: 'Ask your prescriber about alternative pain relief. Close INR monitoring required.',
    tags: ['bleeding'],
  },
  {
    pair: ['warfarin', 'clarithromycin'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Clarithromycin inhibits CYP3A4 and CYP2C9, reducing warfarin metabolism and increasing INR and bleeding risk.',
    action: 'Contact prescriber before starting clarithromycin. May need warfarin dose reduction and frequent INR checks.',
    tags: ['cyp', 'bleeding'],
  },
  {
    pair: ['warfarin', 'amiodarone'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Amiodarone inhibits CYP2C9, decreasing warfarin metabolism. Effect can persist for weeks after amiodarone discontinuation.',
    action: 'Warfarin dose reduction of 30-50% often needed. Monitor INR closely during and after amiodarone therapy.',
    tags: ['cyp', 'bleeding'],
  },
  {
    pair: ['apixaban', 'clarithromycin'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Clarithromycin is a strong CYP3A4 inhibitor that increases apixaban levels, raising bleeding risk.',
    action: 'Ask prescriber about alternative antibiotic. If combined, may need apixaban dose reduction.',
    tags: ['cyp', 'bleeding'],
  },
  {
    pair: ['apixaban', 'amiodarone'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Amiodarone inhibits CYP3A4 and P-glycoprotein, increasing apixaban exposure.',
    action: 'Monitor for signs of bleeding. Consider apixaban dose reduction.',
    tags: ['cyp', 'bleeding'],
  },
  {
    pair: ['sertraline', 'tramadol'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Both drugs increase serotonin levels. Combined use can cause serotonin syndrome (agitation, confusion, rapid heart rate, high fever, muscle rigidity). Tramadol also lowers seizure threshold.',
    action: 'Ask prescriber about alternative pain management. If combined, monitor for serotonin syndrome symptoms.',
    tags: ['serotonergic'],
  },
  {
    pair: ['fluoxetine', 'tramadol'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Fluoxetine inhibits CYP2D6, reducing tramadol activation while both increase serotonin. High serotonin syndrome and seizure risk.',
    action: 'Ask prescriber about alternative pain relief. Avoid combination if possible.',
    tags: ['serotonergic', 'cyp'],
  },
  {
    pair: ['escitalopram', 'tramadol'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Additive serotonergic effects. Risk of serotonin syndrome. Both also prolong QT interval.',
    action: 'Ask prescriber about alternative analgesics. Monitor for serotonin syndrome if combined.',
    tags: ['serotonergic', 'qt'],
  },
  {
    pair: ['sertraline', 'dextromethorphan'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Dextromethorphan is serotonergic. Combined with SSRI, risk of serotonin syndrome.',
    action: 'Ask pharmacist about non-serotonergic cough remedies like guaifenesin alone.',
    tags: ['serotonergic'],
  },
  {
    pair: ['fluoxetine', 'dextromethorphan'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Fluoxetine inhibits CYP2D6 (which metabolizes dextromethorphan) and both are serotonergic. High serotonin syndrome risk.',
    action: 'Avoid combination. Ask pharmacist for alternative cough treatment.',
    tags: ['serotonergic', 'cyp'],
  },
  {
    pair: ['venlafaxine', 'tramadol'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Both are serotonergic. High risk of serotonin syndrome and seizures.',
    action: 'Ask prescriber about alternative pain management.',
    tags: ['serotonergic'],
  },
  {
    pair: ['sertraline', 'sumatriptan'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Both increase serotonin. Theoretical risk of serotonin syndrome, though clinically rare.',
    action: 'Monitor for serotonin syndrome symptoms. Inform prescriber of all medications.',
    tags: ['serotonergic'],
  },
  {
    pair: ['atorvastatin', 'clarithromycin'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Clarithromycin inhibits CYP3A4, dramatically increasing atorvastatin levels. Risk of rhabdomyolysis (severe muscle breakdown).',
    action: 'Ask prescriber to hold statin during clarithromycin course or switch antibiotic. Report muscle pain immediately.',
    tags: ['cyp', 'myopathy'],
  },
  {
    pair: ['simvastatin', 'clarithromycin'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Clarithromycin potently inhibits CYP3A4, causing dangerous simvastatin accumulation. Contraindicated combination. Risk of rhabdomyolysis.',
    action: 'Do not combine. Ask prescriber for alternative antibiotic or hold simvastatin.',
    tags: ['cyp', 'myopathy'],
  },
  {
    pair: ['simvastatin', 'amiodarone'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Amiodarone inhibits CYP3A4, increasing simvastatin levels. Max simvastatin dose 20mg with amiodarone.',
    action: 'Ask prescriber about dose adjustment or alternative statin (pravastatin).',
    tags: ['cyp', 'myopathy'],
  },
  {
    pair: ['clopidogrel', 'omeprazole'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Omeprazole inhibits CYP2C19, preventing clopidogrel activation. Reduces antiplatelet effect by up to 50%, increasing cardiovascular event risk.',
    action: 'Ask prescriber about switching to pantoprazole or H2 blocker (famotidine).',
    tags: ['cyp', 'cardiovascular'],
  },
  {
    pair: ['clopidogrel', 'esomeprazole'],
    severity: SEVERITY.MAJOR,
    mechanism: 'CYP2C19 inhibition reduces clopidogrel activation and efficacy.',
    action: 'Ask prescriber about alternative PPI or H2 blocker.',
    tags: ['cyp', 'cardiovascular'],
  },
  {
    pair: ['levothyroxine', 'calcium-carbonate'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Calcium binds levothyroxine in the GI tract, forming insoluble complexes that reduce absorption by up to 40%.',
    action: 'Separate doses by at least 4 hours. Take levothyroxine on empty stomach first thing in morning.',
    tags: ['absorption'],
  },
  {
    pair: ['levothyroxine', 'ferrous-sulfate'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Iron binds levothyroxine, significantly reducing thyroid hormone absorption.',
    action: 'Separate doses by at least 4 hours. Monitor TSH levels.',
    tags: ['absorption'],
  },
  {
    pair: ['levothyroxine', 'calcium-antacid'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Calcium carbonate antacids bind levothyroxine, reducing absorption.',
    action: 'Separate by at least 4 hours.',
    tags: ['absorption'],
  },
  {
    pair: ['levothyroxine', 'omeprazole'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Reduced gastric acid from PPI decreases levothyroxine dissolution and absorption.',
    action: 'Separate by at least 4 hours. May need levothyroxine dose adjustment. Monitor TSH.',
    tags: ['absorption'],
  },
  {
    pair: ['ciprofloxacin', 'calcium-carbonate'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Calcium chelates ciprofloxacin, forming insoluble complexes that reduce antibiotic absorption by up to 90%. Treatment failure risk.',
    action: 'Take ciprofloxacin 2 hours before or 6 hours after calcium/antacids.',
    tags: ['absorption', 'antibiotic'],
  },
  {
    pair: ['ciprofloxacin', 'ferrous-sulfate'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Iron chelates ciprofloxacin, dramatically reducing absorption.',
    action: 'Separate by at least 2-6 hours. Consider alternative antibiotic if spacing not feasible.',
    tags: ['absorption', 'antibiotic'],
  },
  {
    pair: ['ciprofloxacin', 'calcium-antacid'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Antacids chelate ciprofloxacin, reducing absorption significantly.',
    action: 'Take ciprofloxacin 2 hours before or 6 hours after antacids.',
    tags: ['absorption', 'antibiotic'],
  },
  {
    pair: ['levofloxacin', 'calcium-carbonate'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Calcium reduces levofloxacin absorption through chelation.',
    action: 'Separate by at least 2 hours.',
    tags: ['absorption', 'antibiotic'],
  },
  {
    pair: ['levofloxacin', 'ferrous-sulfate'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Iron reduces levofloxacin absorption.',
    action: 'Separate by at least 2 hours.',
    tags: ['absorption', 'antibiotic'],
  },

  // === MODERATE Interactions ===
  {
    pair: ['aspirin', 'ibuprofen'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Both are NSAIDs/antiplatelets. Additive GI bleeding risk. Ibuprofen may also interfere with aspirin cardioprotection.',
    action: 'Ask pharmacist about timing (take ibuprofen 2 hours after aspirin) or alternative pain relief.',
    tags: ['bleeding', 'duplicate'],
  },
  {
    pair: ['aspirin', 'naproxen'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Additive GI bleeding and cardiovascular risk with dual NSAID/antiplatelet therapy.',
    action: 'Ask prescriber if both are necessary. Consider gastroprotection.',
    tags: ['bleeding', 'duplicate'],
  },
  {
    pair: ['ibuprofen', 'naproxen'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Duplicate NSAID therapy. Additive GI, renal, and cardiovascular toxicity without added benefit.',
    action: 'Use only one NSAID at a time. Ask pharmacist which is more appropriate.',
    tags: ['duplicate'],
  },
  {
    pair: ['sertraline', 'ibuprofen'],
    severity: SEVERITY.MODERATE,
    mechanism: 'SSRIs impair platelet aggregation. Combined with NSAIDs, increased GI bleeding risk.',
    action: 'Ask prescriber about gastroprotection (PPI) if combined therapy is needed.',
    tags: ['bleeding'],
  },
  {
    pair: ['sertraline', 'aspirin'],
    severity: SEVERITY.MODERATE,
    mechanism: 'SSRI + antiplatelet effects increase bleeding risk, particularly GI bleeding.',
    action: 'Monitor for signs of bleeding. Consider gastroprotection.',
    tags: ['bleeding'],
  },
  {
    pair: ['escitalopram', 'amiodarone'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Both prolong QT interval. Additive QT prolongation increases risk of torsades de pointes (dangerous arrhythmia).',
    action: 'Ask prescriber about cardiac monitoring (ECG). May need alternative antidepressant.',
    tags: ['qt'],
  },
  {
    pair: ['escitalopram', 'quetiapine'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Both prolong QT interval. Additive effect.',
    action: 'Monitor with ECG if combined. Keep escitalopram dose <=10mg.',
    tags: ['qt'],
  },
  {
    pair: ['ondansetron', 'escitalopram'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Both prolong QT interval and have serotonergic activity.',
    action: 'Monitor for QT prolongation and serotonin syndrome symptoms.',
    tags: ['qt', 'serotonergic'],
  },
  {
    pair: ['ondansetron', 'amiodarone'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Both significantly prolong QT interval. High risk of torsades de pointes.',
    action: 'Avoid combination if possible. Cardiac monitoring required if used together.',
    tags: ['qt'],
  },
  {
    pair: ['clarithromycin', 'amiodarone'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Both prolong QT. Clarithromycin also inhibits amiodarone metabolism via CYP3A4.',
    action: 'Avoid combination. Use alternative antibiotic. Cardiac monitoring if unavoidable.',
    tags: ['qt', 'cyp'],
  },
  {
    pair: ['azithromycin', 'amiodarone'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Both prolong QT interval.',
    action: 'Monitor ECG. Correct electrolyte abnormalities (K+, Mg2+).',
    tags: ['qt'],
  },
  {
    pair: ['ciprofloxacin', 'amiodarone'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Both prolong QT interval.',
    action: 'Monitor ECG during combined therapy.',
    tags: ['qt'],
  },
  {
    pair: ['fluoxetine', 'metoprolol'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Fluoxetine inhibits CYP2D6, increasing metoprolol levels. Risk of bradycardia and hypotension.',
    action: 'Monitor heart rate and blood pressure. May need metoprolol dose reduction.',
    tags: ['cyp'],
  },
  {
    pair: ['fluoxetine', 'oxycodone'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Fluoxetine inhibits CYP2D6, altering oxycodone metabolism. May increase or decrease analgesic effect.',
    action: 'Monitor pain control and side effects. Dose adjustment may be needed.',
    tags: ['cyp'],
  },
  {
    pair: ['st-johns-wort', 'sertraline'],
    severity: SEVERITY.MAJOR,
    mechanism: 'St. John\'s Wort is serotonergic and induces CYP3A4. Combined with SSRI, high serotonin syndrome risk. Also reduces SSRI levels.',
    action: 'Avoid combination. Ask prescriber about appropriate washout period.',
    tags: ['serotonergic', 'cyp'],
  },
  {
    pair: ['st-johns-wort', 'fluoxetine'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Additive serotonergic effects. CYP induction reduces fluoxetine levels unpredictably.',
    action: 'Avoid combination. Risk of serotonin syndrome.',
    tags: ['serotonergic', 'cyp'],
  },
  {
    pair: ['st-johns-wort', 'warfarin'],
    severity: SEVERITY.MAJOR,
    mechanism: 'St. John\'s Wort induces CYP2C9, reducing warfarin levels and INR. Loss of anticoagulation effect.',
    action: 'Avoid combination. If used, monitor INR closely and adjust warfarin dose.',
    tags: ['cyp', 'bleeding'],
  },
  {
    pair: ['st-johns-wort', 'atorvastatin'],
    severity: SEVERITY.MODERATE,
    mechanism: 'CYP3A4 induction reduces atorvastatin levels, decreasing efficacy.',
    action: 'Monitor lipid levels. May need statin dose adjustment.',
    tags: ['cyp'],
  },
  {
    pair: ['prednisone', 'ibuprofen'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Corticosteroids + NSAIDs have additive GI toxicity. Increased ulcer and GI bleeding risk.',
    action: 'Ask prescriber about gastroprotection (PPI). Take both with food.',
    tags: ['bleeding'],
  },
  {
    pair: ['prednisone', 'aspirin'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Additive GI bleeding risk with corticosteroid + antiplatelet.',
    action: 'Consider PPI gastroprotection. Monitor for GI symptoms.',
    tags: ['bleeding'],
  },
  {
    pair: ['furosemide', 'ibuprofen'],
    severity: SEVERITY.MODERATE,
    mechanism: 'NSAIDs reduce diuretic effect and increase risk of renal impairment, especially in elderly.',
    action: 'Monitor renal function and blood pressure. Ensure adequate hydration.',
    tags: ['renal'],
  },
  {
    pair: ['lisinopril', 'ibuprofen'],
    severity: SEVERITY.MODERATE,
    mechanism: 'NSAIDs reduce ACE inhibitor efficacy and increase risk of acute kidney injury. "Triple whammy" with diuretic.',
    action: 'Monitor blood pressure and renal function. Avoid chronic NSAID use with ACE inhibitors.',
    tags: ['renal', 'cardiovascular'],
  },
  {
    pair: ['lisinopril', 'furosemide'],
    severity: SEVERITY.MINOR,
    mechanism: 'Additive blood pressure lowering. First-dose hypotension risk.',
    action: 'Monitor blood pressure, especially when starting therapy. Rise slowly from sitting.',
    tags: ['cardiovascular'],
  },
  {
    pair: ['metformin', 'furosemide'],
    severity: SEVERITY.MINOR,
    mechanism: 'Diuretic-induced dehydration may increase metformin-associated lactic acidosis risk (rare).',
    action: 'Maintain adequate hydration. Monitor renal function.',
    tags: ['renal'],
  },
  {
    pair: ['gabapentin', 'calcium-antacid'],
    severity: SEVERITY.MINOR,
    mechanism: 'Antacids reduce gabapentin absorption by up to 20%.',
    action: 'Separate by at least 2 hours.',
    tags: ['absorption'],
  },
  {
    pair: ['gabapentin', 'lorazepam'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Additive CNS depression. Increased sedation, dizziness, and fall risk, especially in elderly.',
    action: 'Use caution when driving. Monitor for excessive sedation. Fall precautions.',
    tags: ['cns'],
  },
  {
    pair: ['tramadol', 'lorazepam'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Additive CNS and respiratory depression. Increased overdose risk.',
    action: 'Use lowest effective doses. Monitor respiratory status. Avoid alcohol.',
    tags: ['cns'],
  },
  {
    pair: ['oxycodone', 'lorazepam'],
    severity: SEVERITY.MAJOR,
    mechanism: 'Opioid + benzodiazepine combination. FDA boxed warning. Profound sedation, respiratory depression, coma, and death.',
    action: 'Avoid combination if possible. If necessary, use lowest doses and monitor closely. Naloxone co-prescription considered.',
    tags: ['cns', 'respiratory'],
  },
  {
    pair: ['tramadol', 'ondansetron'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Ondansetron may reduce tramadol analgesic efficacy (5-HT3 antagonism). Both have serotonergic activity.',
    action: 'Monitor pain control. May need alternative antiemetic.',
    tags: ['serotonergic'],
  },
  {
    pair: ['quetiapine', 'lorazepam'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Additive sedation and CNS depression. Fall risk in elderly.',
    action: 'Monitor for excessive sedation. Fall precautions.',
    tags: ['cns'],
  },
  {
    pair: ['diphenhydramine', 'lorazepam'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Additive anticholinergic and sedative effects. Confusion, urinary retention, fall risk in elderly.',
    action: 'Avoid in elderly. Use lowest effective dose. Monitor for confusion.',
    tags: ['cns', 'anticholinergic'],
  },
  {
    pair: ['diphenhydramine', 'tramadol'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Additive CNS depression and serotonergic effects.',
    action: 'Monitor for sedation and serotonin syndrome symptoms.',
    tags: ['cns', 'serotonergic'],
  },

  // === MINOR Interactions ===
  {
    pair: ['loratadine', 'clarithromycin'],
    severity: SEVERITY.MINOR,
    mechanism: 'Clarithromycin may increase loratadine levels via CYP3A4 inhibition. Clinical significance usually low.',
    action: 'Monitor for increased sedation or dry mouth.',
    tags: ['cyp'],
  },
  {
    pair: ['acetaminophen', 'warfarin'],
    severity: SEVERITY.MODERATE,
    mechanism: 'High-dose acetaminophen (>2g/day) may increase INR with chronic use. Occasional use is generally safe.',
    action: 'Limit acetaminophen to <2g/day if on warfarin. Monitor INR with chronic use.',
    tags: ['bleeding'],
  },
  {
    pair: ['omeprazole', 'clarithromycin'],
    severity: SEVERITY.MINOR,
    mechanism: 'Clarithromycin may increase omeprazole levels. Often intentionally co-prescribed for H. pylori.',
    action: 'No action typically needed. Monitor for increased PPI side effects.',
    tags: ['cyp'],
  },
  {
    pair: ['amlodipine', 'clarithromycin'],
    severity: SEVERITY.MODERATE,
    mechanism: 'Clarithromycin inhibits CYP3A4, increasing amlodipine levels. Risk of hypotension.',
    action: 'Monitor blood pressure. May need amlodipine dose reduction.',
    tags: ['cyp', 'cardiovascular'],
  },
  {
    pair: ['vitamin-d3', 'calcium-carbonate'],
    severity: SEVERITY.NONE,
    mechanism: 'Often co-prescribed. Vitamin D enhances calcium absorption - this is therapeutic, not an adverse interaction.',
    action: 'No action needed. This is a beneficial combination.',
    tags: ['beneficial'],
  },
  {
    pair: ['metformin', 'cimetidine'],
    severity: SEVERITY.MINOR,
    mechanism: 'Cimetidine may reduce metformin clearance.',
    action: 'Monitor for metformin side effects.',
    tags: ['renal'],
  },
  {
    pair: ['azithromycin', 'calcium-antacid'],
    severity: SEVERITY.MINOR,
    mechanism: 'Antacids may reduce azithromycin peak levels but not overall absorption significantly.',
    action: 'Separate by 2 hours to be safe.',
    tags: ['absorption'],
  },
];

// Additional drug entries referenced in rules but defined here for completeness
// (amlodipine, esomeprazole, cimetidine are added to the rules above)

/**
 * Normalize a pair key so [a,b] and [b,a] produce the same key
 */
function pairKey(a, b) {
  return [a, b].sort().join('::');
}

// Build lookup map for O(1) interaction rule access
const INTERACTION_MAP = new Map();
for (const rule of INTERACTION_RULES) {
  const key = pairKey(rule.pair[0], rule.pair[1]);
  INTERACTION_MAP.set(key, rule);
}

/**
 * Get the interaction rule between two drug IDs, or null if none exists.
 */
export function getInteractionRule(drugAId, drugBId) {
  if (drugAId === drugBId) return null;
  return INTERACTION_MAP.get(pairKey(drugAId, drugBId)) || null;
}

/**
 * Detect duplicate therapy (two drugs from the same class)
 */
export function detectDuplicateTherapy(drugIds) {
  const drugs = drugIds.map((id) => getMedication(id)).filter(Boolean);
  const duplicates = [];

  for (let i = 0; i < drugs.length; i++) {
    for (let j = i + 1; j < drugs.length; j++) {
      const a = drugs[i];
      const b = drugs[j];

      // Check if same drug class
      if (a.drugClass === b.drugClass) {
        duplicates.push({
          type: 'same_class',
          drugA: a.id,
          drugB: b.id,
          drugAName: a.name,
          drugBName: b.name,
          drugClass: a.drugClass,
          severity: SEVERITY.MODERATE,
          mechanism: `Both ${a.name} and ${b.name} belong to the ${a.drugClass} class. Duplicate therapy increases side effect risk without added benefit.`,
          action: 'Ask your pharmacist or prescriber if both medications are necessary.',
        });
      }

      // Check duplicatesWith arrays
      if (a.duplicatesWith.includes(b.drugClass) || b.duplicatesWith.includes(a.drugClass)) {
        // Only add if not already added as same_class
        const alreadyAdded = duplicates.some(
          (d) =>
            (d.drugA === a.id && d.drugB === b.id) ||
            (d.drugA === b.id && d.drugB === a.id)
        );
        if (!alreadyAdded) {
          duplicates.push({
            type: 'cross_class',
            drugA: a.id,
            drugB: b.id,
            drugAName: a.name,
            drugBName: b.name,
            drugClass: `${a.drugClass} + ${b.drugClass}`,
            severity: SEVERITY.MINOR,
            mechanism: `${a.name} (${a.drugClass}) and ${b.name} (${b.drugClass}) may represent overlapping therapy.`,
            action: 'Ask your pharmacist to review for duplicate therapy.',
          });
        }
      }
    }
  }

  return duplicates;
}

/**
 * Calculate cumulative risk scores across a drug list
 */
export function calculateCumulativeRisk(drugIds) {
  const drugs = drugIds.map((id) => getMedication(id)).filter(Boolean);

  let qtScore = 0;
  let bleedingScore = 0;
  let serotonergicScore = 0;

  const qtDrugs = [];
  const bleedingDrugs = [];
  const serotonergicDrugs = [];

  for (const drug of drugs) {
    if (drug.qtRisk > 0) {
      qtScore += drug.qtRisk;
      qtDrugs.push({ id: drug.id, name: drug.name, risk: drug.qtRisk });
    }
    if (drug.bleedingRisk > 0) {
      bleedingScore += drug.bleedingRisk;
      bleedingDrugs.push({ id: drug.id, name: drug.name, risk: drug.bleedingRisk });
    }
    if (drug.serotonergicLoad > 0) {
      serotonergicScore += drug.serotonergicLoad;
      serotonergicDrugs.push({ id: drug.id, name: drug.name, load: drug.serotonergicLoad });
    }
  }

  return {
    qt: {
      score: qtScore,
      level: qtScore >= 5 ? 'high' : qtScore >= 3 ? 'moderate' : qtScore >= 1 ? 'low' : 'none',
      drugs: qtDrugs,
    },
    bleeding: {
      score: bleedingScore,
      level: bleedingScore >= 5 ? 'high' : bleedingScore >= 3 ? 'moderate' : bleedingScore >= 1 ? 'low' : 'none',
      drugs: bleedingDrugs,
    },
    serotonergic: {
      score: serotonergicScore,
      level: serotonergicScore >= 5 ? 'high' : serotonergicScore >= 3 ? 'moderate' : serotonergicScore >= 1 ? 'low' : 'none',
      drugs: serotonergicDrugs,
    },
  };
}

/**
 * Analyze CYP450 interactions in a drug list.
 * Detects when one drug inhibits/induces an enzyme that another drug is a substrate for.
 */
export function analyzeCYPInteractions(drugIds) {
  const drugs = drugIds.map((id) => getMedication(id)).filter(Boolean);
  const interactions = [];

  for (let i = 0; i < drugs.length; i++) {
    for (let j = 0; j < drugs.length; j++) {
      if (i === j) continue;

      const inhibitor = drugs[i];
      const substrate = drugs[j];

      // Check each enzyme
      for (const enzyme of ['CYP3A4', 'CYP2D6', 'CYP2C9', 'CYP2C19']) {
        const inhibitorRole = inhibitor.cypRoles[enzyme] || inhibitor.cypRoles[`${enzyme}_inhibitor`];
        const substrateRole = substrate.cypRoles[enzyme] || substrate.cypRoles[`${enzyme}_substrate`];

        if (inhibitorRole === 'inhibitor' && substrateRole === 'substrate') {
          // Check if this pair already has a specific rule
          const existingRule = getInteractionRule(inhibitor.id, substrate.id);
          if (!existingRule || !existingRule.tags.includes('cyp')) {
            interactions.push({
              type: 'cyp_inhibition',
              inhibitor: inhibitor.id,
              inhibitorName: inhibitor.name,
              substrate: substrate.id,
              substrateName: substrate.name,
              enzyme,
              severity: SEVERITY.MODERATE,
              mechanism: `${inhibitor.name} inhibits ${enzyme}, which metabolizes ${substrate.name}. This may increase ${substrate.name} levels and side effects.`,
              action: `Ask your pharmacist about ${substrate.name} dose adjustment or monitoring.`,
            });
          }
        }

        if (inhibitorRole === 'inducer' && substrateRole === 'substrate') {
          const existingRule = getInteractionRule(inhibitor.id, substrate.id);
          if (!existingRule || !existingRule.tags.includes('cyp')) {
            interactions.push({
              type: 'cyp_induction',
              inducer: inhibitor.id,
              inducerName: inhibitor.name,
              substrate: substrate.id,
              substrateName: substrate.name,
              enzyme,
              severity: SEVERITY.MODERATE,
              mechanism: `${inhibitor.name} induces ${enzyme}, which metabolizes ${substrate.name}. This may decrease ${substrate.name} levels and effectiveness.`,
              action: `Ask your prescriber about ${substrate.name} dose adjustment.`,
            });
          }
        }
      }
    }
  }

  return interactions;
}

/**
 * Main interaction analyzer - analyzes all pairwise interactions in a drug list.
 * Returns a comprehensive report.
 */
export function analyzeInteractions(drugIds) {
  // Remove duplicates and invalid IDs
  const uniqueIds = [...new Set(drugIds)].filter((id) => getMedication(id));

  if (uniqueIds.length < 2) {
    return {
      drugIds: uniqueIds,
      drugCount: uniqueIds.length,
      interactions: [],
      duplicates: [],
      cypInteractions: [],
      cumulativeRisk: calculateCumulativeRisk(uniqueIds),
      summary: {
        major: 0,
        moderate: 0,
        minor: 0,
        total: 0,
        overallRisk: 'none',
      },
    };
  }

  const interactions = [];
  const seenPairs = new Set();

  // Pairwise rule-based interactions
  for (let i = 0; i < uniqueIds.length; i++) {
    for (let j = i + 1; j < uniqueIds.length; j++) {
      const key = pairKey(uniqueIds[i], uniqueIds[j]);
      if (seenPairs.has(key)) continue;
      seenPairs.add(key);

      const rule = getInteractionRule(uniqueIds[i], uniqueIds[j]);
      if (rule) {
        const drugA = getMedication(uniqueIds[i]);
        const drugB = getMedication(uniqueIds[j]);
        interactions.push({
          drugA: drugA.id,
          drugB: drugB.id,
          drugAName: drugA.name,
          drugBName: drugB.name,
          severity: rule.severity,
          mechanism: rule.mechanism,
          action: rule.action,
          tags: rule.tags,
          source: 'rule',
        });
      }
    }
  }

  // Duplicate therapy detection
  const duplicates = detectDuplicateTherapy(uniqueIds);

  // CYP450-mediated interactions not covered by specific rules
  const cypInteractions = analyzeCYPInteractions(uniqueIds);

  // Cumulative risk
  const cumulativeRisk = calculateCumulativeRisk(uniqueIds);

  // Summary counts
  const allInteractions = [...interactions, ...duplicates, ...cypInteractions];
  const summary = {
    major: allInteractions.filter((i) => i.severity === SEVERITY.MAJOR).length,
    moderate: allInteractions.filter((i) => i.severity === SEVERITY.MODERATE).length,
    minor: allInteractions.filter((i) => i.severity === SEVERITY.MINOR).length,
    total: allInteractions.length,
    overallRisk: 'none',
  };

  if (summary.major > 0) summary.overallRisk = 'high';
  else if (summary.moderate > 0) summary.overallRisk = 'moderate';
  else if (summary.minor > 0) summary.overallRisk = 'low';

  return {
    drugIds: uniqueIds,
    drugCount: uniqueIds.length,
    interactions,
    duplicates,
    cypInteractions,
    cumulativeRisk,
    summary,
  };
}

/**
 * Get all interactions for a specific drug against a list of other drugs.
 */
export function getDrugInteractions(drugId, otherDrugIds) {
  const results = [];
  for (const otherId of otherDrugIds) {
    if (otherId === drugId) continue;
    const rule = getInteractionRule(drugId, otherId);
    if (rule) {
      const drug = getMedication(drugId);
      const other = getMedication(otherId);
      results.push({
        drugA: drug.id,
        drugB: other.id,
        drugAName: drug.name,
        drugBName: other.name,
        severity: rule.severity,
        mechanism: rule.mechanism,
        action: rule.action,
        tags: rule.tags,
      });
    }
  }
  return results;
}

export { INTERACTION_RULES };
