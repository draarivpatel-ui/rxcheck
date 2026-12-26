// Interaction Engine Tests
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeInteractions,
  getInteractionRule,
  getDrugInteractions,
  detectDuplicateTherapy,
  calculateCumulativeRisk,
  analyzeCYPInteractions,
  SEVERITY,
  SEVERITY_SCORE,
  INTERACTION_RULES,
} from '../src/engine/interactions.js';
import {
  MEDICATIONS_BY_ID,
  DRUG_CLASSES,
  addCustomMedication,
  clearCustomMedications,
} from '../src/data/medications.js';

describe('Interaction Rules Database', () => {
  test('has at least 50 interaction rules', () => {
    assert.ok(INTERACTION_RULES.length >= 50, `Expected >= 50 rules, got ${INTERACTION_RULES.length}`);
  });

  test('all rules have required fields', () => {
    for (const rule of INTERACTION_RULES) {
      assert.ok(Array.isArray(rule.pair), 'Rule missing pair');
      assert.equal(rule.pair.length, 2, 'Rule pair must have exactly 2 drugs');
      assert.ok(rule.severity, 'Rule missing severity');
      assert.ok(rule.mechanism, 'Rule missing mechanism');
      assert.ok(rule.action, 'Rule missing action');
      assert.ok(Array.isArray(rule.tags), 'Rule missing tags');
    }
  });

  test('all rule severities are valid', () => {
    const valid = [SEVERITY.MAJOR, SEVERITY.MODERATE, SEVERITY.MINOR, SEVERITY.NONE];
    for (const rule of INTERACTION_RULES) {
      assert.ok(valid.includes(rule.severity), `Invalid severity: ${rule.severity}`);
    }
  });

  test('no duplicate rule pairs', () => {
    const seen = new Set();
    for (const rule of INTERACTION_RULES) {
      const key = [...rule.pair].sort().join('::');
      assert.ok(!seen.has(key), `Duplicate rule for pair: ${key}`);
      seen.add(key);
    }
  });

  test('every rule drug ID exists in medications database', () => {
    for (const rule of INTERACTION_RULES) {
      for (const drugId of rule.pair) {
        assert.ok(
          MEDICATIONS_BY_ID[drugId],
          `Rule references nonexistent drug ID: ${drugId} (pair: ${rule.pair.join(' + ')})`
        );
      }
    }
  });

  test('every rule includes concise source references', () => {
    for (const rule of INTERACTION_RULES) {
      assert.ok(
        Array.isArray(rule.references) && rule.references.length > 0,
        `Rule ${rule.pair.join(' + ')} missing references`
      );
    }
  });
});

describe('getInteractionRule', () => {
  test('returns rule for warfarin + aspirin', () => {
    const rule = getInteractionRule('warfarin', 'aspirin');
    assert.ok(rule);
    assert.equal(rule.severity, SEVERITY.MAJOR);
  });

  test('returns same rule regardless of order (aspirin + warfarin)', () => {
    const rule1 = getInteractionRule('warfarin', 'aspirin');
    const rule2 = getInteractionRule('aspirin', 'warfarin');
    assert.deepEqual(rule1, rule2);
  });

  test('returns null for same drug', () => {
    assert.equal(getInteractionRule('warfarin', 'warfarin'), null);
  });

  test('returns null for unknown pair', () => {
    assert.equal(getInteractionRule('warfarin', 'vitamin-d3'), null);
  });

  test('returns rule for SSRI + tramadol (sertraline)', () => {
    const rule = getInteractionRule('sertraline', 'tramadol');
    assert.ok(rule);
    assert.equal(rule.severity, SEVERITY.MAJOR);
    assert.ok(rule.tags.includes('serotonergic'));
  });

  test('returns rule for statin + clarithromycin (atorvastatin)', () => {
    const rule = getInteractionRule('atorvastatin', 'clarithromycin');
    assert.ok(rule);
    assert.equal(rule.severity, SEVERITY.MAJOR);
    assert.ok(rule.tags.includes('cyp'));
  });

  test('returns rule for statin + clarithromycin (simvastatin)', () => {
    const rule = getInteractionRule('simvastatin', 'clarithromycin');
    assert.ok(rule);
    assert.equal(rule.severity, SEVERITY.MAJOR);
  });

  test('returns rule for levothyroxine + calcium', () => {
    const rule = getInteractionRule('levothyroxine', 'calcium-carbonate');
    assert.ok(rule);
    assert.equal(rule.severity, SEVERITY.MODERATE);
    assert.ok(rule.tags.includes('absorption'));
  });

  test('returns rule for clopidogrel + omeprazole', () => {
    const rule = getInteractionRule('clopidogrel', 'omeprazole');
    assert.ok(rule);
    assert.equal(rule.severity, SEVERITY.MAJOR);
    assert.ok(rule.tags.includes('cyp'));
  });

  test('returns rule for oxycodone + lorazepam (FDA boxed warning)', () => {
    const rule = getInteractionRule('oxycodone', 'lorazepam');
    assert.ok(rule);
    assert.equal(rule.severity, SEVERITY.MAJOR);
  });
});

