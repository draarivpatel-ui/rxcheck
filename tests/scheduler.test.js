// Scheduler & Export Tests
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSchedule,
  detectAbsorptionConflicts,
  scheduleToCSV,
  scheduleToJSON,
  scheduleToPrintableHTML,
  validateSchedule,
  isDirectionalSpacingValid,
  formatHour,
  formatHour24,
  TIME_SLOTS,
  NON_TIMING_WARNING_TEXT,
} from '../src/engine/scheduler.js';
import {
  addCustomMedication,
  clearCustomMedications,
  DRUG_CLASSES,
} from '../src/data/medications.js';

describe('formatHour', () => {
  test('formats midnight correctly', () => {
    assert.equal(formatHour(0), '12:00 AM');
  });

  test('formats noon correctly', () => {
    assert.equal(formatHour(12), '12:00 PM');
  });

  test('formats morning hours', () => {
    assert.equal(formatHour(6), '6:00 AM');
    assert.equal(formatHour(8), '8:00 AM');
    assert.equal(formatHour(11), '11:00 AM');
  });

  test('formats afternoon/evening hours', () => {
    assert.equal(formatHour(13), '1:00 PM');
    assert.equal(formatHour(18), '6:00 PM');
    assert.equal(formatHour(20), '8:00 PM');
    assert.equal(formatHour(22), '10:00 PM');
  });

  test('handles hours > 24', () => {
    assert.equal(formatHour(26), '2:00 AM');
  });

  test('handles negative hours', () => {
    assert.equal(formatHour(-2), '10:00 PM');
  });
});

describe('formatHour24', () => {
  test('formats with leading zeros', () => {
    assert.equal(formatHour24(6), '06:00');
    assert.equal(formatHour24(8), '08:00');
  });

  test('formats afternoon hours', () => {
    assert.equal(formatHour24(14), '14:00');
    assert.equal(formatHour24(20), '20:00');
  });

  test('formats midnight', () => {
    assert.equal(formatHour24(0), '00:00');
  });
});

describe('detectAbsorptionConflicts', () => {
  test('detects levothyroxine + calcium conflict', () => {
    const conflicts = detectAbsorptionConflicts(['levothyroxine', 'calcium-carbonate']);
    assert.ok(conflicts.length >= 1);
    assert.ok(conflicts.some((c) => c.minSpacing >= 4));
  });

  test('detects levothyroxine + iron conflict', () => {
    const conflicts = detectAbsorptionConflicts(['levothyroxine', 'ferrous-sulfate']);
    assert.ok(conflicts.length >= 1);
    assert.ok(conflicts.some((c) => c.minSpacing >= 4));
  });

  test('detects levothyroxine + omeprazole conflict', () => {
    const conflicts = detectAbsorptionConflicts(['levothyroxine', 'omeprazole']);
    assert.ok(conflicts.length >= 1);
  });

  test('detects ciprofloxacin + calcium conflict', () => {
    const conflicts = detectAbsorptionConflicts(['ciprofloxacin', 'calcium-carbonate']);
    assert.ok(conflicts.length >= 1);
    assert.ok(conflicts.some((c) => c.minSpacing >= 2));
  });

  test('detects ciprofloxacin + iron conflict', () => {
    const conflicts = detectAbsorptionConflicts(['ciprofloxacin', 'ferrous-sulfate']);
    assert.ok(conflicts.length >= 1);
  });

  test('detects ciprofloxacin + antacid conflict', () => {
    const conflicts = detectAbsorptionConflicts(['ciprofloxacin', 'calcium-antacid']);
    assert.ok(conflicts.length >= 1);
  });

  test('no conflicts for safe combinations', () => {
    const conflicts = detectAbsorptionConflicts(['acetaminophen', 'guaifenesin']);
    assert.equal(conflicts.length, 0);
  });

  test('no conflicts for single drug', () => {
    const conflicts = detectAbsorptionConflicts(['warfarin']);
    assert.equal(conflicts.length, 0);
  });

  test('no conflicts for empty array', () => {
    const conflicts = detectAbsorptionConflicts([]);
    assert.equal(conflicts.length, 0);
  });

  test('conflict includes mechanism description', () => {
    const conflicts = detectAbsorptionConflicts(['levothyroxine', 'calcium-carbonate']);
    assert.ok(conflicts.length > 0);
    assert.ok(conflicts[0].mechanism.length > 0);
  });

  test('multi-drug thyroid preset detects all conflicts', () => {
    const conflicts = detectAbsorptionConflicts([
      'levothyroxine',
      'calcium-carbonate',
      'ferrous-sulfate',
      'omeprazole',
    ]);
    assert.ok(conflicts.length >= 3, `Expected 3+ conflicts, got ${conflicts.length}`);
  });
});

