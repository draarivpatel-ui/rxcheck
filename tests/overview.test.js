// Caregiver Overview Helper Tests
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { topAlert, caregiverSentence } from '../src/ui/overview.js';
import { analyzeInteractions } from '../src/engine/interactions.js';
import { generateSchedule, scheduleToCSV } from '../src/engine/scheduler.js';
import { getPreset, DEFAULT_PRESET_ID } from '../src/data/presets.js';

function analyzeAndSchedule(medIds) {
  return {
    analysis: analyzeInteractions(medIds),
    schedule: generateSchedule(medIds),
  };
}

describe('Caregiver Overview topAlert', () => {
  test('default preset is exactly senior-polypharmacy with six named real medications', () => {
    assert.equal(DEFAULT_PRESET_ID, 'senior-polypharmacy');
    const preset = getPreset(DEFAULT_PRESET_ID);
    assert.ok(preset, 'default preset exists');
    assert.deepEqual(preset.medications, [
      'warfarin',
      'metoprolol',
      'lisinopril',
      'atorvastatin',
      'furosemide',
      'acetaminophen',
    ]);
  });

  test('default preset surfaces the actual Warfarin + Acetaminophen Moderate pair with exact sentence', () => {
    const preset = getPreset(DEFAULT_PRESET_ID);
    const { analysis, schedule } = analyzeAndSchedule(preset.medications);
    const alert = topAlert(analysis, schedule);
    assert.ok(alert, 'an alert is present');
    assert.equal(alert.pair.severity, 'Moderate');
    const ids = [alert.pair.drugA, alert.pair.drugB].sort();
    assert.deepEqual(ids, ['acetaminophen', 'warfarin']);
    assert.equal(
      alert.sentence,
      'Regular high doses of acetaminophen with warfarin can increase the risk of bleeding.'
    );
  });

  test('major severity outranks moderate and minor findings', () => {
    const meds = ['apixaban', 'oxycodone', 'lorazepam', 'acetaminophen', 'ondansetron'];
    const { analysis, schedule } = analyzeAndSchedule(meds);
    const alert = topAlert(analysis, schedule);
    assert.ok(alert);
    assert.equal(alert.pair.severity, 'Major');
    const ids = [alert.pair.drugA, alert.pair.drugB].sort();
    assert.deepEqual(ids, ['lorazepam', 'oxycodone']);
    assert.match(alert.sentence, /sleepiness and slowed breathing/);
  });

  test('beneficial-only combinations return null', () => {
    const { analysis, schedule } = analyzeAndSchedule(['vitamin-d3', 'calcium-carbonate']);
    assert.equal(topAlert(analysis, schedule), null);
  });

  test('empty or missing analysis returns null', () => {
    assert.equal(topAlert(null, null), null);
    const { analysis, schedule } = analyzeAndSchedule([]);
    assert.equal(topAlert(analysis, schedule), null);
    const single = analyzeAndSchedule(['warfarin']);
    assert.equal(topAlert(single.analysis, single.schedule), null);
  });

  test('absorption pairs are flagged timing=true when present in schedule conflicts', () => {
    const meds = ['levothyroxine', 'calcium-carbonate', 'ferrous-sulfate', 'vitamin-d3', 'omeprazole'];
    const { analysis, schedule } = analyzeAndSchedule(meds);
    assert.ok(schedule.conflicts.length > 0, 'schedule has real spacing conflicts');
    const alert = topAlert(analysis, schedule);
    assert.ok(alert);
    assert.ok(alert.pair.tags.includes('absorption'), 'top alert is an absorption pair');
    assert.equal(alert.timing, true);
  });

  test('non-absorption pairs are never flagged timing=true', () => {
    const preset = getPreset(DEFAULT_PRESET_ID);
    const { analysis, schedule } = analyzeAndSchedule(preset.medications);
    const alert = topAlert(analysis, schedule);
    assert.ok(alert);
    assert.ok(!alert.pair.tags.includes('absorption'));
    assert.equal(alert.timing, false);
  });

  test('caregiverSentence falls back conservatively for unknown alerts', () => {
    const sentence = caregiverSentence({
      drugA: 'x',
      drugB: 'y',
      drugAName: 'DrugEx',
      drugBName: 'DrugWhy',
      severity: 'Moderate',
      tags: [],
    });
    assert.equal(sentence, 'Ask a pharmacist before combining DrugEx and DrugWhy.');
  });
});

describe('Schedule warning counts', () => {
  test('CYP major pair produces success=false and a CSV safety warning', () => {
    const result = generateSchedule(['warfarin', 'clarithromycin']);
    assert.ok(result.warningCounts.major > 0);
    assert.equal(result.success, false);
    assert.ok(result.nonTimingMajorInteractions.length > 0, 'non-timing major interactions present');
    const csv = scheduleToCSV(result);
    assert.match(csv, /SAFETY WARNING - ACTIVE MAJOR INTERACTIONS NOT RESOLVED BY TIMING/);
    assert.match(csv, /Warfarin/);
    assert.match(csv, /Clarithromycin/);
  });

  test('absorption warning remains after spacing', () => {
    const result = generateSchedule(['levothyroxine', 'calcium-carbonate']);
    assert.equal(result.unresolvedConflicts.length, 0);
    assert.equal(result.nonTimingMajorInteractions.length, 0);
    assert.equal(result.timingResolved, true);
    assert.equal(result.warningCounts.moderate, 1);
  });
});

test('completed senior timing still reports the moderate and minor findings', () => {
  const { schedule } = analyzeAndSchedule(getPreset(DEFAULT_PRESET_ID).medications);
  assert.equal(schedule.timingResolved, true);
  assert.deepEqual(schedule.warningCounts, { major: 0, moderate: 1, minor: 1 });
  assert.match(scheduleToCSV(schedule), /1 moderate and 1 minor/);
});

test('persistent acid suppression retains monitoring advice after spacing', () => {
  for (const ppi of ['omeprazole', 'pantoprazole']) {
    const { analysis, schedule } = analyzeAndSchedule(['levothyroxine', ppi]);
    assert.equal(analysis.interactions.length, 1);
    assert.equal(schedule.timingResolved, true);
    assert.equal(topAlert(analysis, schedule).timing, false);
    assert.match(topAlert(analysis, schedule).sentence, /monitoring/);
    assert.match(scheduleToCSV(schedule), /persist despite spacing.*TSH monitoring/);
  }
});

test('prodrug pathways prompt review without generic direction or spacing', () => {
  for (const drug of ['fluoxetine', 'st-johns-wort']) {
    const { analysis, schedule } = analyzeAndSchedule([drug, 'clopidogrel']);
    assert.equal(analysis.cypInteractions.length, 1);
    const [notice] = analysis.cypInteractions;
    assert.match(notice.mechanism, /activation pathway/);
    assert.doesNotMatch(notice.mechanism, /levels|side effects|effectiveness/);
    assert.match(notice.action, /pharmacist/);
    assert.equal(schedule.conflicts.length, 0);
    assert.match(schedule.reviewNotes.join(' '), /activation pathway/);
  }
});