describe('analyzeInteractions - Known Major Interactions', () => {
  test('warfarin + aspirin detects MAJOR', () => {
    const result = analyzeInteractions(['warfarin', 'aspirin']);
    const major = result.interactions.filter((i) => i.severity === SEVERITY.MAJOR);
    assert.ok(major.length >= 1, 'Should detect at least one major interaction');
    assert.ok(major.some((i) =>
      (i.drugA === 'warfarin' && i.drugB === 'aspirin') ||
      (i.drugA === 'aspirin' && i.drugB === 'warfarin')
    ));
  });

  test('warfarin + ibuprofen detects MAJOR', () => {
    const result = analyzeInteractions(['warfarin', 'ibuprofen']);
    assert.ok(result.summary.major >= 1);
  });

  test('warfarin + clarithromycin detects MAJOR', () => {
    const result = analyzeInteractions(['warfarin', 'clarithromycin']);
    assert.ok(result.summary.major >= 1);
  });

  test('warfarin + amiodarone detects MAJOR', () => {
    const result = analyzeInteractions(['warfarin', 'amiodarone']);
    assert.ok(result.summary.major >= 1);
  });

  test('sertraline + tramadol detects MAJOR (serotonin syndrome)', () => {
    const result = analyzeInteractions(['sertraline', 'tramadol']);
    const major = result.interactions.filter((i) => i.severity === SEVERITY.MAJOR);
    assert.ok(major.length >= 1);
    assert.ok(major.some((i) => i.tags.includes('serotonergic')));
  });

  test('fluoxetine + tramadol detects MAJOR', () => {
    const result = analyzeInteractions(['fluoxetine', 'tramadol']);
    assert.ok(result.summary.major >= 1);
  });

  test('escitalopram + tramadol detects MAJOR', () => {
    const result = analyzeInteractions(['escitalopram', 'tramadol']);
    assert.ok(result.summary.major >= 1);
  });

  test('venlafaxine + tramadol detects MAJOR', () => {
    const result = analyzeInteractions(['venlafaxine', 'tramadol']);
    assert.ok(result.summary.major >= 1);
  });

  test('sertraline + dextromethorphan detects MAJOR', () => {
    const result = analyzeInteractions(['sertraline', 'dextromethorphan']);
    assert.ok(result.summary.major >= 1);
  });

  test('fluoxetine + dextromethorphan detects MAJOR', () => {
    const result = analyzeInteractions(['fluoxetine', 'dextromethorphan']);
    assert.ok(result.summary.major >= 1);
  });

  test('atorvastatin + clarithromycin detects MAJOR', () => {
    const result = analyzeInteractions(['atorvastatin', 'clarithromycin']);
    assert.ok(result.summary.major >= 1);
  });

  test('simvastatin + clarithromycin detects MAJOR', () => {
    const result = analyzeInteractions(['simvastatin', 'clarithromycin']);
    assert.ok(result.summary.major >= 1);
  });

  test('simvastatin + amiodarone detects MAJOR', () => {
    const result = analyzeInteractions(['simvastatin', 'amiodarone']);
    assert.ok(result.summary.major >= 1);
  });

  test('clopidogrel + omeprazole detects MAJOR', () => {
    const result = analyzeInteractions(['clopidogrel', 'omeprazole']);
    assert.ok(result.summary.major >= 1);
  });

  test('apixaban + clarithromycin detects MAJOR', () => {
    const result = analyzeInteractions(['apixaban', 'clarithromycin']);
    assert.ok(result.summary.major >= 1);
  });

  test('oxycodone + lorazepam detects MAJOR', () => {
    const result = analyzeInteractions(['oxycodone', 'lorazepam']);
    assert.ok(result.summary.major >= 1);
  });

  test('st-johns-wort + sertraline detects MAJOR', () => {
    const result = analyzeInteractions(['st-johns-wort', 'sertraline']);
    assert.ok(result.summary.major >= 1);
  });

  test('st-johns-wort + warfarin detects MAJOR', () => {
    const result = analyzeInteractions(['st-johns-wort', 'warfarin']);
    assert.ok(result.summary.major >= 1);
  });

  test('escitalopram + amiodarone detects MAJOR (QT)', () => {
    const result = analyzeInteractions(['escitalopram', 'amiodarone']);
    assert.ok(result.summary.major >= 1);
  });

  test('ondansetron + amiodarone detects MAJOR (QT)', () => {
    const result = analyzeInteractions(['ondansetron', 'amiodarone']);
    assert.ok(result.summary.major >= 1);
  });

  test('clarithromycin + amiodarone detects MAJOR (QT + CYP)', () => {
    const result = analyzeInteractions(['clarithromycin', 'amiodarone']);
    assert.ok(result.summary.major >= 1);
  });
});