describe('generateSchedule', () => {
  test('returns error for empty drug list', () => {
    const result = generateSchedule([]);
    assert.equal(result.success, false);
    assert.ok(result.error);
  });

  test('generates schedule for single drug', () => {
    const result = generateSchedule(['warfarin']);
    assert.equal(result.success, true);
    assert.ok(result.schedule.length >= 1);
    assert.equal(result.drugCount, 1);
  });

  test('generates schedule for two safe drugs', () => {
    const result = generateSchedule(['acetaminophen', 'guaifenesin']);
    assert.equal(result.success, true);
    assert.ok(result.schedule.length >= 2);
  });

  test('levothyroxine is scheduled at 6 AM', () => {
    const result = generateSchedule(['levothyroxine']);
    const levoEntry = result.schedule.find((e) => e.drugId === 'levothyroxine');
    assert.ok(levoEntry);
    assert.equal(levoEntry.hour, 6);
  });

  test('levothyroxine + calcium are spaced at least 4 hours apart', () => {
    const result = generateSchedule(['levothyroxine', 'calcium-carbonate']);
    const levoSlots = result.schedule.filter((e) => e.drugId === 'levothyroxine').map((e) => e.hour);
    const calciumSlots = result.schedule.filter((e) => e.drugId === 'calcium-carbonate').map((e) => e.hour);

    for (const levo of levoSlots) {
      for (const calcium of calciumSlots) {
        const diff = Math.abs(levo - calcium);
        assert.ok(diff >= 4, `Levothyroxine at ${levo} and calcium at ${calcium} are only ${diff}h apart`);
      }
    }
  });

  test('levothyroxine + iron are spaced at least 4 hours apart', () => {
    const result = generateSchedule(['levothyroxine', 'ferrous-sulfate']);
    const levoSlots = result.schedule.filter((e) => e.drugId === 'levothyroxine').map((e) => e.hour);
    const ironSlots = result.schedule.filter((e) => e.drugId === 'ferrous-sulfate').map((e) => e.hour);

    for (const levo of levoSlots) {
      for (const iron of ironSlots) {
        const diff = Math.abs(levo - iron);
        assert.ok(diff >= 4, `Levothyroxine at ${levo} and iron at ${iron} are only ${diff}h apart`);
      }
    }
  });

  test('ciprofloxacin + calcium are spaced at least 2 hours apart', () => {
    const result = generateSchedule(['ciprofloxacin', 'calcium-carbonate']);
    const ciproSlots = result.schedule.filter((e) => e.drugId === 'ciprofloxacin').map((e) => e.hour);
    const calciumSlots = result.schedule.filter((e) => e.drugId === 'calcium-carbonate').map((e) => e.hour);

    for (const cipro of ciproSlots) {
      for (const calcium of calciumSlots) {
        const diff = Math.abs(cipro - calcium);
        assert.ok(diff >= 2, `Ciprofloxacin at ${cipro} and calcium at ${calcium} are only ${diff}h apart`);
      }
    }
  });

  test('statin is scheduled in the evening', () => {
    const result = generateSchedule(['atorvastatin']);
    const statinEntry = result.schedule.find((e) => e.drugId === 'atorvastatin');
    assert.ok(statinEntry);
    assert.ok(statinEntry.hour >= 18, `Statin scheduled at ${statinEntry.hour}, expected evening`);
  });

  test('PPI is scheduled in the morning', () => {
    const result = generateSchedule(['omeprazole']);
    const ppiEntry = result.schedule.find((e) => e.drugId === 'omeprazole');
    assert.ok(ppiEntry);
    assert.ok(ppiEntry.hour <= 9, `PPI scheduled at ${ppiEntry.hour}, expected morning`);
  });

  test('twice-daily drug has 2 doses', () => {
    const result = generateSchedule(['metformin']);
    const metforminEntries = result.schedule.filter((e) => e.drugId === 'metformin');
    assert.equal(metforminEntries.length, 2);
  });

  test('three-times-daily drug has 3 doses', () => {
    const result = generateSchedule(['ibuprofen']);
    const entries = result.schedule.filter((e) => e.drugId === 'ibuprofen');
    assert.equal(entries.length, 3);
  });

  test('four-times-daily drug has 4 doses', () => {
    const result = generateSchedule(['acetaminophen']);
    const entries = result.schedule.filter((e) => e.drugId === 'acetaminophen');
    assert.equal(entries.length, 4);
  });

  test('schedule entries have required fields', () => {
    const result = generateSchedule(['warfarin', 'metformin']);
    for (const entry of result.schedule) {
      assert.ok(typeof entry.hour === 'number');
      assert.ok(entry.timeLabel);
      assert.ok(entry.timeLabel24);
      assert.ok(entry.drugId);
      assert.ok(entry.drugName);
      assert.ok(entry.dose);
      assert.ok(entry.drugClass);
      assert.ok(Array.isArray(entry.instructions));
    }
  });

  test('schedule is sorted by hour', () => {
    const result = generateSchedule(['warfarin', 'metformin', 'atorvastatin', 'levothyroxine']);
    for (let i = 1; i < result.schedule.length; i++) {
      assert.ok(result.schedule[i].hour >= result.schedule[i - 1].hour, 'Schedule not sorted');
    }
  });

  test('all hours are within 0-23 range', () => {
    const result = generateSchedule(['warfarin', 'metformin', 'atorvastatin', 'ibuprofen', 'acetaminophen']);
    for (const entry of result.schedule) {
      assert.ok(entry.hour >= 0 && entry.hour <= 23, `Hour ${entry.hour} out of range`);
    }
  });

  test('thyroid preset schedule resolves all conflicts', () => {
    const result = generateSchedule([
      'levothyroxine',
      'calcium-carbonate',
      'ferrous-sulfate',
      'vitamin-d3',
      'omeprazole',
    ]);
    assert.equal(result.success, true, `Unresolved: ${JSON.stringify(result.unresolvedConflicts)}`);
    assert.equal(result.unresolvedConflicts.length, 0);
  });

  test('totalDoses matches schedule length', () => {
    const result = generateSchedule(['warfarin', 'metformin', 'atorvastatin']);
    assert.equal(result.totalDoses, result.schedule.length);
  });

  test('drugCount matches unique drug count', () => {
    const result = generateSchedule(['warfarin', 'metformin', 'atorvastatin']);
    assert.equal(result.drugCount, 3);
  });

  test('duplicate drug IDs are handled', () => {
    const result = generateSchedule(['warfarin', 'warfarin', 'aspirin']);
    assert.equal(result.drugCount, 2);
  });

  test('levothyroxine instructions mention empty stomach', () => {
    const result = generateSchedule(['levothyroxine']);
    const entry = result.schedule.find((e) => e.drugId === 'levothyroxine');
    assert.ok(entry.instructions.some((i) => i.toLowerCase().includes('empty stomach')));
  });

  test('NSAID instructions mention taking with food', () => {
    const result = generateSchedule(['ibuprofen']);
    const entry = result.schedule.find((e) => e.drugId === 'ibuprofen');
    assert.ok(entry.instructions.some((i) => i.toLowerCase().includes('food')));
  });

  test('schedule includes conflict detection results', () => {
    const result = generateSchedule(['levothyroxine', 'calcium-carbonate']);
    assert.ok(Array.isArray(result.conflicts));
    assert.ok(result.conflicts.length >= 1);
  });

  test('schedule includes unresolvedConflicts array', () => {
    const result = generateSchedule(['warfarin', 'aspirin']);
    assert.ok(Array.isArray(result.unresolvedConflicts));
  });
});

