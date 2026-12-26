// RxCheck 24-Hour Dosing & Spacing Optimizer
// Pure deterministic JavaScript. Zero external dependencies.
// Attempts to space example doses while surfacing non-timing major clinical warnings.

import { getMedication } from '../data/medications.js';
import {
  matchingAbsorptionNotes,
  getInteractionRule,
  getClassInteractionRule,
  analyzeInteractions,
  SEVERITY,
} from './interactions.js';

export const TIME_SLOTS = {
  EARLY_MORNING: 6,   // 6:00 AM
  MORNING: 8,         // 8:00 AM
  MIDDAY: 12,         // 12:00 PM
  AFTERNOON: 14,      // 2:00 PM
  EVENING: 18,        // 6:00 PM
  NIGHT: 20,          // 8:00 PM
  BEDTIME: 22,        // 10:00 PM
};

export const NON_TIMING_WARNING_TEXT =
  'Timing separation cannot resolve this interaction; consult a pharmacist or prescriber before taking these medications together.';

/**
 * Convert hour (0-23) to display string
 */
export function formatHour(hour) {
  const h = ((hour % 24) + 24) % 24;
  const period = h >= 12 ? 'PM' : 'AM';
  const displayHour = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${displayHour}:00 ${period}`;
}

/**
 * Convert hour to 24h display string
 */
export function formatHour24(hour) {
  const h = ((hour % 24) + 24) % 24;
  return `${String(h).padStart(2, '0')}:00`;
}

/**
 * Compute circular 24-hour intervals between drugA (hourA) and drugB (hourB).
 * aBeforeB: hours elapsed when drugA is taken before drugB.
 * aAfterB: hours elapsed when drugA is taken after drugB.
 */
export function getDirectionalIntervals(hourA, hourB) {
  const hA = ((hourA % 24) + 24) % 24;
  const hB = ((hourB % 24) + 24) % 24;
  return {
    aBeforeB: (hB - hA + 24) % 24,
    aAfterB: (hA - hB + 24) % 24,
  };
}

/**
 * Check whether hourA and hourB satisfy directional spacing constraints.
 * drugA must be >= minHoursBefore BEFORE drugB AND >= minHoursAfter AFTER drugB.
 */
export function isDirectionalSpacingValid(hourA, hourB, minHoursBefore, minHoursAfter) {
  const { aBeforeB, aAfterB } = getDirectionalIntervals(hourA, hourB);
  return aBeforeB >= minHoursBefore && aAfterB >= minHoursAfter;
}

/**
 * Upsert a directional absorption conflict into the conflicts list.
 * Preserves directionality regardless of which drug's absorptionNote was inspected first.
 */
function upsertAbsorptionConflict(conflicts, drugA, drugB, mechanism, minHoursBefore, minHoursAfter, direction) {
  const existing = conflicts.find(
    (c) =>
      (c.drugA === drugA.id && c.drugB === drugB.id) ||
      (c.drugA === drugB.id && c.drugB === drugA.id)
  );

  if (!existing) {
    conflicts.push({
      drugA: drugA.id,
      drugB: drugB.id,
      drugAName: drugA.name,
      drugBName: drugB.name,
      mechanism,
      minHoursBefore,
      minHoursAfter,
      minSpacing: Math.max(minHoursBefore, minHoursAfter),
      direction,
    });
    return;
  }

  if (existing.drugA === drugA.id) {
    existing.minHoursBefore = Math.max(existing.minHoursBefore, minHoursBefore);
    existing.minHoursAfter = Math.max(existing.minHoursAfter, minHoursAfter);
  } else {
    // Reversed orientation: drugA before drugB == existing.drugA after existing.drugB
    existing.minHoursBefore = Math.max(existing.minHoursBefore, minHoursAfter);
    existing.minHoursAfter = Math.max(existing.minHoursAfter, minHoursBefore);
  }
  existing.minSpacing = Math.max(existing.minHoursBefore, existing.minHoursAfter);
}

/**
 * Detect absorption conflicts between medications.
 * Returns array of conflicts with directional spacing (minHoursBefore, minHoursAfter) and minSpacing.
 */
export function detectAbsorptionConflicts(drugIds) {
  const drugs = [...new Set(drugIds)].map((id) => getMedication(id)).filter(Boolean);
  const conflicts = [];

  for (let i = 0; i < drugs.length; i++) {
    for (let j = i + 1; j < drugs.length; j++) {
      const drugA = drugs[i];
      const drugB = drugs[j];

      for (const [source, other] of [[drugA, drugB], [drugB, drugA]]) {
        for (const note of matchingAbsorptionNotes(source, other)) {
          upsertAbsorptionConflict(
            conflicts, source, other, note.mechanism,
            note.minHoursBefore ?? note.spacing, note.minHoursAfter ?? note.spacing,
            source === drugA ? 'A_affects_B' : 'B_affects_A'
          );
        }
      }

      // Also check rule-based absorption interactions (never metabolic/CYP rules)
      const rule = getInteractionRule(drugA.id, drugB.id) || getClassInteractionRule(drugA, drugB);
      if (rule && rule.tags && rule.tags.includes('absorption')) {
        const existing = conflicts.find(
          (c) =>
            (c.drugA === drugA.id && c.drugB === drugB.id) ||
            (c.drugA === drugB.id && c.drugB === drugA.id)
        );
        if (!existing) {
          let minBefore = 2;
          let minAfter = 2;
          const dirMatch = rule.action.match(/(\d+)\s*hours?\s*before\s*or\s*(\d+)\s*hours?\s*after/i);
          if (dirMatch) {
            minBefore = parseInt(dirMatch[1], 10);
            minAfter = parseInt(dirMatch[2], 10);
          } else {
            const spacingMatch = rule.action.match(/(\d+)\s*hours?/i);
            const spacing = rule.spacing ?? (spacingMatch ? parseInt(spacingMatch[1], 10) : 2);
            minBefore = spacing;
            minAfter = spacing;
          }

          upsertAbsorptionConflict(
            conflicts,
            drugA,
            drugB,
            rule.mechanism,
            minBefore,
            minAfter,
            'rule_based'
          );
        }
      }
    }
  }

  return conflicts;
}

function needsFood(drug) {
  return (
    drug.drugClass === 'NSAID' ||
    drug.id === 'metformin' ||
    drug.drugClass === 'Calcium Supplement' ||
    drug.drugClass === 'Iron Supplement' ||
    drug.drugClass === 'Corticosteroid' ||
    drug.timingPreference === 'with-food'
  );
}

/**
 * Check whether candidate hour satisfies all directional spacing constraints against occupiedSlots.
 */
function isHourConflictFree(candidateHour, drugId, conflicts, occupiedSlots) {
  for (const conflict of conflicts) {
    if (conflict.drugA !== drugId && conflict.drugB !== drugId) continue;

    const minBefore = conflict.minHoursBefore ?? conflict.minSpacing;
    const minAfter = conflict.minHoursAfter ?? conflict.minSpacing;
    const isDrugA = conflict.drugA === drugId;
    const otherId = isDrugA ? conflict.drugB : conflict.drugA;
    const otherSlots = occupiedSlots.get(otherId) || [];

    for (const otherSlot of otherSlots) {
      const valid = isDrugA
        ? isDirectionalSpacingValid(candidateHour, otherSlot, minBefore, minAfter)
        : isDirectionalSpacingValid(otherSlot, candidateHour, minBefore, minAfter);
      if (!valid) return false;
    }
  }
  return true;
}

// Minimum gaps in this example model, indexed by daily dose count.
function selfGap(count) {
  return [0, 1, 4, 3, 2][count] ?? 1;
}

function fitsSameDrug(hour, slots, gap) {
  return slots.every((other) => isDirectionalSpacingValid(hour, other, gap, gap));
}

function generateDrugSlots(drug, occupiedSlots, conflicts, meals, wakingStart, wakingEnd) {
  const slots = [];
  const count = drug.dosesPerDay;
  const gap = selfGap(count);
  const mealHour = (name) => meals.find((m) => m.name.toLowerCase() === name)?.hour;
  const breakfast = mealHour('breakfast');
  const lunch = mealHour('lunch');
  const dinner = mealHour('dinner');
  const withFood = needsFood(drug);
  const premeal = drug.drugClass === 'Proton Pump Inhibitor';
  let first = drug.defaultTimes[0] ?? 8;
  let alternatives = [];
  if (premeal) {
    // Only actual plotted meals can support a premeal instruction.
    alternatives = [breakfast, dinner, lunch, ...meals.map((m) => m.hour)]
      .filter(Number.isInteger).map((hour) => hour - 1);
    first = alternatives[0];
  } else if (drug.id === 'levothyroxine' && breakfast != null) {
    first = breakfast - 1;
  } else if (count === 1 && (drug.drugClass === 'Statin' || drug.timingPreference === 'evening')) {
    first = 20;
    alternatives = [21, 19, 18, 22];
  } else if (count === 1 && drug.timingPreference === 'empty-stomach') {
    first = 6;
    alternatives = [10, 15, 21];
  }

  // Reserve the original first-dose window for three and four daily doses.
  // Missing a window leaves an explicit gap, never a relaxed constraint.
  const interval = count === 4 ? 5 : 6;
  const firstEnd = count >= 3 ? wakingEnd - (count - 1) * interval : wakingEnd;
  let anchor = Math.min(first, firstEnd);
  for (let i = 0; i < count; i++) {
    const end = i === 0 ? firstEnd : wakingEnd;
    let preferred = first;
    if (i > 0 && !premeal) {
      if (count === 2) {
        preferred = drug.defaultTimes[1] ?? anchor + 12;
        if (Math.abs(preferred - anchor) < gap) {
          preferred = anchor + 10 <= wakingEnd ? anchor + 10 : anchor - 10;
        }
      } else if (count === 3 && withFood) preferred = (i === 1 ? lunch : dinner) ?? drug.defaultTimes[i];
      else preferred = anchor + i * interval;
    }
    const byDistance = (a, b) => Math.abs(a - preferred) - Math.abs(b - preferred) || b - a;
    const choices = [...alternatives];
    if (!premeal) {
      choices.unshift(preferred);
      if (withFood) choices.push(...meals.map((m) => m.hour).sort(byDistance));
      choices.push(...Array.from({ length: 24 }, (_, hour) => hour).sort(byDistance));
    }
    const hour = choices.find((h) =>
      Number.isInteger(h) && h >= wakingStart && h <= end && h >= 0 && h < 24 &&
      fitsSameDrug(h, slots, gap) && isHourConflictFree(h, drug.id, conflicts, occupiedSlots)
    );
    if (hour === undefined) continue;
    if (i === 0) anchor = hour;
    slots.push(hour);
  }
  return slots.sort((a, b) => a - b);
}

/**
 * Build example instructions for a dose
 * given its actual final scheduled hour and meal schedule.
 */
function buildDoseInstructions(drug, hour, meals) {
  const instructions = [];
  const matchingMeal = meals.find((m) => m.hour === hour);
  const breakfast = meals.find((m) => m.name.toLowerCase() === 'breakfast');

  if (drug.id === 'levothyroxine' || drug.drugClass === 'Thyroid Hormone') {
    if (!breakfast || hour <= breakfast.hour) {
      instructions.push('Take on empty stomach with water');
      instructions.push('Wait 30-60 min before eating');
    } else {
      instructions.push('Take on empty stomach with water (3-4 hours after last meal and 30-60 min before eating)');
    }
  } else if (drug.drugClass === 'Proton Pump Inhibitor') {
    const upcomingMeal = meals.find((m) => m.hour === hour + 1);
    if (upcomingMeal) instructions.push(`Take 30-60 min before ${upcomingMeal.name.toLowerCase()}`);
  } else if (drug.drugClass === 'Statin') {
    if (hour >= 18) {
      instructions.push('Take in the evening');
    } else {
      instructions.push('Take at the same time daily (evening preferred if schedule permits)');
    }
  } else if (drug.drugClass === 'Corticosteroid') {
    if (matchingMeal && hour < 12) {
      instructions.push(`Take with food (${matchingMeal.name.toLowerCase()}) in the morning`);
    } else if (matchingMeal) {
      instructions.push(`Take with food (${matchingMeal.name.toLowerCase()}; morning preferred if schedule permits)`);
    } else {
      instructions.push('Take with food (with a snack or meal; morning preferred if schedule permits)');
    }
  } else if (drug.drugClass === 'NSAID') {
    if (matchingMeal) {
      instructions.push(`Take with food (${matchingMeal.name.toLowerCase()})`);
    } else {
      instructions.push('Take with food (with a snack or meal)');
    }
  } else if (drug.id === 'metformin') {
    if (matchingMeal) {
      instructions.push(`Take with ${matchingMeal.name.toLowerCase()}`);
    } else {
      instructions.push('Take with a snack or meal to reduce stomach upset');
    }
  } else if (drug.drugClass === 'Calcium Supplement' || drug.drugClass === 'Iron Supplement') {
    if (matchingMeal) {
      instructions.push(`Take with food (${matchingMeal.name.toLowerCase()})`);
    } else {
      instructions.push('Take with food (with a snack or meal)');
    }
    if (drug.id === 'ferrous-sulfate') {
      instructions.push('Take with vitamin C for better absorption');
      instructions.push('May cause constipation');
    }
  } else if (drug.timingPreference === 'with-food') {
    if (matchingMeal) {
      instructions.push(`Take with food (${matchingMeal.name.toLowerCase()})`);
    } else {
      instructions.push('Take with food (with a snack or meal)');
    }
  } else if (drug.timingPreference === 'empty-stomach') {
    instructions.push('Take on empty stomach with water');
  } else if (matchingMeal) {
    instructions.push(`Take with ${matchingMeal.name.toLowerCase()}`);
  }

  return instructions;
}

/**
 * Try to space example doses over 24 hours
 * while surfacing non-timing major clinical warnings.
 * Uses a greedy algorithm with directional conflict resolution and meal-aware timing.
 */
export function generateSchedule(drugIds, options = {}) {
  const {
    wakeTime = 6,
    bedTime = 22,
    meals = [
      { name: 'Breakfast', hour: 7 },
      { name: 'Lunch', hour: 12 },
      { name: 'Dinner', hour: 18 },
    ],
  } = options;

  const uniqueIds = [...new Set(drugIds)].filter((id) => getMedication(id));
  const drugs = uniqueIds.map((id) => getMedication(id));

  if (drugs.length === 0) {
    return {
      success: false,
      timingResolved: false,
      unscheduledDoses: [],
      warningCounts: { major: 0, moderate: 0, minor: 0 },
      reviewNotes: [],
      error: 'No valid medications provided',
      schedule: [],
      conflicts: [],
      unresolvedConflicts: [],
      nonTimingMajorInteractions: [],
      nonTimingWarning: null,
    };
  }

  // Spacing checks are independent of persistent monitoring notices.
  const conflicts = detectAbsorptionConflicts(uniqueIds);

  // Detect active non-timing MAJOR/CONTRAINDICATED interactions (cannot be resolved by spacing)
  const interactionAnalysis = analyzeInteractions(uniqueIds);
  const nonTimingMajorInteractions = [
    ...interactionAnalysis.interactions,
    ...interactionAnalysis.duplicates,
    ...interactionAnalysis.cypInteractions,
  ].filter(
    (item) =>
      item.severity === SEVERITY.MAJOR &&
      !(item.tags && item.tags.includes('absorption'))
  );
  const nonTimingWarning =
    nonTimingMajorInteractions.length > 0 ? NON_TIMING_WARNING_TEXT : null;

  const { major, moderate, minor } = interactionAnalysis.summary;
  const reviewNotes = interactionAnalysis.interactions
    .filter((item) => item.tags.includes('acid-suppression'))
    .map((item) => `${item.drugAName} + ${item.drugBName}. ${item.action}`);
  for (const item of interactionAnalysis.cypInteractions) {
    if (getMedication(item.substrate).prodrug) reviewNotes.push(`${item.mechanism} ${item.action}`);
  }
  if (drugs.some((drug) => drug.isCustom)) {
    reviewNotes.push('Custom medications have limited class-based checks and no individual CYP profiles. Ask a pharmacist to review them.');
  }

  // Sort drugs by priority (most restrictive first)
  function timingRestrictiveness(drug) {
    if (drug.drugClass === 'Fluoroquinolone Antibiotic') return 4;
    if (drug.drugClass === 'Tetracycline Antibiotic') return 4;
    if (drug.drugClass === 'Proton Pump Inhibitor') return 3;
    if (drug.drugClass === 'Statin') return 2;
    if (drug.drugClass === 'Corticosteroid') return 2;
    if (drug.id === 'metformin') return 1;
    return 0;
  }

  const sortedDrugs = [...drugs].sort((a, b) => {
    // Levothyroxine always first
    if (a.id === 'levothyroxine') return -1;
    if (b.id === 'levothyroxine') return 1;

    // Drugs with more absorption conflicts get scheduled first
    const aConflicts = conflicts.filter(
      (c) => c.drugA === a.id || c.drugB === a.id
    ).length;
    const bConflicts = conflicts.filter(
      (c) => c.drugA === b.id || c.drugB === b.id
    ).length;

    if (aConflicts !== bConflicts) return bConflicts - aConflicts;

    // Drugs with stronger timing preferences scheduled first
    const aRestrict = timingRestrictiveness(a);
    const bRestrict = timingRestrictiveness(b);
    if (aRestrict !== bRestrict) return bRestrict - aRestrict;

    // Drugs with more doses per day are less flexible
    return b.dosesPerDay - a.dosesPerDay;
  });

  const occupiedSlots = new Map(); // drugId -> [hours]
  const schedule = [];
  const unscheduledDoses = [];

  // Schedule each drug
  for (const drug of sortedDrugs) {
    const drugConflicts = conflicts.filter(
      (c) => c.drugA === drug.id || c.drugB === drug.id
    );

    const slots = generateDrugSlots(
      drug,
      occupiedSlots,
      drugConflicts,
      meals,
      wakeTime,
      bedTime
    );
    occupiedSlots.set(drug.id, slots);
    for (let i = slots.length; i < drug.dosesPerDay; i++) {
      unscheduledDoses.push({
        drugId: drug.id, drugName: drug.name, dose: drug.typicalDose,
        reason: 'No time found within the example dosing window and spacing limits.',
      });
    }

    for (const hour of slots) {
      const instructions = buildDoseInstructions(drug, hour, meals);

      schedule.push({
        hour,
        timeLabel: formatHour(hour),
        timeLabel24: formatHour24(hour),
        drugId: drug.id,
        drugName: drug.name,
        dose: drug.typicalDose,
        drugClass: drug.drugClass,
        instructions,
      });
    }
  }

  schedule.sort((a, b) => a.hour - b.hour);
  const missing = new Set(unscheduledDoses.map((dose) => dose.drugId));
  // A pair cannot be fully checked until every one of its doses has a time.
  const unresolvedConflicts = conflicts.filter((c) =>
    missing.has(c.drugA) || missing.has(c.drugB) ||
    occupiedSlots.get(c.drugA).some((a) => occupiedSlots.get(c.drugB).some((b) =>
      !isDirectionalSpacingValid(a, b, c.minHoursBefore, c.minHoursAfter)
    ))
  );
  const totalDoses = drugs.reduce((sum, drug) => sum + drug.dosesPerDay, 0);
  const validation = validateSchedule({ schedule, conflicts, unscheduledDoses, totalDoses });
  const timingResolved = validation.valid && unresolvedConflicts.length === 0;

  return {
    success: timingResolved && nonTimingMajorInteractions.length === 0,
    timingResolved,
    warningCounts: { major, moderate, minor },
    reviewNotes,
    schedule,
    unscheduledDoses,
    conflicts,
    unresolvedConflicts,
    nonTimingMajorInteractions,
    nonTimingWarning,
    drugCount: drugs.length,
    totalDoses,
    wakeTime,
    bedTime,
    meals,
  };
}

const EXPORT_DISCLAIMER =
  'Educational reference only. Not medical advice. Consult your pharmacist or healthcare provider.';

// Quote every text field, escape delimiters and make formula-like input literal.
function csvCell(value) {
  const text = String(value);
  const prefix = /^\s*[=+@\-\t\r\n＝＋－＠]/u.test(text) ? "'" : '';
  return `"${prefix}${text.replace(/"/g, '""')}"`;
}