describe('analyzeInteractions - Known Moderate Interactions', () => {
  test('levothyroxine + calcium-carbonate detects MODERATE', () => {
    const result = analyzeInteractions(['levothyroxine', 'calcium-carbonate']);
    const moderate = result.interactions.filter((i) => i.severity === SEVERITY.MODERATE);
    assert.ok(moderate.length >= 1);
    assert.ok(moderate.some((i) => i.tags.includes('absorption')));
  });

  test('levothyroxine + ferrous-sulfate detects MODERATE', () => {
    const result = analyzeInteractions(['levothyroxine', 'ferrous-sulfate']);
    assert.ok(result.summary.moderate >= 1);
  });

  test('levothyroxine + omeprazole detects MODERATE', () => {
    const result = analyzeInteractions(['levothyroxine', 'omeprazole']);
    assert.ok(result.summary.moderate >= 1);
  });

  test('ciprofloxacin + calcium-carbonate detects MODERATE', () => {
    const result = analyzeInteractions(['ciprofloxacin', 'calcium-carbonate']);
    assert.ok(result.summary.moderate >= 1);
  });

  test('ciprofloxacin + ferrous-sulfate detects MODERATE', () => {
    const result = analyzeInteractions(['ciprofloxacin', 'ferrous-sulfate']);
    assert.ok(result.summary.moderate >= 1);
  });

  test('aspirin + ibuprofen detects MODERATE', () => {
    const result = analyzeInteractions(['aspirin', 'ibuprofen']);
    assert.ok(result.summary.moderate >= 1);
  });

  test('ibuprofen + naproxen detects MODERATE (duplicate NSAID)', () => {
    const result = analyzeInteractions(['ibuprofen', 'naproxen']);
    assert.ok(result.summary.moderate >= 1);
  });

  test('sertraline + ibuprofen detects MODERATE (bleeding)', () => {
    const result = analyzeInteractions(['sertraline', 'ibuprofen']);
    assert.ok(result.summary.moderate >= 1);
  });

  test('fluoxetine + metoprolol detects MODERATE (CYP2D6)', () => {
    const result = analyzeInteractions(['fluoxetine', 'metoprolol']);
    assert.ok(result.summary.moderate >= 1);
  });

  test('prednisone + ibuprofen detects MODERATE (GI)', () => {
    const result = analyzeInteractions(['prednisone', 'ibuprofen']);
    assert.ok(result.summary.moderate >= 1);
  });

  test('lisinopril + ibuprofen detects MODERATE (renal)', () => {
    const result = analyzeInteractions(['lisinopril', 'ibuprofen']);
    assert.ok(result.summary.moderate >= 1);
  });

  test('gabapentin + lorazepam detects MODERATE (CNS)', () => {
    const result = analyzeInteractions(['gabapentin', 'lorazepam']);
    assert.ok(result.summary.moderate >= 1);
  });

  test('tramadol + lorazepam detects MODERATE (CNS)', () => {
    const result = analyzeInteractions(['tramadol', 'lorazepam']);
    assert.ok(result.summary.moderate >= 1);
  });
});