describe('validateSchedule', () => {
  test('valid schedule passes validation', () => {
    const result = generateSchedule(['levothyroxine', 'calcium-carbonate']);
    const validation = validateSchedule(result);
    assert.equal(validation.valid, true);
    assert.equal(validation.errors.length, 0);
  });

  test('validation detects spacing violations', () => {
    // Manually create a bad schedule
    const badResult = {
      schedule: [
        { hour: 8, drugId: 'levothyroxine', drugName: 'Levothyroxine', timeLabel: '8:00 AM' },
        { hour: 9, drugId: 'calcium-carbonate', drugName: 'Calcium', timeLabel: '9:00 AM' },
      ],
      conflicts: [
        {
          drugA: 'levothyroxine',
          drugB: 'calcium-carbonate',
          drugAName: 'Levothyroxine',
          drugBName: 'Calcium',
          minSpacing: 4,
          mechanism: 'Test',
        },
      ],
    };
    const validation = validateSchedule(badResult);
    assert.equal(validation.valid, false);
    assert.ok(validation.errors.length >= 1);
  });
});

describe('scheduleToCSV', () => {
  test('generates valid CSV with headers', () => {
    const result = generateSchedule(['warfarin', 'metformin']);
    const csv = scheduleToCSV(result);
    assert.ok(csv.includes('Time'));
    assert.ok(csv.includes('Medication'));
    assert.ok(csv.includes('Dose'));
  });

  test('CSV contains all schedule entries', () => {
    const result = generateSchedule(['warfarin', 'metformin']);
    const csv = scheduleToCSV(result);
    assert.ok(csv.includes('Warfarin'));
    assert.ok(csv.includes('Metformin'));
  });

  test('CSV escapes quotes in values', () => {
    const result = generateSchedule(['warfarin']);
    const csv = scheduleToCSV(result);
    // Check that fields are wrapped in quotes
    assert.ok(csv.includes('"'));
  });

  test('CSV has correct number of rows', () => {
    const result = generateSchedule(['warfarin']);
    const csv = scheduleToCSV(result);
    const lines = csv.split('\n');
    // Disclaimer, header and doses
    assert.equal(lines.length, 2 + result.schedule.length);
    assert.match(lines[0], /Not medical advice/);
  });

  test('CSV handles empty schedule', () => {
    const csv = scheduleToCSV({ success: false, schedule: [] });
    assert.ok(csv.includes('Error') || csv.includes('Time'));
  });
});