function reviewSummary(result) {
  const { moderate, minor } = result.warningCounts || {};
  const notes = [...(result.reviewNotes || [])];
  if (moderate || minor) notes.unshift(`For review: ${moderate} moderate and ${minor} minor findings.`);
  return notes;
}

export function scheduleToCSV(result) {
  const lines = [];
  const addRow = (...cells) => lines.push(cells.map(csvCell).join(','));
  if (!result.timingResolved || result.unscheduledDoses?.length || result.unresolvedConflicts?.length) {
    addRow('*** REVIEW ONLY - INCOMPLETE TIMING - DO NOT USE AS A DOSING SCHEDULE ***');
    for (const pair of result.unresolvedConflicts || []) {
      addRow('UNRESOLVED', pair.drugAName, pair.drugBName, pair.mechanism);
    }
    for (const dose of result.unscheduledDoses || []) {
      addRow('UNSCHEDULED', dose.drugName, dose.dose, dose.reason);
    }
    if (!result.schedule.length) addRow('Error: No schedule generated');
  }
  if (result.nonTimingMajorInteractions?.length) {
    addRow('*** SAFETY WARNING - ACTIVE MAJOR INTERACTIONS NOT RESOLVED BY TIMING ***');
    addRow(result.nonTimingWarning || NON_TIMING_WARNING_TEXT);
    for (const item of result.nonTimingMajorInteractions) {
      addRow('WARNING', item.drugAName || item.inhibitorName || item.inducerName,
        item.drugBName || item.substrateName, item.severity, item.mechanism);
    }
  }
  for (const note of reviewSummary(result)) addRow(note);
  addRow(EXPORT_DISCLAIMER);
  addRow('Time', 'Time (24h)', 'Medication', 'Dose', 'Class', 'Instructions');
  for (const entry of result.schedule) {
    addRow(entry.timeLabel, entry.timeLabel24, entry.drugName, entry.dose,
      entry.drugClass, entry.instructions.join('; '));
  }
  return lines.join('\n');
}