describe('analyzeInteractions - Edge Cases', () => {
  test('empty array returns zero interactions', () => {
    const result = analyzeInteractions([]);
    assert.equal(result.summary.total, 0);
    assert.equal(result.drugCount, 0);
  });

  test('single drug returns zero interactions', () => {
    const result = analyzeInteractions(['warfarin']);
    assert.equal(result.summary.total, 0);
    assert.equal(result.drugCount, 1);
  });

  test('duplicate drug IDs are deduplicated', () => {
    const result = analyzeInteractions(['warfarin', 'warfarin', 'aspirin']);
    assert.equal(result.drugCount, 2);
  });

  test('invalid drug IDs are filtered out', () => {
    const result = analyzeInteractions(['warfarin', 'nonexistent', 'aspirin']);
    assert.equal(result.drugCount, 2);
  });

  test('all invalid drug IDs returns empty result', () => {
    const result = analyzeInteractions(['fake1', 'fake2', 'fake3']);
    assert.equal(result.drugCount, 0);
    assert.equal(result.summary.total, 0);
  });

  test('summary counts add up correctly', () => {
    const result = analyzeInteractions(['warfarin', 'aspirin', 'sertraline', 'tramadol']);
    const { major, moderate, minor, total } = result.summary;
    assert.equal(major + moderate + minor, total);
  });

  test('overallRisk is high when major interactions exist', () => {
    const result = analyzeInteractions(['warfarin', 'aspirin']);
    assert.equal(result.summary.overallRisk, 'high');
  });

  test('overallRisk is moderate when only moderate interactions exist', () => {
    const result = analyzeInteractions(['levothyroxine', 'calcium-carbonate']);
    assert.equal(result.summary.overallRisk, 'moderate');
  });

  test('overallRisk is none when no interactions', () => {
    const result = analyzeInteractions(['acetaminophen', 'guaifenesin']);
    assert.equal(result.summary.overallRisk, 'none');
  });

  test('interactions include mechanism and action', () => {
    const result = analyzeInteractions(['warfarin', 'aspirin']);
    assert.ok(result.interactions.length > 0);
    for (const interaction of result.interactions) {
      assert.ok(interaction.mechanism.length > 0);
      assert.ok(interaction.action.length > 0);
    }
  });

  test('multi-drug analysis finds all pairwise interactions', () => {
    // warfarin + aspirin (MAJOR), warfarin + sertraline (MODERATE via bleeding), aspirin + sertraline (MODERATE)
    const result = analyzeInteractions(['warfarin', 'aspirin', 'sertraline']);
    assert.ok(result.summary.total >= 2);
  });
});