describe('scheduleToJSON', () => {
  test('generates valid JSON', () => {
    const result = generateSchedule(['warfarin', 'metformin']);
    const json = scheduleToJSON(result);
    const parsed = JSON.parse(json);
    assert.ok(parsed);
  });

  test('JSON contains required fields', () => {
    const result = generateSchedule(['warfarin']);
    const parsed = JSON.parse(scheduleToJSON(result));
    assert.ok('generatedAt' in parsed);
    assert.ok('success' in parsed);
    assert.ok('schedule' in parsed);
    assert.ok('disclaimer' in parsed);
  });

  test('JSON schedule array matches result', () => {
    const result = generateSchedule(['warfarin', 'metformin']);
    const parsed = JSON.parse(scheduleToJSON(result));
    assert.equal(parsed.schedule.length, result.schedule.length);
  });

  test('JSON includes disclaimer', () => {
    const result = generateSchedule(['warfarin']);
    const parsed = JSON.parse(scheduleToJSON(result));
    assert.ok(parsed.disclaimer.toLowerCase().includes('not medical advice'));
  });

  test('JSON is properly formatted with indentation', () => {
    const result = generateSchedule(['warfarin']);
    const json = scheduleToJSON(result);
    assert.ok(json.includes('\n  '), 'JSON should be indented');
  });
});

describe('scheduleToPrintableHTML', () => {
  test('generates valid HTML', () => {
    const result = generateSchedule(['warfarin', 'metformin']);
    const html = scheduleToPrintableHTML(result);
    assert.ok(html.includes('<!DOCTYPE html>'));
    assert.ok(html.includes('</html>'));
  });

  test('HTML contains medication names', () => {
    const result = generateSchedule(['warfarin', 'metformin']);
    const html = scheduleToPrintableHTML(result);
    assert.ok(html.includes('Warfarin'));
    assert.ok(html.includes('Metformin'));
  });

  test('HTML contains safety disclaimer', () => {
    const result = generateSchedule(['warfarin']);
    const html = scheduleToPrintableHTML(result);
    assert.ok(html.toLowerCase().includes('not medical advice') || html.toLowerCase().includes('educational'));
  });

  test('HTML includes patient name when provided', () => {
    const result = generateSchedule(['warfarin']);
    const html = scheduleToPrintableHTML(result, 'John Doe');
    assert.ok(html.includes('John Doe'));
  });

  test('HTML escapes special characters in patient name', () => {
    const result = generateSchedule(['warfarin']);
    const html = scheduleToPrintableHTML(result, '<script>alert("xss")</script>');
    assert.ok(!html.includes('<script>alert'));
    assert.ok(html.includes('&lt;script&gt;'));
  });

  test('HTML includes print styles', () => {
    const result = generateSchedule(['warfarin']);
    const html = scheduleToPrintableHTML(result);
    assert.ok(html.includes('@media print'));
  });

  test('HTML shows unresolved conflicts warning when present', () => {
    const result = {
      success: false,
      schedule: [{ hour: 8, drugId: 'warfarin', drugName: 'Warfarin', dose: '5mg', drugClass: 'Anticoagulant', timeLabel: '8:00 AM', timeLabel24: '08:00', instructions: [] }],
      conflicts: [],
      unresolvedConflicts: [
        { drugAName: 'Drug A', drugBName: 'Drug B', mechanism: 'Test conflict' },
      ],
      drugCount: 1,
      totalDoses: 1,
    };
    const html = scheduleToPrintableHTML(result);
    assert.ok(html.includes('Unresolved') || html.includes('conflict'));
  });

  test('HTML contains RxCheck branding', () => {
    const result = generateSchedule(['warfarin']);
    const html = scheduleToPrintableHTML(result);
    assert.ok(html.includes('RxCheck'));
  });
});

describe('TIME_SLOTS constants', () => {
  test('TIME_SLOTS has expected values', () => {
    assert.equal(TIME_SLOTS.EARLY_MORNING, 6);
    assert.equal(TIME_SLOTS.MORNING, 8);
    assert.equal(TIME_SLOTS.MIDDAY, 12);
    assert.equal(TIME_SLOTS.EVENING, 18);
    assert.equal(TIME_SLOTS.NIGHT, 20);
    assert.equal(TIME_SLOTS.BEDTIME, 22);
  });
});

describe('Complex Schedule Scenarios', () => {
  test('senior polypharmacy schedule generates successfully', () => {
    const result = generateSchedule([
      'warfarin',
      'metoprolol',
      'lisinopril',
      'atorvastatin',
      'furosemide',
      'acetaminophen',
    ]);
    assert.equal(result.success, true);
    assert.equal(result.drugCount, 6);
    assert.ok(result.totalDoses >= 8); // Multiple daily doses
  });

  test('cold/flu OTC schedule generates successfully', () => {
    const result = generateSchedule([
      'sertraline',
      'dextromethorphan',
      'pseudoephedrine',
      'acetaminophen',
      'guaifenesin',
      'diphenhydramine',
    ]);
    assert.equal(result.drugCount, 6);
    assert.ok(result.totalDoses >= 10);
  });

  test('post-surgery schedule generates successfully', () => {
    const result = generateSchedule([
      'apixaban',
      'oxycodone',
      'acetaminophen',
      'ondansetron',
    ]);
    assert.equal(result.drugCount, 4);
    assert.ok(result.totalDoses >= 8);
  });

  test('maximum medications schedule does not crash', () => {
    const result = generateSchedule([
      'warfarin', 'aspirin', 'metoprolol', 'lisinopril', 'atorvastatin',
      'furosemide', 'metformin', 'sertraline', 'omeprazole', 'levothyroxine',
      'calcium-carbonate', 'ferrous-sulfate', 'vitamin-d3', 'acetaminophen', 'ibuprofen',
    ]);
    assert.ok(result.schedule.length > 0);
    assert.equal(result.drugCount, 15);
  });
});

