// RxCheck Caregiver Overview helpers
// Pure functions. Zero DOM access, zero external dependencies.

import { SEVERITY_SCORE } from '../engine/interactions.js';

/**
 * Normalize interaction, duplicate-therapy and CYP450 findings into one shape
 * so the overview can rank and describe them uniformly.
 */
function normalizeFinding(item) {
  if (item.type === 'cyp_inhibition' || item.type === 'cyp_induction') {
    return {
      drugA: item.inhibitor || item.inducer,
      drugB: item.substrate,
      drugAName: item.inhibitorName || item.inducerName || 'Unknown',
      drugBName: item.substrateName || 'Unknown',
      severity: item.severity,
      tags: ['cyp', item.enzyme].filter(Boolean),
      mechanism: item.mechanism,
    };
  }
  const isDuplicate = item.type === 'same_class' || item.type === 'cross_class';
  return {
    drugA: item.drugA,
    drugB: item.drugB,
    drugAName: item.drugAName || 'Unknown',
    drugBName: item.drugBName || 'Unknown',
    severity: item.severity,
    tags: item.tags || (isDuplicate ? ['duplicate'] : []),
    mechanism: item.mechanism,
  };
}

function isPair(item, idX, idY) {
  return [item.drugA, item.drugB].includes(idX) && [item.drugA, item.drugB].includes(idY);
}

/**
 * Plain-English caregiver sentence for a normalized finding.
 */
export function caregiverSentence(pair) {
  const a = pair.drugAName;
  const b = pair.drugBName;
  const tags = pair.tags || [];

  if (isPair(pair, 'warfarin', 'acetaminophen')) {
    return 'Regular high doses of acetaminophen with warfarin can increase the risk of bleeding.';
  }
  if (tags.includes('respiratory') || (tags.includes('cns') && tags.includes('opioid'))) {
    return `Taking ${a} and ${b} together can cause dangerous sleepiness and slowed breathing.`;
  }
  if (tags.includes('serotonergic')) {
    return `Taking ${a} and ${b} together can raise serotonin too high, which can be dangerous.`;
  }
  if (tags.includes('bleeding')) {
    return `Taking ${a} and ${b} together can increase the risk of bleeding.`;
  }
  if (tags.includes('acid-suppression')) {
    return `Acid suppression can affect absorption even when ${a} and ${b} are spaced apart. Ask about monitoring.`;
  }
  if (tags.includes('absorption')) {
    return `Taking ${a} too close to ${b} can keep the body from absorbing the medicine properly.`;
  }
  if (tags.includes('duplicate')) {
    return `${a} and ${b} are similar medicines. Taking both can add side effects without extra benefit.`;
  }
  if (tags.includes('respiratory') || tags.includes('cns')) {
    return `Taking ${a} and ${b} together can cause strong drowsiness or dizziness.`;
  }
  return `Ask a pharmacist before combining ${a} and ${b}.`;
}

/**
 * Pick the single most important adverse finding for the caregiver overview.
 * Returns { pair, timing, sentence } or null when nothing adverse is present.
 * timing is only ever true for absorption-tagged pairs that appear in the
 * schedule's real spacing conflicts.
 */
export function topAlert(analysis, schedule) {
  if (!analysis) return null;
  const all = [...analysis.interactions, ...analysis.duplicates, ...analysis.cypInteractions]
    .map(normalizeFinding)
    .filter((i) => (SEVERITY_SCORE[i.severity] || 0) > 0)
    .sort((x, y) => SEVERITY_SCORE[y.severity] - SEVERITY_SCORE[x.severity]);

  const [pair] = all;
  if (!pair) return null;

  const timing =
    pair.tags.includes('absorption') && !pair.tags.includes('acid-suppression') &&
    Boolean(schedule) &&
    schedule.conflicts.some((c) =>
      [c.drugA, c.drugB].every((id) => [pair.drugA, pair.drugB].includes(id))
    );

  return { pair, timing: Boolean(timing), sentence: caregiverSentence(pair) };
}