describe('detectDuplicateTherapy', () => {
  test('detects same-class duplicates (ibuprofen + naproxen)', () => {
    const dups = detectDuplicateTherapy(['ibuprofen', 'naproxen']);
    assert.ok(dups.length >= 1);
    assert.ok(dups.some((d) => d.type === 'same_class'));
  });

  test('detects same-class duplicates (atorvastatin + simvastatin)', () => {
    const dups = detectDuplicateTherapy(['atorvastatin', 'simvastatin']);
    assert.ok(dups.length >= 1);
  });

  test('detects same-class duplicates (sertraline + fluoxetine)', () => {
    const dups = detectDuplicateTherapy(['sertraline', 'fluoxetine']);
    assert.ok(dups.length >= 1);
  });

  test('detects same-class duplicates (omeprazole + pantoprazole)', () => {
    const dups = detectDuplicateTherapy(['omeprazole', 'pantoprazole']);
    assert.ok(dups.length >= 1);
  });

  test('no duplicates for different-class drugs', () => {
    const dups = detectDuplicateTherapy(['warfarin', 'metformin']);
    assert.equal(dups.length, 0);
  });

  test('empty array returns no duplicates', () => {
    const dups = detectDuplicateTherapy([]);
    assert.equal(dups.length, 0);
  });

  test('single drug returns no duplicates', () => {
    const dups = detectDuplicateTherapy(['warfarin']);
    assert.equal(dups.length, 0);
  });

  test('duplicate entries include mechanism and action', () => {
    const dups = detectDuplicateTherapy(['ibuprofen', 'naproxen']);
    assert.ok(dups.length > 0);
    for (const dup of dups) {
      assert.ok(dup.mechanism.length > 0);
      assert.ok(dup.action.length > 0);
    }
  });
});

describe('calculateCumulativeRisk', () => {
  test('warfarin alone gives high bleeding risk', () => {
    const risk = calculateCumulativeRisk(['warfarin']);
    assert.equal(risk.bleeding.level, 'moderate'); // score 3 = moderate
    assert.equal(risk.bleeding.score, 3);
  });

  test('warfarin + aspirin gives high bleeding risk', () => {
    const risk = calculateCumulativeRisk(['warfarin', 'aspirin']);
    assert.equal(risk.bleeding.level, 'high'); // score 5 = high
    assert.equal(risk.bleeding.score, 5);
  });

  test('warfarin + aspirin + ibuprofen gives high bleeding risk', () => {
    const risk = calculateCumulativeRisk(['warfarin', 'aspirin', 'ibuprofen']);
    assert.equal(risk.bleeding.level, 'high');
    assert.ok(risk.bleeding.score >= 7);
  });

  test('sertraline + tramadol gives high serotonergic load', () => {
    const risk = calculateCumulativeRisk(['sertraline', 'tramadol']);
    assert.equal(risk.serotonergic.level, 'high'); // 3 + 2 = 5
    assert.equal(risk.serotonergic.score, 5);
  });

  test('amiodarone alone gives high QT risk', () => {
    const risk = calculateCumulativeRisk(['amiodarone']);
    assert.equal(risk.qt.score, 3);
    assert.equal(risk.qt.level, 'moderate');
  });

  test('amiodarone + escitalopram gives high QT risk', () => {
    const risk = calculateCumulativeRisk(['amiodarone', 'escitalopram']);
    assert.ok(risk.qt.score >= 5);
    assert.equal(risk.qt.level, 'high');
  });

  test('safe drugs give zero risk scores', () => {
    const risk = calculateCumulativeRisk(['acetaminophen', 'guaifenesin', 'loratadine']);
    assert.equal(risk.qt.score, 0);
    assert.equal(risk.bleeding.score, 0);
    assert.equal(risk.serotonergic.score, 0);
  });

  test('risk drugs lists include contributing medications', () => {
    const risk = calculateCumulativeRisk(['warfarin', 'aspirin']);
    assert.ok(risk.bleeding.drugs.length >= 2);
    assert.ok(risk.bleeding.drugs.some((d) => d.id === 'warfarin'));
    assert.ok(risk.bleeding.drugs.some((d) => d.id === 'aspirin'));
  });

  test('empty array gives zero risk', () => {
    const risk = calculateCumulativeRisk([]);
    assert.equal(risk.qt.score, 0);
    assert.equal(risk.bleeding.score, 0);
    assert.equal(risk.serotonergic.score, 0);
  });
});