describe('Non-Timing Major Interactions Not Resolved by Timing', () => {
  test('omeprazole + clopidogrel produces zero absorption conflicts', () => {
    const conflicts = detectAbsorptionConflicts(['omeprazole', 'clopidogrel']);
    assert.equal(conflicts.length, 0, 'CYP2C19 interaction must not be treated as an absorption spacing conflict');
  });

  test('omeprazole + clopidogrel schedule surfaces active non-timing MAJOR warning', () => {
    const result = generateSchedule(['omeprazole', 'clopidogrel']);
    assert.equal(result.conflicts.length, 0);
    assert.ok(result.nonTimingMajorInteractions.length >= 1);
    assert.equal(result.nonTimingWarning, NON_TIMING_WARNING_TEXT);
    assert.ok(result.nonTimingWarning.includes('Timing separation cannot resolve this interaction'));

    const json = JSON.parse(scheduleToJSON(result));
    assert.ok(json.nonTimingMajorInteractions.length >= 1);
    assert.equal(json.nonTimingWarning, NON_TIMING_WARNING_TEXT);

    const html = scheduleToPrintableHTML(result);
    assert.ok(html.includes('Timing separation cannot resolve this interaction'));
  });

  test('omeprazole + clopidogrel: timing completes with major warning', () => {
    const result = generateSchedule(['omeprazole', 'clopidogrel']);
    assert.equal(result.timingResolved, true, 'No timing conflicts should remain');
    assert.ok(result.warningCounts.major > 0);
    assert.equal(result.success, false, 'success must not be unqualified true when major non-timing warnings exist');
    assert.ok(result.nonTimingMajorInteractions.length >= 1);
  });

  test('warfarin + aspirin: warning text does not say metabolic (bleeding mechanism)', () => {
    const result = generateSchedule(['warfarin', 'aspirin']);
    assert.ok(result.nonTimingMajorInteractions.length >= 1);
    assert.ok(result.nonTimingWarning);
    assert.ok(!result.nonTimingWarning.toLowerCase().includes('metabolic'), 'Warfarin+aspirin is a bleeding interaction, must not be labeled metabolic');
    assert.ok(result.warningCounts.major > 0);
    assert.equal(result.success, false);
  });

  test('oxycodone + lorazepam: warning text does not say metabolic (CNS/respiratory mechanism)', () => {
    const result = generateSchedule(['oxycodone', 'lorazepam']);
    assert.ok(result.nonTimingMajorInteractions.length >= 1);
    assert.ok(result.nonTimingWarning);
    assert.ok(!result.nonTimingWarning.toLowerCase().includes('metabolic'), 'Oxycodone+lorazepam is a CNS/respiratory interaction, must not be labeled metabolic');
    assert.ok(result.warningCounts.major > 0);
    assert.equal(result.success, false);
  });

  test('sertraline + tramadol: warning text does not say metabolic (serotonergic mechanism)', () => {
    const result = generateSchedule(['sertraline', 'tramadol']);
    assert.ok(result.nonTimingMajorInteractions.length >= 1);
    assert.ok(result.nonTimingWarning);
    assert.ok(!result.nonTimingWarning.toLowerCase().includes('metabolic'), 'Sertraline+tramadol is a serotonergic interaction, must not be labeled metabolic');
    assert.ok(result.warningCounts.major > 0);
  });

  test('completed example reports warning counts without clinical clearance', () => {
    const result = generateSchedule(['acetaminophen', 'guaifenesin']);
    assert.equal(result.timingResolved, true);
    assert.ok(!('clinicallyClear' in result));
    assert.equal(result.warningCounts.major, 0);
    assert.equal(result.success, true);
    assert.equal(result.nonTimingMajorInteractions.length, 0);
  });

  test('CSV export includes active major warning text and disclaimer', () => {
    const result = generateSchedule(['omeprazole', 'clopidogrel']);
    const csv = scheduleToCSV(result);
    assert.ok(csv.includes('SAFETY WARNING'), 'CSV must contain a prominent safety warning header');
    assert.ok(csv.includes('Timing separation cannot resolve this interaction'), 'CSV must contain the non-timing warning text');
    assert.ok(csv.includes('Omeprazole') || csv.includes('omeprazole'), 'CSV must name the interacting drug');
    assert.ok(csv.includes('Clopidogrel') || csv.includes('clopidogrel'), 'CSV must name the interacting drug');
    assert.ok(csv.toLowerCase().includes('not medical advice'), 'CSV must contain the educational disclaimer');
  });

  test('CSV export for safe combination has no warning header', () => {
    const result = generateSchedule(['acetaminophen', 'guaifenesin']);
    const csv = scheduleToCSV(result);
    assert.ok(!csv.includes('SAFETY WARNING'), 'CSV must not contain warning header when no major non-timing interactions exist');
  });

  test('JSON export includes timing and warning counts', () => {
    const result = generateSchedule(['omeprazole', 'clopidogrel']);
    const parsed = JSON.parse(scheduleToJSON(result));
    assert.equal(parsed.timingResolved, true);
    assert.ok(!('clinicallyClear' in parsed));
    assert.equal(parsed.warningCounts.major, 1);
    assert.equal(parsed.success, false);
  });
});

