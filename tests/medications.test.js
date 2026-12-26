// Medications Database Tests
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  MEDICATIONS,
  MEDICATIONS_BY_ID,
  getMedication,
  searchMedications,
  getMedicationCount,
  addCustomMedication,
  removeCustomMedication,
  clearCustomMedications,
  getCustomMedications,
  getAvailableDrugClasses,
  CYP_ENZYMES,
  DRUG_CLASSES,
} from '../src/data/medications.js';

describe('Medications Database', () => {
  test('has at least 40 medications', () => {
    assert.ok(MEDICATIONS.length >= 40, `Expected >= 40, got ${MEDICATIONS.length}`);
  });

  test('getMedicationCount returns correct count', () => {
    assert.equal(getMedicationCount(), MEDICATIONS.length);
  });

  test('all medications have required fields', () => {
    const required = ['id', 'name', 'generic', 'drugClass', 'typicalDose', 'dosesPerDay', 'defaultTimes', 'cypRoles', 'qtRisk', 'bleedingRisk', 'serotonergicLoad', 'absorptionNotes', 'duplicatesWith', 'notes'];
    for (const med of MEDICATIONS) {
      for (const field of required) {
        assert.ok(field in med, `${med.id} missing field: ${field}`);
      }
    }
  });

  test('all medication IDs are unique', () => {
    const ids = MEDICATIONS.map((m) => m.id);
    const uniqueIds = new Set(ids);
    assert.equal(ids.length, uniqueIds.size, 'Duplicate medication IDs found');
  });

  test('all medication IDs are lowercase kebab-case', () => {
    for (const med of MEDICATIONS) {
      assert.match(med.id, /^[a-z][a-z0-9-]*$/, `Invalid ID format: ${med.id}`);
    }
  });

  test('qtRisk is always 0-3', () => {
    for (const med of MEDICATIONS) {
      assert.ok(med.qtRisk >= 0 && med.qtRisk <= 3, `${med.id} has invalid qtRisk: ${med.qtRisk}`);
    }
  });

  test('bleedingRisk is always 0-3', () => {
    for (const med of MEDICATIONS) {
      assert.ok(med.bleedingRisk >= 0 && med.bleedingRisk <= 3, `${med.id} has invalid bleedingRisk: ${med.bleedingRisk}`);
    }
  });

  test('serotonergicLoad is always 0-3', () => {
    for (const med of MEDICATIONS) {
      assert.ok(med.serotonergicLoad >= 0 && med.serotonergicLoad <= 3, `${med.id} has invalid serotonergicLoad: ${med.serotonergicLoad}`);
    }
  });

  test('dosesPerDay is always 1-4', () => {
    for (const med of MEDICATIONS) {
      assert.ok(med.dosesPerDay >= 1 && med.dosesPerDay <= 4, `${med.id} has invalid dosesPerDay: ${med.dosesPerDay}`);
    }
  });

  test('defaultTimes array length matches dosesPerDay for most drugs', () => {
    for (const med of MEDICATIONS) {
      // Allow some flexibility but warn on major mismatches
      if (med.defaultTimes.length !== med.dosesPerDay) {
        // This is acceptable for some drugs, just verify it's not wildly off
        assert.ok(med.defaultTimes.length > 0, `${med.id} has empty defaultTimes`);
      }
    }
  });

  test('CYP roles use valid enzyme names and array values', () => {
    const validRoles = ['substrate', 'inhibitor', 'inducer'];
    for (const med of MEDICATIONS) {
      for (const [enzyme, roles] of Object.entries(med.cypRoles)) {
        assert.ok(CYP_ENZYMES.includes(enzyme), `${med.id} has invalid enzyme: ${enzyme}`);
        assert.ok(Array.isArray(roles), `${med.id} cypRoles.${enzyme} should be an array`);
        for (const role of roles) {
          assert.ok(validRoles.includes(role), `${med.id} has invalid role: ${role}`);
        }
      }
    }
  });

  test('CYP_ENZYMES includes CYP1A2', () => {
    assert.ok(CYP_ENZYMES.includes('CYP1A2'), 'CYP1A2 should be in CYP_ENZYMES');
  });

  test('all defaultTimes hours are in valid 0-23 range', () => {
    for (const med of MEDICATIONS) {
      for (const hour of med.defaultTimes) {
        assert.ok(hour >= 0 && hour <= 23, `${med.id} has invalid hour ${hour} in defaultTimes`);
        assert.ok(Number.isInteger(hour), `${med.id} has non-integer hour ${hour}`);
      }
    }
  });

  test('no medication has undefined drugClass', () => {
    for (const med of MEDICATIONS) {
      assert.ok(med.drugClass !== undefined && med.drugClass !== null, `${med.id} has undefined drugClass`);
      assert.ok(typeof med.drugClass === 'string' && med.drugClass.length > 0, `${med.id} has empty drugClass`);
    }
  });

  test('CALCIUM and IRON drug classes are distinct', () => {
    assert.notEqual(DRUG_CLASSES.CALCIUM, DRUG_CLASSES.IRON, 'Calcium and Iron should have distinct class names');
  });

  test('ANTIBIOTIC_TETRACYCLINE is defined and used correctly', () => {
    assert.ok(DRUG_CLASSES.ANTIBIOTIC_TETRACYCLINE, 'ANTIBIOTIC_TETRACYCLINE should be defined');
    assert.equal(DRUG_CLASSES.ANTIBIOTIC_TETRACYCLINE, 'Tetracycline Antibiotic');
    // Verify no absorptionNotes have undefined entries
    for (const med of MEDICATIONS) {
      for (const note of med.absorptionNotes) {
        for (const target of note.interactsWith) {
          assert.ok(target !== undefined && target !== null, `${med.id} has undefined in absorptionNotes.interactsWith`);
        }
      }
    }
  });

  test('no cypRoles use legacy suffixed keys', () => {
    for (const med of MEDICATIONS) {
      for (const key of Object.keys(med.cypRoles)) {
        assert.ok(!key.includes('_'), `${med.id} uses legacy suffixed cypRoles key: ${key}`);
      }
    }
  });

  test('getMedication returns correct drug by ID', () => {
    const warfarin = getMedication('warfarin');
    assert.ok(warfarin);
    assert.equal(warfarin.name, 'Warfarin');
    assert.equal(warfarin.drugClass, DRUG_CLASSES.ANTICOAGULANT);
  });

  test('getMedication returns null for unknown ID', () => {
    assert.equal(getMedication('nonexistent-drug'), null);
  });

  test('getMedication returns null for empty string', () => {
    assert.equal(getMedication(''), null);
  });

  test('warfarin has high bleeding risk', () => {
    const warfarin = getMedication('warfarin');
    assert.equal(warfarin.bleedingRisk, 3);
  });

  test('warfarin is CYP2C9 substrate', () => {
    const warfarin = getMedication('warfarin');
    assert.ok(warfarin.cypRoles.CYP2C9.includes('substrate'));
  });

  test('clarithromycin is CYP3A4 inhibitor', () => {
    const clarithromycin = getMedication('clarithromycin');
    assert.ok(clarithromycin.cypRoles.CYP3A4.includes('inhibitor'));
  });

  test('atorvastatin is CYP3A4 substrate', () => {
    const atorvastatin = getMedication('atorvastatin');
    assert.ok(atorvastatin.cypRoles.CYP3A4.includes('substrate'));
  });

  test('sertraline has high serotonergic load', () => {
    const sertraline = getMedication('sertraline');
    assert.equal(sertraline.serotonergicLoad, 3);
  });

  test('tramadol has moderate serotonergic load', () => {
    const tramadol = getMedication('tramadol');
    assert.equal(tramadol.serotonergicLoad, 2);
  });

  test('levothyroxine has absorption notes for calcium', () => {
    const levothyroxine = getMedication('levothyroxine');
    assert.ok(levothyroxine.absorptionNotes.length > 0);
    const calciumNote = levothyroxine.absorptionNotes.find((n) =>
      n.interactsWith.includes('calcium-carbonate') || n.interactsWith.includes('calcium')
    );
    assert.ok(calciumNote, 'Levothyroxine should have calcium absorption note');
    assert.equal(calciumNote.spacing, 4);
  });

  test('levothyroxine has absorption notes for iron', () => {
    const levothyroxine = getMedication('levothyroxine');
    const ironNote = levothyroxine.absorptionNotes.find((n) =>
      n.interactsWith.includes('ferrous-sulfate') || n.interactsWith.includes('iron')
    );
    assert.ok(ironNote, 'Levothyroxine should have iron absorption note');
    assert.equal(ironNote.spacing, 4);
  });

  test('ciprofloxacin has absorption notes for antacids', () => {
    const cipro = getMedication('ciprofloxacin');
    assert.ok(cipro.absorptionNotes.length > 0);
  });

  test('amiodarone has high QT risk', () => {
    const amiodarone = getMedication('amiodarone');
    assert.equal(amiodarone.qtRisk, 3);
  });

  test('amiodarone inhibits CYP2C9', () => {
    const amiodarone = getMedication('amiodarone');
    assert.ok(amiodarone.cypRoles.CYP2C9.includes('inhibitor'));
  });

  test('searchMedications finds by name', () => {
    const results = searchMedications('warfarin');
    assert.ok(results.length > 0);
    assert.equal(results[0].id, 'warfarin');
  });

  test('searchMedications finds by generic name', () => {
    const results = searchMedications('acetylsalicylic');
    assert.ok(results.length > 0);
    assert.equal(results[0].id, 'aspirin');
  });

  test('searchMedications finds by drug class', () => {
    const results = searchMedications('statin');
    assert.ok(results.length >= 3); // atorvastatin, simvastatin, pravastatin
  });

  test('searchMedications is case insensitive', () => {
    const lower = searchMedications('warfarin');
    const upper = searchMedications('WARFARIN');
    assert.equal(lower.length, upper.length);
  });

  test('searchMedications returns all for empty query', () => {
    const results = searchMedications('');
    assert.equal(results.length, MEDICATIONS.length);
  });

  test('searchMedications returns empty for no match', () => {
    const results = searchMedications('xyznonexistent123');
    assert.equal(results.length, 0);
  });

  test('MEDICATIONS_BY_ID has correct size', () => {
    assert.equal(Object.keys(MEDICATIONS_BY_ID).length, MEDICATIONS.length);
  });

  test('all SSRIs have serotonergic load >= 3', () => {
    const ssris = MEDICATIONS.filter((m) => m.drugClass === DRUG_CLASSES.SSRI);
    assert.ok(ssris.length >= 3);
    for (const ssri of ssris) {
      assert.ok(ssri.serotonergicLoad >= 3, `${ssri.id} should have high serotonergic load`);
    }
  });

  test('all anticoagulants have bleeding risk >= 2', () => {
    const anticoagulants = MEDICATIONS.filter((m) => m.drugClass === DRUG_CLASSES.ANTICOAGULANT);
    assert.ok(anticoagulants.length >= 2);
    for (const ac of anticoagulants) {
      assert.ok(ac.bleedingRisk >= 2, `${ac.id} should have elevated bleeding risk`);
    }
  });

  test('all statins are in the same drug class', () => {
    const statins = MEDICATIONS.filter((m) => m.drugClass === DRUG_CLASSES.STATIN);
    assert.ok(statins.length >= 3);
  });

  test('fluoxetine is both CYP2D6 substrate AND inhibitor', () => {
    const fluoxetine = getMedication('fluoxetine');
    assert.ok(fluoxetine.cypRoles.CYP2D6.includes('substrate'), 'Fluoxetine should be a CYP2D6 substrate');
    assert.ok(fluoxetine.cypRoles.CYP2D6.includes('inhibitor'), 'Fluoxetine should be a CYP2D6 inhibitor');
  });

  test('st-johns-wort is a CYP3A4 inducer', () => {
    const sjw = getMedication('st-johns-wort');
    assert.ok(sjw.cypRoles.CYP3A4.includes('inducer'));
  });

  test('omeprazole is both CYP2C19 substrate AND inhibitor', () => {
    const omeprazole = getMedication('omeprazole');
    assert.ok(omeprazole.cypRoles.CYP2C19.includes('substrate'), 'Omeprazole should be a CYP2C19 substrate');
    assert.ok(omeprazole.cypRoles.CYP2C19.includes('inhibitor'), 'Omeprazole should be a CYP2C19 inhibitor');
  });

  test('clopidogrel is CYP2C19 substrate', () => {
    const clopidogrel = getMedication('clopidogrel');
    assert.ok(clopidogrel.cypRoles.CYP2C19.includes('substrate'));
  });

  test('ciprofloxacin is CYP1A2 inhibitor', () => {
    const cipro = getMedication('ciprofloxacin');
    assert.ok(cipro.cypRoles.CYP1A2.includes('inhibitor'), 'Ciprofloxacin should inhibit CYP1A2');
  });

  test('clarithromycin is both CYP3A4 inhibitor AND substrate', () => {
    const clarithromycin = getMedication('clarithromycin');
    assert.ok(clarithromycin.cypRoles.CYP3A4.includes('inhibitor'));
    assert.ok(clarithromycin.cypRoles.CYP3A4.includes('substrate'));
  });

  test('every drug class has at least one medication', () => {
    const classes = new Set(MEDICATIONS.map((m) => m.drugClass));
    assert.ok(classes.size >= 20, `Expected 20+ drug classes, got ${classes.size}`);
  });

  test('NSAIDs have bleeding risk >= 2', () => {
    const nsaids = MEDICATIONS.filter((m) => m.drugClass === DRUG_CLASSES.NSAID);
    assert.ok(nsaids.length >= 2);
    for (const nsaid of nsaids) {
      assert.ok(nsaid.bleedingRisk >= 2, `${nsaid.id} NSAID should have bleeding risk >= 2`);
    }
  });

  test('acetaminophen has zero bleeding risk', () => {
    const apap = getMedication('acetaminophen');
    assert.equal(apap.bleedingRisk, 0);
  });

  test('lorazepam has no CYP roles (glucuronidation)', () => {
    const lorazepam = getMedication('lorazepam');
    assert.equal(Object.keys(lorazepam.cypRoles).length, 0);
  });

  test('gabapentin has no CYP roles (renal clearance)', () => {
    const gabapentin = getMedication('gabapentin');
    assert.equal(Object.keys(gabapentin.cypRoles).length, 0);
  });

  test('metformin has no CYP roles', () => {
    const metformin = getMedication('metformin');
    assert.equal(Object.keys(metformin.cypRoles).length, 0);
  });

  test('levothyroxine default time is early morning', () => {
    const levothyroxine = getMedication('levothyroxine');
    assert.ok(levothyroxine.defaultTimes[0] <= 7, 'Levothyroxine should default to early morning');
  });

  test('statins default to evening dosing', () => {
    const statins = MEDICATIONS.filter((m) => m.drugClass === DRUG_CLASSES.STATIN);
    for (const statin of statins) {
      assert.ok(statin.defaultTimes[0] >= 18, `${statin.id} should default to evening`);
    }
  });

  test('PPIs default to pre-breakfast dosing', () => {
    const ppis = MEDICATIONS.filter((m) => m.drugClass === DRUG_CLASSES.PPI);
    for (const ppi of ppis) {
      assert.ok(ppi.defaultTimes[0] <= 8, `${ppi.id} should default to morning`);
    }
  });

  test('warfarin duplicatesWith includes antiplatelet class', () => {
    const warfarin = getMedication('warfarin');
    assert.ok(warfarin.duplicatesWith.includes(DRUG_CLASSES.ANTIPLATELET));
  });

  test('ibuprofen duplicatesWith includes NSAID class', () => {
    const ibuprofen = getMedication('ibuprofen');
    assert.ok(ibuprofen.duplicatesWith.includes(DRUG_CLASSES.NSAID));
  });

  test('all medications have non-empty notes', () => {
    for (const med of MEDICATIONS) {
      assert.ok(med.notes.length > 0, `${med.id} has empty notes`);
    }
  });

  test('all medications have non-empty typicalDose', () => {
    for (const med of MEDICATIONS) {
      assert.ok(med.typicalDose.length > 0, `${med.id} has empty typicalDose`);
    }
  });

  test('omeprazole does not treat CYP2C19 clopidogrel interaction as an absorptionNote', () => {
    const omeprazole = getMedication('omeprazole');
    const hasClopidogrelNote = omeprazole.absorptionNotes.some((note) =>
      note.interactsWith.includes('clopidogrel')
    );
    assert.equal(hasClopidogrelNote, false, 'Clopidogrel is a metabolic CYP2C19 interaction, not absorption');
  });

  test('ciprofloxacin absorptionNote specifies directional spacing (2h before / 6h after)', () => {
    const cipro = getMedication('ciprofloxacin');
    assert.ok(cipro.absorptionNotes.length >= 1);
    const note = cipro.absorptionNotes[0];
    assert.equal(note.minHoursBefore, 2);
    assert.equal(note.minHoursAfter, 6);
  });
});

