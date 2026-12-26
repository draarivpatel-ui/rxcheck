// RxCheck 24-Hour Dosing & Spacing Optimizer
// Pure deterministic JavaScript. Zero external dependencies.
// Generates medication schedules that resolve spacing/timing conflicts while surfacing non-timing major clinical warnings.

import { getMedication } from '../data/medications.js';
import {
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

      // Check drugA's absorption notes against drugB
      for (const note of drugA.absorptionNotes || []) {
        const interacts = note.interactsWith.some(
          (target) => target === drugB.id || target === drugB.drugClass
        );

        if (interacts) {
          const minBefore = note.minHoursBefore ?? note.spacing;
          const minAfter = note.minHoursAfter ?? note.spacing;
          upsertAbsorptionConflict(
            conflicts,
            drugA,
            drugB,
            note.mechanism,
            minBefore,
            minAfter,
            'A_affects_B'
          );
        }
      }

      // Check drugB's absorption notes against drugA
      for (const note of drugB.absorptionNotes || []) {
        const interacts = note.interactsWith.some(
          (target) => target === drugA.id || target === drugA.drugClass
        );

        if (interacts) {
          const minBefore = note.minHoursBefore ?? note.spacing;
          const minAfter = note.minHoursAfter ?? note.spacing;
          upsertAbsorptionConflict(
            conflicts,
            drugB,
            drugA,
            note.mechanism,
            minBefore,
            minAfter,
            'B_affects_A'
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
            const spacing = spacingMatch ? parseInt(spacingMatch[1], 10) : 2;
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

/**
 * Find the nearest valid hour to `preferred` that satisfies all directional spacing conflicts
 * against already-scheduled drugs, trying `preferredCandidates` (e.g. meal slots or pre-dinner)
 * before searching arbitrary waking hours.
 */
function resolveConflictsForHour(
  preferred,
  drugId,
  conflicts,
  occupiedSlots,
  wakingStart,
  wakingEnd,
  preferredCandidates = [],
  existingDrugSlots = [],
  minSelfGap = 0
) {
  function isValid(hour) {
    if (hour < wakingStart || hour > wakingEnd) return false;
    if (minSelfGap > 0) {
      for (const s of existingDrugSlots) {
        if (Math.abs(hour - s) < minSelfGap) return false;
      }
    }
    return isHourConflictFree(hour, drugId, conflicts, occupiedSlots);
  }

  if (isValid(preferred)) return preferred;

  // Try clinically preferred candidate slots first (e.g., pre-dinner for PPIs, actual meals for food-required meds)
  for (const cand of preferredCandidates) {
    if (isValid(cand)) return cand;
  }

  // Search outward from preferred hour across waking hours
  for (let offset = 1; offset <= 16; offset++) {
    const above = preferred + offset;
    const below = preferred - offset;

    if (above <= wakingEnd && isValid(above)) return above;
    if (below >= wakingStart && isValid(below)) return below;
  }

  // Fallback without minSelfGap if overly constrained
  if (minSelfGap > 0) {
    return resolveConflictsForHour(
      preferred,
      drugId,
      conflicts,
      occupiedSlots,
      wakingStart,
      wakingEnd,
      preferredCandidates,
      [],
      0
    );
  }

  return Math.max(wakingStart, Math.min(wakingEnd, preferred));
}

/**
 * Generate optimal time slots for a single drug based on its dosing frequency,
 * meal alignment preferences, and directional spacing conflicts.
 */
function generateDrugSlots(drug, occupiedSlots, conflicts, meals, wakingStart, wakingEnd) {
  const slots = [];
  const dosesPerDay = drug.dosesPerDay;

  const breakfast = meals.find((m) => m.name.toLowerCase() === 'breakfast')?.hour ?? 7;
  const lunch = meals.find((m) => m.name.toLowerCase() === 'lunch')?.hour ?? 12;
  const dinner = meals.find((m) => m.name.toLowerCase() === 'dinner')?.hour ?? 18;
  const mealHours = meals.map((m) => m.hour);

  // Levothyroxine is always scheduled first at 6 AM (empty stomach).
  if (drug.id === 'levothyroxine') {
    return [Math.max(wakingStart, 6)];
  }

  // Determine preferred first-dose hour and clinical fallback candidates
  let preferredFirstDose = drug.defaultTimes[0] ?? 8;
  let firstCandidates = [];

  if (drug.drugClass === 'Statin' && dosesPerDay === 1) {
    preferredFirstDose = 20; // Evening
    firstCandidates = [21, 19, 18, 22];
  } else if (drug.drugClass === 'Proton Pump Inhibitor' && dosesPerDay === 1) {
    preferredFirstDose = breakfast; // 30-60 min before breakfast
    // If morning is blocked (e.g., levothyroxine at 6 AM), prefer 30-60 min before dinner, then before lunch
    firstCandidates = [dinner - 1, lunch - 1];
  } else if (needsFood(drug)) {
    // Prefer actual meal times sorted by proximity to preferredFirstDose
    firstCandidates = [...mealHours].sort(
      (a, b) => Math.abs(a - preferredFirstDose) - Math.abs(b - preferredFirstDose)
    );
  } else if (drug.timingPreference === 'evening' && dosesPerDay === 1) {
    preferredFirstDose = 20;
    firstCandidates = [18, 19, 21, 22];
  } else if (drug.timingPreference === 'empty-stomach' && dosesPerDay === 1) {
    preferredFirstDose = 6;
    firstCandidates = [10, 15, 21];
  }

  if (dosesPerDay === 1) {
    const hour = resolveConflictsForHour(
      preferredFirstDose,
      drug.id,
      conflicts,
      occupiedSlots,
      wakingStart,
      wakingEnd,
      firstCandidates
    );
    slots.push(hour);
  } else if (dosesPerDay === 2) {
    const firstDose = resolveConflictsForHour(
      preferredFirstDose,
      drug.id,
      conflicts,
      occupiedSlots,
      wakingStart,
      wakingEnd,
      firstCandidates
    );
    slots.push(firstDose);

    let preferredSecond = drug.defaultTimes[1] ?? Math.min(wakingEnd, firstDose + 12);
    if (Math.abs(preferredSecond - firstDose) < 4) {
      preferredSecond = firstDose + 10 <= wakingEnd ? firstDose + 10 : Math.max(wakingStart, firstDose - 10);
    }

    const secondCandidates = needsFood(drug)
      ? [...mealHours]
          .filter((h) => Math.abs(h - firstDose) >= 4)
          .sort((a, b) => Math.abs(a - preferredSecond) - Math.abs(b - preferredSecond))
      : [];

    const secondDose = resolveConflictsForHour(
      preferredSecond,
      drug.id,
      conflicts,
      occupiedSlots,
      wakingStart,
      wakingEnd,
      secondCandidates,
      slots,
      4
    );
    slots.push(secondDose);
  } else if (dosesPerDay === 3) {
    const interval = 6;
    const firstDose = resolveConflictsForHour(
      preferredFirstDose,
      drug.id,
      conflicts,
      occupiedSlots,
      wakingStart,
      wakingEnd - 2 * interval,
      firstCandidates
    );
    slots.push(firstDose);

    const secondPreferred = needsFood(drug) ? lunch : firstDose + interval;
    const secondCandidates = needsFood(drug)
      ? [...mealHours].filter((h) => Math.abs(h - firstDose) >= 3)
      : [];
    const secondDose = resolveConflictsForHour(
      secondPreferred,
      drug.id,
      conflicts,
      occupiedSlots,
      wakingStart,
      wakingEnd,
      secondCandidates,
      slots,
      3
    );
    slots.push(secondDose);

    const thirdPreferred = needsFood(drug) ? dinner : secondDose + interval;
    const thirdCandidates = needsFood(drug)
      ? [...mealHours].filter((h) => slots.every((s) => Math.abs(h - s) >= 3))
      : [];
    const thirdDose = resolveConflictsForHour(
      thirdPreferred,
      drug.id,
      conflicts,
      occupiedSlots,
      wakingStart,
      wakingEnd,
      thirdCandidates,
      slots,
      3
    );
    slots.push(thirdDose);
  } else if (dosesPerDay === 4) {
    const interval = 5;
    const firstDose = resolveConflictsForHour(
      preferredFirstDose,
      drug.id,
      conflicts,
      occupiedSlots,
      wakingStart,
      wakingEnd - 3 * interval,
      firstCandidates
    );
    slots.push(firstDose);

    for (let i = 1; i < 4; i++) {
      const doseHour = resolveConflictsForHour(
        Math.min(wakingEnd, firstDose + i * interval),
        drug.id,
        conflicts,
        occupiedSlots,
        wakingStart,
        wakingEnd,
        [],
        slots,
        2
      );
      slots.push(doseHour);
    }
  }

  return slots
    .map((h) => Math.max(0, Math.min(23, Math.round(h))))
    .sort((a, b) => a - b);
}

/**
 * Re-validate and build clinically accurate timing instructions for a dose
 * given its actual final scheduled hour and meal schedule.
 */
function buildDoseInstructions(drug, hour, meals) {
  const instructions = [];
  const nearbyMeal = meals.find((m) => Math.abs(m.hour - hour) <= 1);
  const breakfast = meals.find((m) => m.name.toLowerCase() === 'breakfast');
  const lunch = meals.find((m) => m.name.toLowerCase() === 'lunch');
  const dinner = meals.find((m) => m.name.toLowerCase() === 'dinner');

  if (drug.id === 'levothyroxine' || drug.drugClass === 'Thyroid Hormone') {
    if (!breakfast || hour <= breakfast.hour) {
      instructions.push('Take on empty stomach with water');
      instructions.push('Wait 30-60 min before eating');
    } else {
      instructions.push('Take on empty stomach with water (3-4 hours after last meal and 30-60 min before eating)');
    }
  } else if (drug.drugClass === 'Proton Pump Inhibitor') {
    if (breakfast && (hour === breakfast.hour || hour === breakfast.hour - 1)) {
      instructions.push('Take 30-60 min before breakfast');
    } else if (dinner && hour === dinner.hour - 1) {
      instructions.push('Take 30-60 min before dinner');
    } else if (lunch && hour === lunch.hour - 1) {
      instructions.push('Take 30-60 min before lunch');
    } else {
      const upcomingMeal = meals.find((m) => m.hour - hour === 1);
      if (upcomingMeal) {
        instructions.push(`Take 30-60 min before ${upcomingMeal.name.toLowerCase()}`);
      } else {
        instructions.push('Take 30-60 min before your next meal');
      }
    }
  } else if (drug.drugClass === 'Statin') {
    if (hour >= 18) {
      instructions.push('Take in the evening');
    } else {
      instructions.push('Take at the same time daily (evening preferred if schedule permits)');
    }
  } else if (drug.drugClass === 'Corticosteroid') {
    if (nearbyMeal && hour < 12) {
      instructions.push(`Take with food (${nearbyMeal.name.toLowerCase()}) in the morning`);
    } else if (nearbyMeal) {
      instructions.push(`Take with food (${nearbyMeal.name.toLowerCase()}; morning preferred if schedule permits)`);
    } else {
      instructions.push('Take with food (with a snack or meal; morning preferred if schedule permits)');
    }
  } else if (drug.drugClass === 'NSAID') {
    if (nearbyMeal) {
      instructions.push(`Take with food (${nearbyMeal.name.toLowerCase()})`);
    } else {
      instructions.push('Take with food (with a snack or meal)');
    }
  } else if (drug.id === 'metformin') {
    if (nearbyMeal) {
      instructions.push(`Take with ${nearbyMeal.name.toLowerCase()}`);
    } else {
      instructions.push('Take with a snack or meal to reduce stomach upset');
    }
  } else if (drug.drugClass === 'Calcium Supplement' || drug.drugClass === 'Iron Supplement') {
    if (nearbyMeal) {
      instructions.push(`Take with food (${nearbyMeal.name.toLowerCase()})`);
    } else {
      instructions.push('Take with food (with a snack or meal)');
    }
    if (drug.id === 'ferrous-sulfate') {
      instructions.push('Take with vitamin C for better absorption');
      instructions.push('May cause constipation');
    }
  } else if (drug.timingPreference === 'with-food') {
    if (nearbyMeal) {
      instructions.push(`Take with food (${nearbyMeal.name.toLowerCase()})`);
    } else {
      instructions.push('Take with food (with a snack or meal)');
    }
  } else if (drug.timingPreference === 'empty-stomach') {
    instructions.push('Take on empty stomach with water');
  } else if (nearbyMeal) {
    instructions.push(`Take with ${nearbyMeal.name.toLowerCase()}`);
  }

  return instructions;
}

/**
 * Generate a 24-hour medication schedule that resolves spacing/timing conflicts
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
      clinicallyClear: false,
      error: 'No valid medications provided',
      schedule: [],
      conflicts: [],
      unresolvedConflicts: [],
      nonTimingMajorInteractions: [],
      nonTimingWarning: null,
    };
  }

  // Detect all absorption conflicts (timing-resolvable only)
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
  const unresolvedConflicts = [];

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

  // Verify no directional spacing conflicts remain
  for (const conflict of conflicts) {
    const slotsA = occupiedSlots.get(conflict.drugA) || [];
    const slotsB = occupiedSlots.get(conflict.drugB) || [];
    const minBefore = conflict.minHoursBefore ?? conflict.minSpacing;
    const minAfter = conflict.minHoursAfter ?? conflict.minSpacing;

    let hasConflict = false;
    for (const slotA of slotsA) {
      for (const slotB of slotsB) {
        if (!isDirectionalSpacingValid(slotA, slotB, minBefore, minAfter)) {
          hasConflict = true;
          break;
        }
      }
      if (hasConflict) break;
    }

    if (hasConflict) {
      unresolvedConflicts.push(conflict);
    }
  }

  // Sort schedule by hour
  schedule.sort((a, b) => a.hour - b.hour);

  const timingResolved = unresolvedConflicts.length === 0;
  const clinicallyClear = timingResolved && nonTimingMajorInteractions.length === 0;

  return {
    success: clinicallyClear,
    timingResolved,
    clinicallyClear,
    schedule,
    conflicts,
    unresolvedConflicts,
    nonTimingMajorInteractions,
    nonTimingWarning,
    drugCount: drugs.length,
    totalDoses: schedule.length,
    wakeTime,
    bedTime,
    meals,
  };
}

const CSV_DISCLAIMER =
  'Educational reference only. Not medical advice. Consult your pharmacist or healthcare provider.';

/**
 * Export schedule to CSV format.
 * When active non-timing major interactions exist, prepends prominent warning
 * rows listing each interaction plus the educational disclaimer.
 */
export function scheduleToCSV(scheduleResult) {
  if (!scheduleResult.success && scheduleResult.schedule.length === 0) {
    return 'Error: No schedule generated';
  }

  const headers = ['Time', 'Time (24h)', 'Medication', 'Dose', 'Class', 'Instructions'];
  const rows = scheduleResult.schedule.map((entry) => [
    entry.timeLabel,
    entry.timeLabel24,
    entry.drugName,
    entry.dose,
    entry.drugClass,
    entry.instructions.join('; '),
  ]);

  const lines = [];

  const nonTimingMajors = scheduleResult.nonTimingMajorInteractions || [];
  if (nonTimingMajors.length > 0) {
    lines.push('"*** SAFETY WARNING - ACTIVE MAJOR INTERACTIONS NOT RESOLVED BY TIMING ***"');
    lines.push(`"${(scheduleResult.nonTimingWarning || NON_TIMING_WARNING_TEXT).replace(/"/g, '""')}"`);
    for (const item of nonTimingMajors) {
      const drugA = item.drugAName || item.inhibitorName || item.inducerName || 'Unknown';
      const drugB = item.drugBName || item.substrateName || 'Unknown';
      const severity = item.severity || 'Major';
      const mechanism = item.mechanism || '';
      lines.push(
        `"WARNING: ${String(drugA).replace(/"/g, '""')} + ${String(drugB).replace(/"/g, '""')} [Severity: ${String(severity).replace(/"/g, '""')}] - ${String(mechanism).replace(/"/g, '""')}"`
      );
    }
    lines.push(`"${CSV_DISCLAIMER}"`);
    lines.push('');
  }

  lines.push(headers.join(','));
  lines.push(...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')));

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
      clinicallyClear: scheduleResult.clinicallyClear,
      drugCount: scheduleResult.drugCount,
      totalDoses: scheduleResult.totalDoses,
      schedule: scheduleResult.schedule,
      conflicts: scheduleResult.conflicts,
      unresolvedConflicts: scheduleResult.unresolvedConflicts,
      nonTimingMajorInteractions: scheduleResult.nonTimingMajorInteractions || [],
      nonTimingWarning: scheduleResult.nonTimingWarning || null,
      disclaimer: 'Educational reference only. Not medical advice. Consult your pharmacist or healthcare provider.',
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