describe('Instruction-Time Consistency After Conflict Resolution', () => {
  test('omeprazole shifted away from morning due to levothyroxine never says before breakfast', () => {
    const result = generateSchedule(['levothyroxine', 'omeprazole']);
    const ppiEntry = result.schedule.find((e) => e.drugId === 'omeprazole');
    assert.ok(ppiEntry);
    assert.ok(ppiEntry.hour >= 10, `Expected omeprazole shifted >= 4h from 6 AM, got ${ppiEntry.hour}`);
    assert.equal(ppiEntry.hour, 17, 'Expected PPI to prefer 30-60 min before dinner (5 PM)');
    assert.ok(
      ppiEntry.instructions.some((i) => i.toLowerCase().includes('before dinner')),
      `Expected before-dinner instruction at 5 PM, got: ${ppiEntry.instructions.join('; ')}`
    );
    assert.ok(
      !ppiEntry.instructions.some((i) => i.toLowerCase().includes('before breakfast')),
      `Must never output before breakfast when shifted to ${ppiEntry.timeLabel}`
    );
  });

  test('calcium shifted by levothyroxine aligns to meal slots (lunch/dinner) with matching instructions', () => {
    const result = generateSchedule(['levothyroxine', 'calcium-carbonate']);
    const calciumEntries = result.schedule.filter((e) => e.drugId === 'calcium-carbonate');
    assert.equal(calciumEntries.length, 2);
    assert.equal(calciumEntries[0].hour, 12);
    assert.equal(calciumEntries[1].hour, 18);
    assert.ok(calciumEntries[0].instructions.some((i) => i.toLowerCase().includes('lunch')));
    assert.ok(calciumEntries[1].instructions.some((i) => i.toLowerCase().includes('dinner')));
  });

  test('calcium forced to a non-meal slot explicitly notes with a snack or meal', () => {
    const result = generateSchedule(['ciprofloxacin', 'calcium-carbonate']);
    const calciumEntries = result.schedule.filter((e) => e.drugId === 'calcium-carbonate');
    const nonMealEntry = calciumEntries.find((e) => e.hour !== 7 && e.hour !== 12 && e.hour !== 18);
    assert.ok(nonMealEntry, 'Expected one calcium dose to land outside standard meals');
    assert.ok(
      nonMealEntry.instructions.some((i) => i.toLowerCase().includes('snack or meal')),
      `Expected snack/meal note at ${nonMealEntry.timeLabel}, got: ${nonMealEntry.instructions.join('; ')}`
    );
  });
});