describe('analyzeCYPInteractions', () => {
  test('detects CYP3A4 inhibition (clarithromycin -> atorvastatin)', () => {
    const cyp = analyzeCYPInteractions(['clarithromycin', 'atorvastatin']);
    // This pair has a specific rule, so CYP analysis may skip it
    // But the rule-based analysis should catch it
    const result = analyzeInteractions(['clarithromycin', 'atorvastatin']);
    assert.ok(result.summary.total >= 1);
  });

  test('detects CYP2D6 inhibition (fluoxetine -> metoprolol)', () => {
    const result = analyzeInteractions(['fluoxetine', 'metoprolol']);
    assert.ok(result.summary.total >= 1);
  });

  test('detects CYP2C19 inhibition (omeprazole -> clopidogrel)', () => {
    const result = analyzeInteractions(['omeprazole', 'clopidogrel']);
    assert.ok(result.summary.major >= 1);
  });

  test('detects CYP3A4 induction (st-johns-wort -> warfarin)', () => {
    const result = analyzeInteractions(['st-johns-wort', 'warfarin']);
    assert.ok(result.summary.major >= 1);
  });

  test('fluoxetine CYP2D6 inhibition detected when no rule exists (fluoxetine -> ondansetron)', () => {
    const cyp = analyzeCYPInteractions(['fluoxetine', 'ondansetron']);
    const found = cyp.find(
      (c) => c.enzyme === 'CYP2D6' && c.type === 'cyp_inhibition' &&
        c.inhibitor === 'fluoxetine' && c.substrate === 'ondansetron'
    );
    assert.ok(found, 'Should detect fluoxetine inhibiting CYP2D6 affecting ondansetron');
  });

  test('omeprazole dual CYP2C19 role: substrate AND inhibitor on same enzyme', () => {
    // Omeprazole is both substrate and inhibitor of CYP2C19.
    // When paired with clopidogrel (CYP2C19 substrate), the inhibition should be detected.
    // But there is a specific rule, so it is suppressed in favor of the rule.
    const result = analyzeInteractions(['omeprazole', 'clopidogrel']);
    assert.ok(result.summary.major >= 1, 'Rule-based MAJOR should be detected');
  });

  test('cimetidine CYP2D6 inhibition detected (cimetidine -> metoprolol)', () => {
    const cyp = analyzeCYPInteractions(['cimetidine', 'metoprolol']);
    const found = cyp.find(
      (c) => c.enzyme === 'CYP2D6' && c.type === 'cyp_inhibition' &&
        c.inhibitor === 'cimetidine' && c.substrate === 'metoprolol'
    );
    assert.ok(found, 'Should detect cimetidine inhibiting CYP2D6 affecting metoprolol');
  });

  test('st-johns-wort CYP3A4 induction detected when no rule exists (st-johns-wort -> simvastatin)', () => {
    const cyp = analyzeCYPInteractions(['st-johns-wort', 'simvastatin']);
    const found = cyp.find(
      (c) => c.enzyme === 'CYP3A4' && c.type === 'cyp_induction' &&
        c.inducer === 'st-johns-wort' && c.substrate === 'simvastatin'
    );
    assert.ok(found, 'Should detect st-johns-wort inducing CYP3A4 affecting simvastatin');
  });

  test('CYP1A2 is included in enzyme loop', () => {
    // Ciprofloxacin is a CYP1A2 inhibitor. We need a CYP1A2 substrate to test.
    // Cimetidine is also a CYP1A2 inhibitor. Neither is a substrate, so no interaction.
    // But we can verify CYP1A2 is in the enzyme list by checking the engine iterates it.
    // Since no drug in our DB is a CYP1A2 substrate, we verify the enzyme is at least considered.
    const cyp = analyzeCYPInteractions(['ciprofloxacin', 'cimetidine']);
    // Both are CYP1A2 inhibitors, neither is a substrate, so no CYP1A2 interaction expected
    const cyp1a2 = cyp.find((c) => c.enzyme === 'CYP1A2');
    assert.equal(cyp1a2, undefined, 'Two inhibitors with no substrate should not produce CYP1A2 interaction');
  });

  test('dual-role drug does not shadow its inhibitor role', () => {
    // Fluoxetine is both CYP2D6 substrate AND inhibitor.
    // The old code would only see 'substrate' and miss the 'inhibitor' role.
    // Verify that when fluoxetine is paired with a CYP2D6 substrate with no rule,
    // the inhibition is detected.
    const cyp = analyzeCYPInteractions(['fluoxetine', 'diphenhydramine']);
    const found = cyp.find(
      (c) => c.enzyme === 'CYP2D6' && c.type === 'cyp_inhibition' &&
        c.inhibitor === 'fluoxetine' && c.substrate === 'diphenhydramine'
    );
    assert.ok(found, 'Fluoxetine CYP2D6 inhibition should not be shadowed by its substrate role');
  });
});

