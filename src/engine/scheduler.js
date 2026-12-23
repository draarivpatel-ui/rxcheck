// RxCheck 24-Hour Dosing & Spacing Optimizer
// Pure deterministic JavaScript. Zero external dependencies.
// Generates conflict-free medication schedules based on absorption interactions.

import { getMedication } from '../data/medications.js';
import { getInteractionRule, SEVERITY } from './interactions.js';

export const TIME_SLOTS = {
  EARLY_MORNING: 6,   // 6:00 AM
  MORNING: 8,         // 8:00 AM
  MIDDAY: 12,         // 12:00 PM
  AFTERNOON: 14,      // 2:00 PM
  EVENING: 18,        // 6:00 PM
  NIGHT: 20,          // 8:00 PM
  BEDTIME: 22,        // 10:00 PM
};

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
 * Detect absorption conflicts between medications.
 * Returns array of conflicts with required spacing.
 */
export function detectAbsorptionConflicts(drugIds) {
  const drugs = drugIds.map((id) => getMedication(id)).filter(Boolean);
  const conflicts = [];

  for (let i = 0; i < drugs.length; i++) {
    for (let j = i + 1; j < drugs.length; j++) {
      const drugA = drugs[i];
      const drugB = drugs[j];

      // Check drugA's absorption notes against drugB
      for (const note of drugA.absorptionNotes) {
        const interacts = note.interactsWith.some((target) => {
          if (target === drugB.id) return true;
          if (target === drugB.drugClass) return true;
          return false;
        });

        if (interacts) {
          conflicts.push({
            drugA: drugA.id,
            drugB: drugB.id,
            drugAName: drugA.name,
            drugBName: drugB.name,
            mechanism: note.mechanism,
            minSpacing: note.spacing,
            direction: 'A_affects_B',
          });
        }
      }

      // Check drugB's absorption notes against drugA
      for (const note of drugB.absorptionNotes) {
        const interacts = note.interactsWith.some((target) => {
          if (target === drugA.id) return true;
          if (target === drugA.drugClass) return true;
          return false;
        });

        if (interacts) {
          // Avoid duplicate entries
          const existing = conflicts.find(
            (c) =>
              ((c.drugA === drugA.id && c.drugB === drugB.id) ||
               (c.drugA === drugB.id && c.drugB === drugA.id))
          );
          if (!existing) {
            conflicts.push({
              drugA: drugB.id,
              drugB: drugA.id,
              drugAName: drugB.name,
              drugBName: drugA.name,
              mechanism: note.mechanism,
              minSpacing: note.spacing,
              direction: 'B_affects_A',
            });
          } else {
            // Update spacing if this one requires more
            if (note.spacing > existing.minSpacing) {
              existing.minSpacing = note.spacing;
            }
          }
        }
      }

      // Also check rule-based absorption interactions
      const rule = getInteractionRule(drugA.id, drugB.id);
      if (rule && rule.tags.includes('absorption')) {
        const existing = conflicts.find(
          (c) =>
            (c.drugA === drugA.id && c.drugB === drugB.id) ||
            (c.drugA === drugB.id && c.drugB === drugA.id)
        );
        if (!existing) {
          // Extract spacing from action text or default to 2 hours
          let spacing = 2;
          const spacingMatch = rule.action.match(/(\d+)\s*hours?/i);
          if (spacingMatch) spacing = parseInt(spacingMatch[1], 10);
          if (rule.action.includes('4 hours')) spacing = 4;
          if (rule.action.includes('6 hours')) spacing = 6;

          conflicts.push({
            drugA: drugA.id,
            drugB: drugB.id,
            drugAName: drugA.name,
            drugBName: drugB.name,
            mechanism: rule.mechanism,
            minSpacing: spacing,
            direction: 'rule_based',
          });
        }
      }
    }
  }

  return conflicts;
}

/**
 * Find the nearest hour to `preferred` that satisfies all spacing conflicts
 * against already-scheduled drugs. Searches outward from preferred hour.
 */
function resolveConflictsForHour(preferred, drugId, conflicts, occupiedSlots, wakingStart, wakingEnd) {
  const drugConflicts = conflicts.filter(
    (c) => c.drugA === drugId || c.drugB === drugId
  );

  if (drugConflicts.length === 0) return preferred;

  // Build list of [otherSlot, minSpacing] constraints
  const constraints = [];
  for (const conflict of drugConflicts) {
    const otherId = conflict.drugA === drugId ? conflict.drugB : conflict.drugA;
    const otherSlots = occupiedSlots.get(otherId) || [];
    for (const otherSlot of otherSlots) {
      constraints.push({ slot: otherSlot, spacing: conflict.minSpacing });
    }
  }

  if (constraints.length === 0) return preferred;

  // Check if preferred hour already satisfies all constraints
  function isValid(hour) {
    for (const c of constraints) {
      if (Math.abs(hour - c.slot) < c.spacing) return false;
    }
    return true;
  }

  if (isValid(preferred)) return preferred;

  // Search outward for nearest valid hour
  for (let offset = 1; offset <= 12; offset++) {
    const above = preferred + offset;
    const below = preferred - offset;

    if (above <= wakingEnd && isValid(above)) return above;
    if (below >= wakingStart && isValid(below)) return below;
  }

  // Fallback: return preferred clamped to waking hours
  return Math.max(wakingStart, Math.min(wakingEnd, preferred));
}