describe('Directional (Asymmetric) Chelation Spacing', () => {
  test('isDirectionalSpacingValid enforces 2h before / 6h after for ciprofloxacin vs calcium', () => {
    // Cipro 2h AFTER calcium (8 AM calcium, 10 AM cipro) -> FAILS
    assert.equal(isDirectionalSpacingValid(10, 8, 2, 6), false);
    // Cipro 6h AFTER calcium (8 AM calcium, 2 PM cipro) -> PASSES
    assert.equal(isDirectionalSpacingValid(14, 8, 2, 6), true);
    // Cipro 2h BEFORE calcium (8 AM cipro, 10 AM calcium) -> PASSES
    assert.equal(isDirectionalSpacingValid(8, 10, 2, 6), true);
    // Cipro 1h BEFORE calcium (9 AM cipro, 10 AM calcium) -> FAILS
    assert.equal(isDirectionalSpacingValid(9, 10, 2, 6), false);
  });

  test('validateSchedule flags ciprofloxacin 2h AFTER calcium as violation and passes 6h after or 2h before', () => {
    const conflicts = detectAbsorptionConflicts(['ciprofloxacin', 'calcium-carbonate']);
    assert.equal(conflicts.length, 1);

    // 2h AFTER calcium -> FAILS
    const failAfter2h = validateSchedule({
      conflicts,
      schedule: [
        { hour: 8, drugId: 'calcium-carbonate', drugName: 'Calcium Carbonate', timeLabel: '8:00 AM' },
        { hour: 10, drugId: 'ciprofloxacin', drugName: 'Ciprofloxacin', timeLabel: '10:00 AM' },
      ],
    });
    assert.equal(failAfter2h.valid, false);
    assert.ok(failAfter2h.errors.length >= 1);

    // 6h AFTER calcium -> PASSES
    const passAfter6h = validateSchedule({
      conflicts,
      schedule: [
        { hour: 8, drugId: 'calcium-carbonate', drugName: 'Calcium Carbonate', timeLabel: '8:00 AM' },
        { hour: 14, drugId: 'ciprofloxacin', drugName: 'Ciprofloxacin', timeLabel: '2:00 PM' },
      ],
    });
    assert.equal(passAfter6h.valid, true);

    // 2h BEFORE calcium -> PASSES
    const passBefore2h = validateSchedule({
      conflicts,
      schedule: [
        { hour: 8, drugId: 'ciprofloxacin', drugName: 'Ciprofloxacin', timeLabel: '8:00 AM' },
        { hour: 10, drugId: 'calcium-carbonate', drugName: 'Calcium Carbonate', timeLabel: '10:00 AM' },
      ],
    });
    assert.equal(passBefore2h.valid, true);
  });

  test('detectAbsorptionConflicts preserves directional asymmetry regardless of drug input order', () => {
    const conflictsReversed = detectAbsorptionConflicts(['calcium-carbonate', 'ciprofloxacin']);
    assert.equal(conflictsReversed.length, 1);

    // Even when calcium is passed first, cipro 2h AFTER calcium MUST FAIL
    const failReversed = validateSchedule({
      conflicts: conflictsReversed,
      schedule: [
        { hour: 8, drugId: 'calcium-carbonate', drugName: 'Calcium Carbonate', timeLabel: '8:00 AM' },
        { hour: 10, drugId: 'ciprofloxacin', drugName: 'Ciprofloxacin', timeLabel: '10:00 AM' },
      ],
    });
    assert.equal(failReversed.valid, false);

    // And cipro 2h BEFORE calcium MUST PASS
    const passReversed = validateSchedule({
      conflicts: conflictsReversed,
      schedule: [
        { hour: 8, drugId: 'ciprofloxacin', drugName: 'Ciprofloxacin', timeLabel: '8:00 AM' },
        { hour: 10, drugId: 'calcium-carbonate', drugName: 'Calcium Carbonate', timeLabel: '10:00 AM' },
      ],
    });
    assert.equal(passReversed.valid, true);
  });

  test('generateSchedule produces directionally valid ciprofloxacin + calcium schedule in either order', () => {
    for (const pair of [
      ['ciprofloxacin', 'calcium-carbonate'],
      ['calcium-carbonate', 'ciprofloxacin'],
    ]) {
      const result = generateSchedule(pair);
      assert.equal(result.success, true, `Failed for ${pair.join(', ')}`);
      assert.equal(result.unresolvedConflicts.length, 0);
      assert.equal(validateSchedule(result).valid, true);
    }
  });

  test('custom tetracycline (doxycycline) + calcium enforces directional 2h before / 4h after spacing', () => {
    clearCustomMedications();
    const doxy = addCustomMedication({
      name: 'Doxycycline',
      drugClass: DRUG_CLASSES.ANTIBIOTIC_TETRACYCLINE,
      typicalDose: '100 mg',
      dosesPerDay: 2,
      timingPreference: 'with-food',
    });
    const conflicts = detectAbsorptionConflicts([doxy.id, 'calcium-carbonate']);
    assert.equal(conflicts.length, 1);

    // Doxy 2h AFTER calcium -> FAILS (needs 4h after)
    const failAfter2h = validateSchedule({
      conflicts,
      schedule: [
        { hour: 8, drugId: 'calcium-carbonate', drugName: 'Calcium Carbonate', timeLabel: '8:00 AM' },
        { hour: 10, drugId: doxy.id, drugName: 'Doxycycline', timeLabel: '10:00 AM' },
      ],
    });
    assert.equal(failAfter2h.valid, false);

    // Doxy 2h BEFORE calcium -> PASSES
    const passBefore2h = validateSchedule({
      conflicts,
      schedule: [
        { hour: 8, drugId: doxy.id, drugName: 'Doxycycline', timeLabel: '8:00 AM' },
        { hour: 10, drugId: 'calcium-carbonate', drugName: 'Calcium Carbonate', timeLabel: '10:00 AM' },
      ],
    });
    assert.equal(passBefore2h.valid, true);

    const scheduleResult = generateSchedule([doxy.id, 'calcium-carbonate']);
    assert.equal(scheduleResult.success, true);
    assert.equal(validateSchedule(scheduleResult).valid, true);
    clearCustomMedications();
  });
});

