// Presets & Guided Demo Tests
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  PATIENT_PRESETS,
  GUIDED_DEMO_STEPS,
  getPreset,
  getAllPresets,
  getDemoSteps,
  validatePreset,
} from '../src/data/presets.js';
import { MEDICATIONS_BY_ID } from '../src/data/medications.js';
import { analyzeInteractions } from '../src/engine/interactions.js';
import { generateSchedule } from '../src/engine/scheduler.js';

describe('Patient Presets', () => {
  test('has exactly 4 presets', () => {
    assert.equal(PATIENT_PRESETS.length, 4);
  });

  test('all presets have required fields', () => {
    const required = ['id', 'name', 'description', 'age', 'avatar', 'color', 'conditions', 'medications', 'expectedFindings', 'demoScript'];
    for (const preset of PATIENT_PRESETS) {
      for (const field of required) {
        assert.ok(field in preset, `Preset ${preset.id} missing field: ${field}`);
      }
    }
  });

  test('all preset IDs are unique', () => {
    const ids = PATIENT_PRESETS.map((p) => p.id);
    assert.equal(ids.length, new Set(ids).size);
  });

  test('all preset medications exist in database', () => {
    for (const preset of PATIENT_PRESETS) {
      for (const medId of preset.medications) {
        assert.ok(MEDICATIONS_BY_ID[medId], `Preset ${preset.id} references unknown medication: ${medId}`);
      }
    }
  });

  test('all presets have at least 4 medications', () => {
    for (const preset of PATIENT_PRESETS) {
      assert.ok(preset.medications.length >= 4, `Preset ${preset.id} has only ${preset.medications.length} medications`);
    }
  });

  test('all presets have valid age', () => {
    for (const preset of PATIENT_PRESETS) {
      assert.ok(preset.age >= 18 && preset.age <= 100, `Preset ${preset.id} has invalid age: ${preset.age}`);
    }
  });

  test('all presets have valid hex color', () => {
    for (const preset of PATIENT_PRESETS) {
      assert.match(preset.color, /^#[0-9a-fA-F]{6}$/, `Preset ${preset.id} has invalid color: ${preset.color}`);
    }
  });

  test('all presets have non-empty demo script', () => {
    for (const preset of PATIENT_PRESETS) {
      assert.ok(preset.demoScript.length > 50, `Preset ${preset.id} demo script too short`);
    }
  });

  test('getPreset returns correct preset by ID', () => {
    const preset = getPreset('senior-polypharmacy');
    assert.ok(preset);
    assert.equal(preset.name, 'Senior Polypharmacy');
  });

  test('getPreset returns null for unknown ID', () => {
    assert.equal(getPreset('nonexistent'), null);
  });

  test('getAllPresets returns all presets', () => {
    const all = getAllPresets();
    assert.equal(all.length, 4);
  });

  test('validatePreset passes for all presets', () => {
    for (const preset of PATIENT_PRESETS) {
      const result = validatePreset(preset, MEDICATIONS_BY_ID);
      assert.equal(result.valid, true, `Preset ${preset.id} failed validation: ${result.errors}`);
    }
  });

  test('validatePreset catches unknown medications', () => {
    const fakePreset = {
      medications: ['warfarin', 'fake-drug-123'],
    };
    const result = validatePreset(fakePreset, MEDICATIONS_BY_ID);
    assert.equal(result.valid, false);
    assert.ok(result.errors.length >= 1);
  });
});

describe('Senior Polypharmacy Preset', () => {
  const preset = getPreset('senior-polypharmacy');

  test('includes warfarin', () => {
    assert.ok(preset.medications.includes('warfarin'));
  });

  test('includes cardiovascular medications', () => {
    assert.ok(preset.medications.includes('metoprolol'));
    assert.ok(preset.medications.includes('lisinopril'));
    assert.ok(preset.medications.includes('furosemide'));
  });

  test('includes statin', () => {
    assert.ok(preset.medications.includes('atorvastatin'));
  });

  test('analysis produces valid result', () => {
    const result = analyzeInteractions(preset.medications);
    assert.equal(result.drugCount, preset.medications.length);
    assert.ok(result.cumulativeRisk.bleeding.score >= 3); // warfarin
  });

  test('schedule generates successfully', () => {
    const result = generateSchedule(preset.medications);
    assert.ok(result.schedule.length > 0);
  });
});

describe('Post-Surgery Pain + Anticoagulant Preset', () => {
  const preset = getPreset('post-surgery-anticoagulant');

  test('includes apixaban', () => {
    assert.ok(preset.medications.includes('apixaban'));
  });

  test('includes opioid pain medication', () => {
    assert.ok(preset.medications.includes('oxycodone'));
  });

  test('includes antiemetic', () => {
    assert.ok(preset.medications.includes('ondansetron'));
  });

  test('analysis detects bleeding risk', () => {
    const result = analyzeInteractions(preset.medications);
    assert.ok(result.cumulativeRisk.bleeding.score >= 3);
  });

  test('schedule generates successfully', () => {
    const result = generateSchedule(preset.medications);
    assert.ok(result.schedule.length > 0);
  });
});

describe('Cold/Flu OTC + SSRI Preset', () => {
  const preset = getPreset('cold-flu-ssri');

  test('includes sertraline (SSRI)', () => {
    assert.ok(preset.medications.includes('sertraline'));
  });

  test('includes dextromethorphan (serotonergic OTC)', () => {
    assert.ok(preset.medications.includes('dextromethorphan'));
  });

  test('includes common cold medications', () => {
    assert.ok(preset.medications.includes('pseudoephedrine'));
    assert.ok(preset.medications.includes('acetaminophen'));
    assert.ok(preset.medications.includes('guaifenesin'));
  });

  test('analysis detects MAJOR serotonin syndrome risk', () => {
    const result = analyzeInteractions(preset.medications);
    assert.ok(result.summary.major >= 1, 'Should detect sertraline + dextromethorphan MAJOR interaction');
  });

  test('analysis shows high serotonergic load', () => {
    const result = analyzeInteractions(preset.medications);
    assert.equal(result.cumulativeRisk.serotonergic.level, 'high');
  });

  test('schedule generates successfully', () => {
    const result = generateSchedule(preset.medications);
    assert.ok(result.schedule.length > 0);
  });
});

describe('Thyroid + Supplements Preset', () => {
  const preset = getPreset('thyroid-supplements');

  test('includes levothyroxine', () => {
    assert.ok(preset.medications.includes('levothyroxine'));
  });

  test('includes calcium supplement', () => {
    assert.ok(preset.medications.includes('calcium-carbonate'));
  });

  test('includes iron supplement', () => {
    assert.ok(preset.medications.includes('ferrous-sulfate'));
  });

  test('includes vitamin D', () => {
    assert.ok(preset.medications.includes('vitamin-d3'));
  });

  test('includes PPI', () => {
    assert.ok(preset.medications.includes('omeprazole'));
  });

  test('analysis detects absorption interactions', () => {
    const result = analyzeInteractions(preset.medications);
    const absorption = result.interactions.filter((i) => i.tags.includes('absorption'));
    assert.ok(absorption.length >= 3, `Expected 3+ absorption interactions, got ${absorption.length}`);
  });

  test('schedule resolves all absorption conflicts', () => {
    const result = generateSchedule(preset.medications);
    assert.equal(result.success, true);
    assert.equal(result.unresolvedConflicts.length, 0);
  });

  test('schedule spaces levothyroxine from calcium by 4+ hours', () => {
    const result = generateSchedule(preset.medications);
    const levo = result.schedule.find((e) => e.drugId === 'levothyroxine');
    const calcium = result.schedule.filter((e) => e.drugId === 'calcium-carbonate');
    assert.ok(levo);
    for (const cal of calcium) {
      assert.ok(Math.abs(levo.hour - cal.hour) >= 4, `Levothyroxine at ${levo.hour} and calcium at ${cal.hour} too close`);
    }
  });

  test('schedule spaces levothyroxine from iron by 4+ hours', () => {
    const result = generateSchedule(preset.medications);
    const levo = result.schedule.find((e) => e.drugId === 'levothyroxine');
    const iron = result.schedule.filter((e) => e.drugId === 'ferrous-sulfate');
    assert.ok(levo);
    for (const fe of iron) {
      assert.ok(Math.abs(levo.hour - fe.hour) >= 4, `Levothyroxine at ${levo.hour} and iron at ${fe.hour} too close`);
    }
  });
});

describe('Guided Demo Steps', () => {
  test('has exactly 6 steps', () => {
    assert.equal(GUIDED_DEMO_STEPS.length, 6);
  });

  test('all steps have required fields', () => {
    const required = ['step', 'title', 'description', 'action'];
    for (const step of GUIDED_DEMO_STEPS) {
      for (const field of required) {
        assert.ok(field in step, `Step ${step.step} missing field: ${field}`);
      }
    }
  });

  test('steps are numbered 1-6 sequentially', () => {
    for (let i = 0; i < GUIDED_DEMO_STEPS.length; i++) {
      assert.equal(GUIDED_DEMO_STEPS[i].step, i + 1);
    }
  });

  test('all steps have non-empty titles', () => {
    for (const step of GUIDED_DEMO_STEPS) {
      assert.ok(step.title.length > 0);
    }
  });

  test('all steps have substantial descriptions', () => {
    for (const step of GUIDED_DEMO_STEPS) {
      assert.ok(step.description.length > 50, `Step ${step.step} description too short`);
    }
  });

  test('step 2 references cold/flu preset', () => {
    const step2 = GUIDED_DEMO_STEPS[1];
    assert.equal(step2.action, 'load-preset');
    assert.equal(step2.presetId, 'cold-flu-ssri');
  });

  test('getDemoSteps returns all steps', () => {
    const steps = getDemoSteps();
    assert.equal(steps.length, 6);
  });

  test('valid action types are used', () => {
    const validActions = ['click-next', 'load-preset', 'observe', 'click-tab'];
    for (const step of GUIDED_DEMO_STEPS) {
      assert.ok(validActions.includes(step.action), `Step ${step.step} has invalid action: ${step.action}`);
    }
  });

  test('click-tab steps have valid tab IDs', () => {
    const validTabs = ['interactions', 'network', 'schedule', 'risk'];
    for (const step of GUIDED_DEMO_STEPS) {
      if (step.action === 'click-tab') {
        assert.ok(validTabs.includes(step.tabId), `Step ${step.step} has invalid tabId: ${step.tabId}`);
      }
    }
  });

  test('load-preset steps have valid preset IDs', () => {
    const validPresets = PATIENT_PRESETS.map((p) => p.id);
    for (const step of GUIDED_DEMO_STEPS) {
      if (step.action === 'load-preset') {
        assert.ok(validPresets.includes(step.presetId), `Step ${step.step} has invalid presetId: ${step.presetId}`);
      }
    }
  });
});

describe('Preset Analysis Integration', () => {
  test('all presets produce valid analysis results', () => {
    for (const preset of PATIENT_PRESETS) {
      const result = analyzeInteractions(preset.medications);
      assert.ok(result.drugCount > 0, `Preset ${preset.id} produced empty analysis`);
      assert.ok(typeof result.summary.total === 'number');
      assert.ok(result.cumulativeRisk);
    }
  });

  test('all presets produce valid schedules', () => {
    for (const preset of PATIENT_PRESETS) {
      const result = generateSchedule(preset.medications);
      assert.ok(result.schedule.length > 0, `Preset ${preset.id} produced empty schedule`);
      assert.ok(result.totalDoses > 0);
    }
  });

  test('each preset has distinct medication profile', () => {
    const profiles = PATIENT_PRESETS.map((p) => [...p.medications].sort().join(','));
    const uniqueProfiles = new Set(profiles);
    assert.equal(uniqueProfiles.size, PATIENT_PRESETS.length, 'Presets should have distinct medication lists');
  });
});