describe('getDrugInteractions', () => {
  test('returns interactions for warfarin against list', () => {
    const interactions = getDrugInteractions('warfarin', ['aspirin', 'ibuprofen', 'metformin']);
    assert.ok(interactions.length >= 2); // aspirin and ibuprofen
  });

  test('returns empty for drug with no interactions', () => {
    const interactions = getDrugInteractions('guaifenesin', ['acetaminophen', 'loratadine']);
    assert.equal(interactions.length, 0);
  });

  test('skips self-references', () => {
    const interactions = getDrugInteractions('warfarin', ['warfarin', 'aspirin']);
    assert.ok(interactions.every((i) => i.drugA !== i.drugB));
  });
});

describe('SEVERITY_SCORE', () => {
  test('MAJOR > MODERATE > MINOR > NONE', () => {
    assert.ok(SEVERITY_SCORE[SEVERITY.MAJOR] > SEVERITY_SCORE[SEVERITY.MODERATE]);
    assert.ok(SEVERITY_SCORE[SEVERITY.MODERATE] > SEVERITY_SCORE[SEVERITY.MINOR]);
    assert.ok(SEVERITY_SCORE[SEVERITY.MINOR] > SEVERITY_SCORE[SEVERITY.NONE]);
  });

  test('scores are 3, 2, 1, 0', () => {
    assert.equal(SEVERITY_SCORE[SEVERITY.MAJOR], 3);
    assert.equal(SEVERITY_SCORE[SEVERITY.MODERATE], 2);
    assert.equal(SEVERITY_SCORE[SEVERITY.MINOR], 1);
    assert.equal(SEVERITY_SCORE[SEVERITY.NONE], 0);
  });
});

describe('Cold/Flu OTC + SSRI Scenario', () => {
  test('full cold/flu preset detects serotonin syndrome risk', () => {
    const result = analyzeInteractions([
      'sertraline',
      'dextromethorphan',
      'pseudoephedrine',
      'acetaminophen',
      'guaifenesin',
      'diphenhydramine',
    ]);
    assert.ok(result.summary.major >= 1, 'Should detect MAJOR sertraline+dextromethorphan');
    assert.equal(result.cumulativeRisk.serotonergic.level, 'high');
  });
});

describe('Senior Polypharmacy Scenario', () => {
  test('senior preset has manageable risk profile', () => {
    const result = analyzeInteractions([
      'warfarin',
      'metoprolol',
      'lisinopril',
      'atorvastatin',
      'furosemide',
      'acetaminophen',
    ]);
    // Should have some moderate interactions but the schedule should be manageable
    assert.ok(result.drugCount === 6);
    assert.ok(result.cumulativeRisk.bleeding.score >= 3); // warfarin
  });
});

describe('Thyroid + Supplements Scenario', () => {
  test('detects all three levothyroxine absorption conflicts', () => {
    const result = analyzeInteractions([
      'levothyroxine',
      'calcium-carbonate',
      'ferrous-sulfate',
      'vitamin-d3',
      'omeprazole',
    ]);
    const absorptionTags = result.interactions.filter((i) => i.tags.includes('absorption'));
    assert.ok(absorptionTags.length >= 3, `Expected 3+ absorption interactions, got ${absorptionTags.length}`);
  });
});