describe('Dose integrity and review exports', () => {
  test('custom fluoroquinolone 3x/day any time plus calcium 2x/day never merges doses', (t) => {
    t.after(clearCustomMedications);
    const med = addCustomMedication({
      name: 'Example antibiotic', drugClass: DRUG_CLASSES.FLUOROQUINOLONE,
      dosesPerDay: 3, timingPreference: 'any',
    });
    for (const ids of [[med.id, 'calcium-carbonate'], ['calcium-carbonate', med.id]]) {
      const result = generateSchedule(ids);
      assert.deepEqual(result.schedule.filter((e) => e.drugId === med.id).map((e) => e.hour), [8, 14, 20]);
      assert.deepEqual(result.schedule.filter((e) => e.drugId === 'calcium-carbonate').map((e) => e.hour), [22]);
      assert.deepEqual(result.unscheduledDoses.map((e) => e.drugId), ['calcium-carbonate']);
      assert.equal(result.schedule.length + result.unscheduledDoses.length, 5);
      assert.equal(result.totalDoses, 5);
      assert.equal(result.timingResolved, false);
      assert.equal(result.success, false);
      assert.equal(validateSchedule(result).valid, false);
      assert.match(scheduleToCSV(result), /UNSCHEDULED.*Calcium Carbonate/);
      assert.match(scheduleToPrintableHTML(result), /Unscheduled: Calcium Carbonate/);
      assert.deepEqual(JSON.parse(scheduleToJSON(result)).unscheduledDoses, result.unscheduledDoses);
    }
  });

  test('same-drug validation checks duplicates, minimum gaps and daily wrap', () => {
    for (const [a, b, valid] of [[22, 22, false], [8, 11, false], [23, 1, false], [8, 12, true]]) {
      const schedule = [a, b].map((hour) => ({ drugId: 'calcium-carbonate', hour }));
      assert.equal(validateSchedule({ schedule, conflicts: [] }).valid, valid);
    }
  });

  test('even a single-drug shortage is explicit and precedes all CSV rows', () => {
    const result = generateSchedule(['metformin'], { wakeTime: 8, bedTime: 9 });
    assert.equal(result.unscheduledDoses.length, 1);
    assert.equal(result.timingResolved, false);
    assert.equal(result.success, false);
    const csv = scheduleToCSV(result);
    assert.match(csv, /REVIEW ONLY[\s\S]*UNSCHEDULED[\s\S]*Not medical advice[\s\S]*"Time"/);
  });

  for (const drug of ['levothyroxine', 'ciprofloxacin']) {
    test(`${drug} plus Tums names the incomplete pair before CSV schedule rows`, () => {
      const result = generateSchedule([drug, 'calcium-antacid']);
      assert.equal(result.timingResolved, false);
      const csv = scheduleToCSV(result);
      const beforeRows = csv.slice(0, csv.indexOf('"Time"'));
      assert.match(beforeRows, /^"\*\*\* REVIEW ONLY/);
      assert.match(beforeRows, /UNRESOLVED.*Calcium Antacid \(Tums\)/);
      assert.match(beforeRows, new RegExp(drug, 'i'));
      assert.match(beforeRows, /UNSCHEDULED.*Tums/);
      assert.match(beforeRows, /Not medical advice/);
    });
  }

  test('CSV protects all text cells including whitespace prefixes without altering JSON', (t) => {
    t.after(clearCustomMedications);
    const med = addCustomMedication({ name: '=1+1', typicalDose: '+2', drugClass: '@Example' });
    const result = generateSchedule([med.id]);
    assert.match(scheduleToCSV(result), /"'=1\+1","'\+2","'@Example"/);
    assert.match(result.reviewNotes.join(' '), /limited class-based checks/);
    for (const prefix of ['=', '+', '-', '@', '\t', '\r', '\n', '  =', '  \t', ' \r', '  @']) {
      const value = prefix + '1,"quoted"';
      result.schedule[0].drugName = value;
      assert.ok(scheduleToCSV(result).includes(`"'${prefix}1,""quoted"""`));
      assert.equal(JSON.parse(scheduleToJSON(result)).schedule[0].drugName, value);
    }
    assert.match(scheduleToCSV(generateSchedule([])), /Not medical advice/);
  });

  test('premeal and named meal instructions use the exact plotted meal hours', () => {
    const result = generateSchedule(['omeprazole', 'metformin', 'acetaminophen']);
    const ppi = result.schedule.find((e) => e.drugId === 'omeprazole');
    assert.equal(ppi.hour, 6);
    assert.match(ppi.instructions.join(' '), /before breakfast/);
    for (const dose of result.schedule.filter((e) => e.drugId !== 'omeprazole')) {
      for (const meal of result.meals) {
        if (dose.hour !== meal.hour) assert.doesNotMatch(dose.instructions.join(' '), new RegExp(meal.name, 'i'));
      }
    }
    const meals = [{ name: 'Breakfast', hour: 9 }, { name: 'Lunch', hour: 13 }, { name: 'Dinner', hour: 19 }];
    assert.equal(generateSchedule(['omeprazole'], { meals }).schedule[0].hour, 8);
    assert.equal(generateSchedule(['levothyroxine'], { meals }).schedule[0].hour, 8);
    assert.equal(generateSchedule(['omeprazole'], { meals: [] }).timingResolved, false);
    const lunchOnly = generateSchedule(['omeprazole'], { meals: [meals[1]] });
    assert.equal(lunchOnly.schedule[0].hour, 12);
    assert.match(lunchOnly.schedule[0].instructions.join(' '), /before lunch/);
  });
});