/**
 * Export schedule to JSON format
 */
export function scheduleToJSON(scheduleResult) {
  return JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      success: scheduleResult.success,
      timingResolved: scheduleResult.timingResolved,
      warningCounts: scheduleResult.warningCounts,
      reviewNotes: scheduleResult.reviewNotes,
      unscheduledDoses: scheduleResult.unscheduledDoses,
      drugCount: scheduleResult.drugCount,
      totalDoses: scheduleResult.totalDoses,
      schedule: scheduleResult.schedule,
      conflicts: scheduleResult.conflicts,
      unresolvedConflicts: scheduleResult.unresolvedConflicts,
      nonTimingMajorInteractions: scheduleResult.nonTimingMajorInteractions || [],
      nonTimingWarning: scheduleResult.nonTimingWarning || null,
      disclaimer: EXPORT_DISCLAIMER,
    },
    null,
    2
  );
}

/**
 * Generate a printable caregiver sheet as HTML
 */
export function scheduleToPrintableHTML(scheduleResult, patientName = '') {
  const date = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const nonTimingMajors = scheduleResult.nonTimingMajorInteractions || [];

  let html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Medication Schedule - RxCheck</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; color: #1a1a2e; }
    h1 { color: #0f4c81; border-bottom: 3px solid #0f4c81; padding-bottom: 10px; }
    .header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 20px; }
    .date { color: #666; font-size: 14px; }
    .patient { font-size: 18px; font-weight: 600; margin-bottom: 5px; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th { background: #0f4c81; color: white; text-align: left; padding: 12px; font-size: 14px; }
    td { padding: 10px 12px; border-bottom: 1px solid #ddd; vertical-align: top; }
    tr:nth-child(even) { background: #f5f5f5; }
    .time { font-weight: 600; white-space: nowrap; color: #0f4c81; }
    .med-name { font-weight: 600; }
    .dose { color: #666; }
    .instructions { font-size: 13px; color: #444; margin-top: 4px; }
    .warning { background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 8px; margin: 20px 0; }
    .warning h3 { color: #856404; margin-top: 0; }
    .danger { background: #f8d7da; border: 1px solid #dc3545; padding: 15px; border-radius: 8px; margin: 20px 0; }
    .danger h3 { color: #842029; margin-top: 0; }
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666; }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Medication Schedule</h1>
      ${patientName ? `<div class="patient">Patient: ${escapeHtml(patientName)}</div>` : ''}
      <div class="date">${date}</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 24px; font-weight: 700; color: #0f4c81;">RxCheck</div>
      <div style="font-size: 12px; color: #666;">Caregiver Sheet</div>
    </div>
  </div>
`;

  if (nonTimingMajors.length > 0) {
    html += `
  <div class="danger">
    <h3>Active Major Interactions Not Resolved by Timing</h3>
    <p>${escapeHtml(scheduleResult.nonTimingWarning || NON_TIMING_WARNING_TEXT)}</p>
    <ul>
      ${nonTimingMajors.map((item) => `<li><strong>${escapeHtml(item.drugAName || item.inhibitorName || item.inducerName)}</strong> + <strong>${escapeHtml(item.drugBName || item.substrateName)}</strong>: ${escapeHtml(item.mechanism)}</li>`).join('')}
    </ul>
  </div>
`;
  }

  if (scheduleResult.unscheduledDoses?.length) {
    html += `<div class="danger"><h3>Review only. Incomplete timing</h3>
      <ul>${scheduleResult.unscheduledDoses.map((dose) =>
        `<li>Unscheduled: ${escapeHtml(dose.drugName)} ${escapeHtml(dose.dose)}. ${escapeHtml(dose.reason)}</li>`
      ).join('')}</ul></div>`;
  }
  for (const note of reviewSummary(scheduleResult)) html += `<p class="warning">${escapeHtml(note)}</p>`;

  if (scheduleResult.unresolvedConflicts.length > 0) {
    html += `
  <div class="warning">
    <h3>Important: Unresolved Timing Conflicts</h3>
    <p>The following medications could not be perfectly spaced. Please consult your pharmacist:</p>
    <ul>
      ${scheduleResult.unresolvedConflicts.map((c) => `<li><strong>${escapeHtml(c.drugAName)}</strong> and <strong>${escapeHtml(c.drugBName)}</strong> - ${escapeHtml(c.mechanism)}</li>`).join('')}
    </ul>
  </div>
`;
  }

  html += `
  <table>
    <thead>
      <tr>
        <th>Time</th>
        <th>Medication</th>
        <th>Dose</th>
        <th>Instructions</th>
      </tr>
    </thead>
    <tbody>
`;

  // Group by hour
  const grouped = {};
  for (const entry of scheduleResult.schedule) {
    if (!grouped[entry.hour]) grouped[entry.hour] = [];
    grouped[entry.hour].push(entry);
  }

  for (const hour of Object.keys(grouped).sort((a, b) => Number(a) - Number(b))) {
    const entries = grouped[hour];
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      html += `      <tr>
        ${i === 0 ? `<td class="time" rowspan="${entries.length}">${entry.timeLabel}</td>` : ''}
        <td><span class="med-name">${escapeHtml(entry.drugName)}</span></td>
        <td class="dose">${escapeHtml(entry.dose)}</td>
        <td><div class="instructions">${entry.instructions.map(escapeHtml).join('<br>')}</div></td>
      </tr>
`;
    }
  }

  html += `    </tbody>
  </table>

  <div class="warning">
    <h3>Important Safety Information</h3>
    <ul>
      <li>This schedule was generated by RxCheck as an educational tool. Always confirm with your pharmacist or healthcare provider.</li>
      <li>Do not stop or change medications without consulting your prescriber.</li>
      <li>Report any unusual symptoms, side effects, or concerns to your healthcare provider immediately.</li>
      <li>Keep all medications out of reach of children and pets.</li>
    </ul>
  </div>

  <div class="footer">
    <p><strong>RxCheck</strong> - Offline Medication Interaction & Schedule Safety Analyzer</p>
    <p>Generated on ${date}. This document is for educational purposes only and is not medical advice.</p>
    <p>Emergency: If you suspect an overdose or severe reaction, call emergency services immediately.</p>
  </div>
</body>
</html>`;

  return html;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Validate a schedule against directional absorption conflicts
 */
export function validateSchedule(scheduleResult) {
  const errors = [];
  const seen = new Map();
  for (const entry of scheduleResult.schedule) {
    const slots = seen.get(entry.drugId) || [];
    const gap = selfGap(getMedication(entry.drugId)?.dosesPerDay);
    if (!Number.isInteger(entry.hour) || entry.hour < 0 || entry.hour >= 24 ||
        !fitsSameDrug(entry.hour, slots, gap)) {
      errors.push({ type: 'invalid_dose_time', drugId: entry.drugId, hour: entry.hour, requiredSpacing: gap });
    }
    slots.push(entry.hour);
    seen.set(entry.drugId, slots);
  }
  if (scheduleResult.unscheduledDoses?.length ||
      (scheduleResult.totalDoses != null && scheduleResult.schedule.length !== scheduleResult.totalDoses)) {
    errors.push({ type: 'unscheduled_dose' });
  }

  for (const conflict of scheduleResult.conflicts) {
    const entriesA = scheduleResult.schedule.filter((e) => e.drugId === conflict.drugA);
    const entriesB = scheduleResult.schedule.filter((e) => e.drugId === conflict.drugB);
    const minBefore = conflict.minHoursBefore ?? conflict.minSpacing;
    const minAfter = conflict.minHoursAfter ?? conflict.minSpacing;

    for (const a of entriesA) {
      for (const b of entriesB) {
        const { aBeforeB, aAfterB } = getDirectionalIntervals(a.hour, b.hour);

        if (aBeforeB < minBefore) {
          errors.push({
            type: 'spacing_violation',
            direction: 'before',
            drugA: conflict.drugAName,
            drugB: conflict.drugBName,
            hourA: a.hour,
            hourB: b.hour,
            actualSpacing: aBeforeB,
            requiredSpacing: minBefore,
            message: `${conflict.drugAName} at ${a.timeLabel} is only ${aBeforeB} hours before ${conflict.drugBName} at ${b.timeLabel}. Minimum ${minBefore} hours before required.`,
          });
        } else if (aAfterB < minAfter) {
          errors.push({
            type: 'spacing_violation',
            direction: 'after',
            drugA: conflict.drugAName,
            drugB: conflict.drugBName,
            hourA: a.hour,
            hourB: b.hour,
            actualSpacing: aAfterB,
            requiredSpacing: minAfter,
            message: `${conflict.drugAName} at ${a.timeLabel} is only ${aAfterB} hours after ${conflict.drugBName} at ${b.timeLabel}. Minimum ${minAfter} hours after required.`,
          });
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