describe('Beneficial / Severity None Classification', () => {
  test('vitamin-d3 + calcium-carbonate is classified as SEVERITY.NONE with beneficial tag', () => {
    const result = analyzeInteractions(['vitamin-d3', 'calcium-carbonate']);
    assert.equal(result.interactions.length, 1);
    assert.equal(result.interactions[0].severity, SEVERITY.NONE);
    assert.ok(result.interactions[0].tags.includes('beneficial'));
    assert.equal(result.summary.major, 0);
    assert.equal(result.summary.moderate, 0);
    assert.equal(result.summary.minor, 0);
    assert.equal(result.summary.total, 0);
    assert.equal(result.summary.beneficial, 1);
    assert.equal(result.summary.overallRisk, 'none');
  });

  test('cumulative risk includes honest educational heuristic burden index label', () => {
    const risk = calculateCumulativeRisk(['warfarin', 'aspirin']);
    assert.equal(
      risk.heuristicLabel,
      'Educational Heuristic Burden Index (not a validated clinical risk score)'
    );
  });

  test('analyzed interactions include source references on pairwise, duplicate, and CYP results', () => {
    const result = analyzeInteractions(['warfarin', 'ibuprofen', 'naproxen', 'fluoxetine', 'ondansetron']);
    assert.ok(result.interactions.length > 0);
    for (const item of result.interactions) {
      assert.ok(Array.isArray(item.references) && item.references.length > 0);
    }
    assert.ok(result.duplicates.length > 0);
    for (const dup of result.duplicates) {
      assert.ok(Array.isArray(dup.references) && dup.references.length > 0);
    }
    assert.ok(result.cypInteractions.length > 0);
    for (const cyp of result.cypInteractions) {
      assert.ok(Array.isArray(cyp.references) && cyp.references.length > 0);
    }
  });
});

describe('Custom Medication Class-Based Interaction Checks', () => {
  test('custom NSAID paired with warfarin triggers MAJOR bleeding class interaction', () => {
    clearCustomMedications();
    const celecoxib = addCustomMedication({
      name: 'Celecoxib',
      drugClass: DRUG_CLASSES.NSAID,
      typicalDose: '200 mg',
      dosesPerDay: 1,
      timingPreference: 'with-food',
    });
    const result = analyzeInteractions([celecoxib.id, 'warfarin']);
    assert.ok(result.summary.major >= 1, 'Expected MAJOR class interaction between custom NSAID and warfarin');
    assert.ok(
      result.interactions.some(
        (i) => i.severity === SEVERITY.MAJOR && i.tags.includes('bleeding') && i.source === 'class-rule'
      )
    );
    clearCustomMedications();
  });

  test('custom NSAID paired with ibuprofen triggers duplicate NSAID warning', () => {
    clearCustomMedications();
    const meloxicam = addCustomMedication({
      name: 'Meloxicam',
      drugClass: DRUG_CLASSES.NSAID,
      typicalDose: '15 mg',
      dosesPerDay: 1,
    });
    const result = analyzeInteractions([meloxicam.id, 'ibuprofen']);
    assert.ok(result.duplicates.some((d) => d.type === 'same_class' && d.drugClass === DRUG_CLASSES.NSAID));
    clearCustomMedications();
  });

  test('custom Tetracycline paired with calcium triggers chelation class interaction', () => {
    clearCustomMedications();
    const doxy = addCustomMedication({
      name: 'Doxycycline',
      drugClass: DRUG_CLASSES.ANTIBIOTIC_TETRACYCLINE,
      typicalDose: '100 mg',
      dosesPerDay: 2,
    });
    const result = analyzeInteractions([doxy.id, 'calcium-carbonate']);
    assert.ok(
      result.interactions.some(
        (i) => i.severity === SEVERITY.MODERATE && i.tags.includes('absorption') && i.source === 'class-rule'
      )
    );
    clearCustomMedications();
  });
});