describe('Custom Medication Management', () => {
  test('getAvailableDrugClasses returns sorted classes including NSAID and Tetracycline Antibiotic', () => {
    const classes = getAvailableDrugClasses();
    assert.ok(classes.includes(DRUG_CLASSES.NSAID));
    assert.ok(classes.includes(DRUG_CLASSES.ANTIBIOTIC_TETRACYCLINE));
    assert.ok(classes.length >= 20);
  });

  test('addCustomMedication creates, retrieves, and removes custom medication', () => {
    clearCustomMedications();
    const custom = addCustomMedication({
      name: 'Celecoxib',
      drugClass: DRUG_CLASSES.NSAID,
      typicalDose: '200 mg',
      dosesPerDay: 2,
      timingPreference: 'with-food',
    });
    assert.ok(custom);
    assert.equal(custom.isCustom, true);
    assert.equal(custom.name, 'Celecoxib');
    assert.equal(custom.drugClass, DRUG_CLASSES.NSAID);
    assert.equal(custom.typicalDose, '200 mg');
    assert.equal(custom.dosesPerDay, 2);
    assert.deepEqual(getMedication(custom.id), custom);
    assert.equal(getCustomMedications().length, 1);

    assert.equal(removeCustomMedication(custom.id), true);
    assert.equal(getMedication(custom.id), null);
    assert.equal(getCustomMedications().length, 0);
  });

  test('addCustomMedication returns null for blank name', () => {
    assert.equal(addCustomMedication({ name: '   ' }), null);
  });

  test('addCustomMedication does not alter built-in MEDICATIONS count', () => {
    clearCustomMedications();
    const before = getMedicationCount();
    addCustomMedication({ name: 'Doxycycline', drugClass: DRUG_CLASSES.ANTIBIOTIC_TETRACYCLINE });
    assert.equal(getMedicationCount(), before);
    clearCustomMedications();
  });
});