/**
 * Generate optimal time slots for a single drug based on its dosing frequency.
 */
function generateDrugSlots(drug, occupiedSlots, conflicts, allDrugs) {
  const slots = [];
  const dosesPerDay = drug.dosesPerDay;
  const wakingStart = 6;
  const wakingEnd = 22;

  // Levothyroxine is always scheduled first at 6 AM (empty stomach).
  // It has the most restrictive timing, so we anchor it and work around it.
  if (drug.id === 'levothyroxine') {
    return [6];
  }

  // Determine preferred first-dose hour based on drug class
  let preferredFirstDose = drug.defaultTimes[0] || 8;

  if (drug.drugClass === 'Statin' && dosesPerDay === 1) {
    preferredFirstDose = 20; // Evening
  } else if (drug.drugClass === 'Proton Pump Inhibitor' && dosesPerDay === 1) {
    preferredFirstDose = 7; // Before breakfast
  }

  if (dosesPerDay === 1) {
    const hour = resolveConflictsForHour(preferredFirstDose, drug.id, conflicts, occupiedSlots, wakingStart, wakingEnd);
    slots.push(hour);
  } else if (dosesPerDay === 2) {
    const interval = 12;
    let firstDose = resolveConflictsForHour(preferredFirstDose, drug.id, conflicts, occupiedSlots, wakingStart, wakingEnd - interval);
    firstDose = Math.max(wakingStart, Math.min(wakingEnd - interval, firstDose));

    // Also check second dose against conflicts
    let secondDose = firstDose + interval;
    secondDose = resolveConflictsForHour(secondDose, drug.id, conflicts, occupiedSlots, wakingStart, wakingEnd);

    slots.push(firstDose);
    slots.push(secondDose);
  } else if (dosesPerDay === 3) {
    const interval = 6;
    let firstDose = resolveConflictsForHour(preferredFirstDose, drug.id, conflicts, occupiedSlots, wakingStart, wakingEnd - 2 * interval);
    firstDose = Math.max(wakingStart, Math.min(wakingEnd - 2 * interval, firstDose));

    const secondDose = resolveConflictsForHour(firstDose + interval, drug.id, conflicts, occupiedSlots, wakingStart, wakingEnd);
    const thirdDose = resolveConflictsForHour(firstDose + 2 * interval, drug.id, conflicts, occupiedSlots, wakingStart, wakingEnd);

    slots.push(firstDose);
    slots.push(secondDose);
    slots.push(thirdDose);
  } else if (dosesPerDay === 4) {
    const interval = 5;
    let firstDose = resolveConflictsForHour(preferredFirstDose, drug.id, conflicts, occupiedSlots, wakingStart, wakingEnd - 3 * interval);
    firstDose = Math.max(wakingStart, Math.min(wakingEnd - 3 * interval, firstDose));

    for (let i = 0; i < 4; i++) {
      const doseHour = resolveConflictsForHour(firstDose + i * interval, drug.id, conflicts, occupiedSlots, wakingStart, wakingEnd);
      slots.push(doseHour);
    }
  }

  return slots.map((h) => Math.max(0, Math.min(23, Math.round(h))));
}

/**
 * Generate a conflict-free 24-hour medication schedule.
 * Uses a greedy algorithm with conflict resolution.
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

  const drugs = [...new Set(drugIds)]
    .map((id) => getMedication(id))
    .filter(Boolean);

  if (drugs.length === 0) {
    return {
      success: false,
      error: 'No valid medications provided',
      schedule: [],
      conflicts: [],
      unresolvedConflicts: [],
    };
  }

  // Detect all absorption conflicts
  const conflicts = detectAbsorptionConflicts(drugIds);

  // Sort drugs by priority (most restrictive first)
  // Levothyroxine first (very restrictive), then drugs with absorption conflicts,
  // then drugs with strong timing preferences (PPIs, statins), then rest.
  function timingRestrictiveness(drug) {
    if (drug.drugClass === 'Proton Pump Inhibitor') return 3; // Must be before meal
    if (drug.drugClass === 'Statin') return 2; // Strong evening preference
    if (drug.drugClass === 'Corticosteroid') return 2; // Morning preference
    if (drug.id === 'metformin') return 1; // With meals
    return 0;
  }

  const sortedDrugs = [...drugs].sort((a, b) => {
    // Levothyroxine always first
    if (a.id === 'levothyroxine') return -1;
    if (b.id === 'levothyroxine') return 1;

    // Drugs with more conflicts get scheduled first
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

    // Drugs with more doses per day are less flexible, schedule them first
    return b.dosesPerDay - a.dosesPerDay;
  });

  const occupiedSlots = new Map(); // drugId -> [hours]
  const schedule = []; // [{ hour, drugId, drugName, dose, instructions }]
  const unresolvedConflicts = [];

  // Schedule each drug
  for (const drug of sortedDrugs) {
    const drugConflicts = conflicts.filter(
      (c) => c.drugA === drug.id || c.drugB === drug.id
    );

    const slots = generateDrugSlots(drug, occupiedSlots, drugConflicts, drugs);
    occupiedSlots.set(drug.id, slots);

    for (const hour of slots) {
      // Determine instructions based on drug properties
      let instructions = [];

      if (drug.id === 'levothyroxine') {
        instructions.push('Take on empty stomach with water');
        instructions.push('Wait 30-60 min before eating');
      }
      if (drug.drugClass === 'Proton Pump Inhibitor') {
        instructions.push('Take 30-60 min before breakfast');
      }
      if (drug.drugClass === 'Statin') {
        instructions.push('Take in the evening');
      }
      if (drug.drugClass === 'NSAID') {
        instructions.push('Take with food');
      }
      if (drug.id === 'metformin') {
        instructions.push('Take with meals');
      }
      if (drug.drugClass === 'Corticosteroid') {
        instructions.push('Take with food in the morning');
      }
      if (drug.id === 'ferrous-sulfate') {
        instructions.push('Take with vitamin C for better absorption');
        instructions.push('May cause constipation');
      }
      if (drug.drugClass === 'Calcium Supplement' || drug.drugClass === 'Iron Supplement') {
        instructions.push('Take with food');
      }

      // Check for mealtime alignment
      const nearbyMeal = meals.find((m) => Math.abs(m.hour - hour) <= 1);
      if (nearbyMeal && instructions.length === 0) {
        instructions.push(`Take with ${nearbyMeal.name.toLowerCase()}`);
      }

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

  // Verify no conflicts remain
  for (const conflict of conflicts) {
    const slotsA = occupiedSlots.get(conflict.drugA) || [];
    const slotsB = occupiedSlots.get(conflict.drugB) || [];

    let hasConflict = false;
    for (const slotA of slotsA) {
      for (const slotB of slotsB) {
        if (Math.abs(slotA - slotB) < conflict.minSpacing) {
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

  return {
    success: unresolvedConflicts.length === 0,
    schedule,
    conflicts,
    unresolvedConflicts,
    drugCount: drugs.length,
    totalDoses: schedule.length,
    wakeTime,
    bedTime,
    meals,
  };
}

/**
 * Export schedule to CSV format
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

  const csvContent = [
    headers.join(','),
    ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
  ].join('\n');

  return csvContent;
}

/**
 * Export schedule to JSON format
 */
export function scheduleToJSON(scheduleResult) {
  return JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      success: scheduleResult.success,
      drugCount: scheduleResult.drugCount,
      totalDoses: scheduleResult.totalDoses,
      schedule: scheduleResult.schedule,
      conflicts: scheduleResult.conflicts,
      unresolvedConflicts: scheduleResult.unresolvedConflicts,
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
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666; }
    .conflict { background: #f8d7da; border: 1px solid #dc3545; padding: 15px; border-radius: 8px; margin: 10px 0; }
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
 * Validate a schedule against conflicts
 */
export function validateSchedule(scheduleResult) {
  const errors = [];

  for (const conflict of scheduleResult.conflicts) {
    const entriesA = scheduleResult.schedule.filter((e) => e.drugId === conflict.drugA);
    const entriesB = scheduleResult.schedule.filter((e) => e.drugId === conflict.drugB);

    for (const a of entriesA) {
      for (const b of entriesB) {
        const diff = Math.abs(a.hour - b.hour);
        if (diff < conflict.minSpacing) {
          errors.push({
            type: 'spacing_violation',
            drugA: conflict.drugAName,
            drugB: conflict.drugBName,
            hourA: a.hour,
            hourB: b.hour,
            actualSpacing: diff,
            requiredSpacing: conflict.minSpacing,
            message: `${conflict.drugAName} at ${a.timeLabel} and ${conflict.drugBName} at ${b.timeLabel} are only ${diff} hours apart. Minimum ${conflict.minSpacing} hours required.`,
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
