// RxCheck Main Application
// Zero external dependencies. All logic runs locally.

import {
  MEDICATIONS,
  searchMedications,
  getMedication,
  getMedicationCount,
  addCustomMedication,
  removeCustomMedication,
  clearCustomMedications,
  getAvailableDrugClasses,
} from '../data/medications.js';
import { analyzeInteractions, SEVERITY, SEVERITY_SCORE } from '../engine/interactions.js';
import {
  generateSchedule,
  scheduleToCSV,
  scheduleToJSON,
  scheduleToPrintableHTML,
  formatHour,
  detectAbsorptionConflicts,
  NON_TIMING_WARNING_TEXT,
} from '../engine/scheduler.js';
import { PATIENT_PRESETS, GUIDED_DEMO_STEPS, getPreset, DEFAULT_PRESET_ID } from '../data/presets.js';
import { topAlert } from './overview.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Deterministic accessible color assignment for any medication ID (54 built-in + custom).
 */
function getDrugColor(drugId) {
  let hash = 2166136261;
  for (let i = 0; i < drugId.length; i++) {
    hash ^= drugId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hue = Math.round(Math.abs(hash * 137.508) % 360);
  const saturation = 62 + (Math.abs(hash) % 14);
  const lightness = hue >= 45 && hue <= 85 ? 38 : 44;
  return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
}

// === State ===
const state = {
  selectedMeds: [],
  activePreset: null,
  analysisResult: null,
  scheduleResult: null,
  activeTab: 'interactions',
  theme: 'light',
  demoStep: 0,
  demoActive: false,
};

// === DOM References ===
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// === Initialization ===
function init() {
  loadTheme();
  localStorage.removeItem('rxcheck-disclaimer-dismissed');
  renderPresets();
  populateCustomClasses();
  bindEvents();
  registerServiceWorker();
  loadPreset(DEFAULT_PRESET_ID, false);
}

function populateCustomClasses() {
  const select = $('#custom-med-class');
  if (!select) return;
  const classes = getAvailableDrugClasses();
  select.innerHTML =
    '<option value="Other / Custom">None / Other</option>' +
    classes.map((cls) => `<option value="${escapeHtml(cls)}">${escapeHtml(cls)}</option>`).join('');
}

function loadTheme() {
  const saved = localStorage.getItem('rxcheck-theme');
  const preferred = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  state.theme = saved || preferred;
  document.documentElement.setAttribute('data-theme', state.theme);
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {
      // Service worker registration failed - app still works online
    });
  }
}

// === Event Binding ===
function bindEvents() {
  // Theme toggle
  $('#theme-toggle').addEventListener('click', toggleTheme);

  // Medication search
  const searchInput = $('#med-search-input');
  searchInput.addEventListener('input', handleSearch);
  searchInput.addEventListener('focus', handleSearch);
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.med-search')) {
      $('#search-results').classList.remove('visible');
    }
  });

  // Custom medication entry
  const toggleCustomBtn = $('#toggle-custom-med-btn');
  const customForm = $('#custom-med-form');
  const cancelCustomBtn = $('#custom-med-cancel');
  if (toggleCustomBtn && customForm) {
    toggleCustomBtn.addEventListener('click', () => {
      const open = customForm.style.display === 'none';
      customForm.style.display = open ? 'block' : 'none';
      toggleCustomBtn.setAttribute('aria-expanded', String(open));
      if (open) $('#custom-med-name').focus();
    });
    cancelCustomBtn.addEventListener('click', () => {
      customForm.reset();
      customForm.style.display = 'none';
      toggleCustomBtn.setAttribute('aria-expanded', 'false');
    });
    customForm.addEventListener('submit', handleAddCustomMedication);
  }

  // Clear all
  $('#clear-all-btn').addEventListener('click', clearAllMeds);

  // Overview actions (delegated: content re-renders)
  const overviewEl = $('#overview');
  if (overviewEl) {
    overviewEl.addEventListener('click', (e) => {
      const jump = e.target.closest('[data-jump]');
      if (jump) {
        switchTab(jump.dataset.jump);
        const pane = $(`#pane-${jump.dataset.jump}`);
        if (pane) pane.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (e.target.closest('#overview-clear-btn')) {
        clearAllMeds();
        return;
      }
      if (e.target.closest('#overview-presets-btn')) {
        $('#preset-grid').scrollIntoView({ block: 'start' });
        return;
      }
      const dayToggle = e.target.closest('#overview-day-toggle');
      if (dayToggle) {
        const expanded = dayToggle.getAttribute('aria-expanded') !== 'true';
        dayToggle.setAttribute('aria-expanded', String(expanded));
        dayToggle.textContent = expanded ? 'Hide daily doses' : 'Show daily doses';
        $('#overview-day').classList.toggle('expanded', expanded);
        return;
      }
      if (e.target.closest('#overview-edit-btn')) {
        const input = $('#med-search-input');
        if (input) {
          input.scrollIntoView({ behavior: 'smooth', block: 'center' });
          input.focus({ preventScroll: true });
        }
      }
    });
  }

  // Tabs
  $$('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Schedule generation
  $('#generate-schedule-btn').addEventListener('click', handleGenerateSchedule);

  // Export buttons
  $('#export-csv-btn').addEventListener('click', exportCSV);
  $('#export-json-btn').addEventListener('click', exportJSON);
  $('#export-print-btn').addEventListener('click', exportPrint);

  // Demo
  $('#demo-btn').addEventListener('click', startDemo);
  $('#demo-close').addEventListener('click', endDemo);
  $('#demo-next').addEventListener('click', nextDemoStep);
  $('#demo-prev').addEventListener('click', prevDemoStep);
}

// === Theme ===
function toggleTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', state.theme);
  localStorage.setItem('rxcheck-theme', state.theme);
}

// === Presets ===
function renderPresets() {
  const grid = $('#preset-grid');
  grid.innerHTML = '';

  for (const preset of PATIENT_PRESETS) {
    const card = document.createElement('button');
    card.className = 'preset-card';
    card.id = `preset-${preset.id}`;
    card.innerHTML = `
      <div class="preset-avatar" style="background: ${preset.color}">${preset.avatar}</div>
      <div class="preset-name">${preset.name}</div>
      <div class="preset-age">Age ${preset.age}</div>
    `;
    card.addEventListener('click', () => loadPreset(preset.id));
    grid.appendChild(card);
  }
}

function loadPreset(presetId, announce = true) {
  const preset = getPreset(presetId);
  if (!preset) return;

  clearCustomMedications();
  state.selectedMeds = [...preset.medications];
  state.activePreset = presetId;
  state.scheduleResult = null;

  // Update active state on preset cards
  $$('.preset-card').forEach((card) => {
    card.classList.toggle('active', card.id === `preset-${presetId}`);
  });

  updateUI();
  if (announce) {
    showToast(`Loaded: ${preset.name}`, 'success');
  }

  // Auto-switch to interactions tab
  switchTab('interactions');

  // Reset scroll so new findings are never hidden by a previous scroll position
  const center = $('.panel-center');
  if (center) center.scrollTop = 0;
  if (announce && window.matchMedia('(max-width: 768px)').matches) {
    const overview = $('#overview');
    if (overview) overview.scrollIntoView({ block: 'start' });
  }
}

// === Medication Search ===
function handleSearch(e) {
  const query = e.target.value;
  const results = searchMedications(query);
  const container = $('#search-results');

  if (query.trim().length === 0) {
    container.classList.remove('visible');
    return;
  }

  // Filter out already-selected meds
  const available = results.filter((m) => !state.selectedMeds.includes(m.id));

  if (available.length === 0) {
    container.innerHTML = '<div class="search-result-item"><span class="text-muted">No matching medications</span></div>';
    container.classList.add('visible');
    return;
  }

  container.innerHTML = available.slice(0, 10).map((med) => `
    <div class="search-result-item" data-med-id="${med.id}">
      <div>
        <div class="search-result-name">${med.name}</div>
        <div class="search-result-class">${med.drugClass} &bull; ${med.typicalDose}</div>
      </div>
      <span class="search-result-add">+</span>
    </div>
  `).join('');

  container.classList.add('visible');

  // Bind click handlers
  container.querySelectorAll('.search-result-item[data-med-id]').forEach((item) => {
    item.addEventListener('click', () => {
      addMedication(item.dataset.medId);
      $('#med-search-input').value = '';
      container.classList.remove('visible');
    });
  });
}

function handleAddCustomMedication(e) {
  e.preventDefault();
  if (state.selectedMeds.length >= 15) {
    showToast('Maximum 15 medications allowed', 'error');
    return;
  }

  const name = $('#custom-med-name').value.trim();
  const drugClass = $('#custom-med-class').value;
  const typicalDose = $('#custom-med-dose').value.trim();
  const dosesPerDay = parseInt($('#custom-med-freq').value, 10) || 1;
  const timingPreference = $('#custom-med-timing').value;

  if (!name) {
    showToast('Please enter a medication name', 'error');
    return;
  }

  const med = addCustomMedication({
    name,
    drugClass,
    typicalDose,
    dosesPerDay,
    timingPreference,
  });

  if (!med) return;

  state.selectedMeds.push(med.id);
  state.activePreset = null;
  state.scheduleResult = null;
  $$('.preset-card').forEach((card) => card.classList.remove('active'));

  const form = $('#custom-med-form');
  form.reset();
  form.style.display = 'none';
  $('#toggle-custom-med-btn').setAttribute('aria-expanded', 'false');

  updateUI();
  showToast(`Added custom medication: ${med.name}`, 'success');
}

function addMedication(medId) {
  if (state.selectedMeds.includes(medId)) return;
  if (state.selectedMeds.length >= 15) {
    showToast('Maximum 15 medications allowed', 'error');
    return;
  }
  state.selectedMeds.push(medId);
  state.activePreset = null;
  state.scheduleResult = null;
  $$('.preset-card').forEach((card) => card.classList.remove('active'));
  updateUI();
}

function removeMedication(medId) {
  const med = getMedication(medId);
  if (med && med.isCustom) {
    removeCustomMedication(medId);
  }
  state.selectedMeds = state.selectedMeds.filter((id) => id !== medId);
  state.activePreset = null;
  $$('.preset-card').forEach((card) => card.classList.remove('active'));
  state.scheduleResult = null;
  updateUI();
}

function clearAllMeds() {
  clearCustomMedications();
  state.selectedMeds = [];
  state.activePreset = null;
  state.scheduleResult = null;
  $$('.preset-card').forEach((card) => card.classList.remove('active'));
  updateUI();
}

// === UI Updates ===
function updateUI() {
  updateMedCount();
  renderSelectedMeds();
  runAnalysis();
  state.scheduleResult = state.selectedMeds.length ? generateSchedule(state.selectedMeds) : null;
  syncPresetIndicator();
  renderOverview();
  renderSchedule();
  updateScheduleButton();
}

function syncPresetIndicator() {
  const selected = [...state.selectedMeds].sort().join('|');
  let matched = null;
  for (const preset of PATIENT_PRESETS) {
    if ([...preset.medications].sort().join('|') === selected) {
      matched = preset.id;
      break;
    }
  }
  state.activePreset = matched;
  $$('.preset-card').forEach((card) => {
    const id = card.id.replace('preset-', '');
    card.classList.toggle('active', id === matched);
  });
}

function updateMedCount() {
  const count = state.selectedMeds.length;
  $('#med-count').textContent = count;
  $('#clear-all-btn').style.display = count > 0 ? 'block' : 'none';
}

function renderSelectedMeds() {
  const container = $('#selected-meds');

  if (state.selectedMeds.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <p>No medications selected.</p>
        <p class="text-sm">Search above or load a preset to begin.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = state.selectedMeds.map((medId) => {
    const med = getMedication(medId);
    if (!med) return '';
    return `
      <div class="med-chip">
        <div class="med-chip-info">
          <div class="med-chip-name">${escapeHtml(med.name)}${med.isCustom ? ' <span class="med-chip-custom-badge">Custom</span>' : ''}</div>
          <div class="med-chip-class">${escapeHtml(med.drugClass)}</div>
          <div class="med-chip-dose">${escapeHtml(med.typicalDose)} &bull; ${med.dosesPerDay}x/day</div>
        </div>
        <button class="med-chip-remove" data-med-id="${escapeHtml(med.id)}" aria-label="Remove ${escapeHtml(med.name)}">&times;</button>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.med-chip-remove').forEach((btn) => {
    btn.addEventListener('click', () => removeMedication(btn.dataset.medId));
  });
}

function updateScheduleButton() {
  const btn = $('#generate-schedule-btn');
  btn.disabled = state.selectedMeds.length < 1;
}

// === Analysis ===
function runAnalysis() {
  state.analysisResult = state.selectedMeds.length ? analyzeInteractions(state.selectedMeds) : null;
  renderInteractions();
  renderNetwork();
  renderRisk();

  // Update tab badge (always reset so stale counts never survive a clear)
  const total = state.analysisResult?.summary.total ?? 0;
  const badge = $('#interaction-badge');
  badge.textContent = total;
  badge.style.display = total > 0 ? 'inline-flex' : 'none';
}

function renderInteractions() {
  const container = $('#interaction-results');

  if (!state.analysisResult || state.selectedMeds.length < 2) {
    container.innerHTML = `
      <div class="empty-state empty-state-lg">
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-muted)" stroke-width="1.5">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
          <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
        </svg>
        <h3>${state.selectedMeds.length === 0 ? 'No Medications Selected' : 'Add More Medications'}</h3>
        <p>${state.selectedMeds.length === 0 ? 'Add medications or load a patient preset to see interaction analysis.' : 'Add at least 2 medications to see interaction analysis.'}</p>
      </div>
    `;
    return;
  }

  const result = state.analysisResult;
  const { summary, interactions, duplicates, cypInteractions } = result;

  let html = '';

  // Summary cards
  html += `
    <div class="interaction-summary">
      <div class="summary-card summary-card-major">
        <div class="summary-count">${summary.major}</div>
        <div class="summary-label">Major</div>
      </div>
      <div class="summary-card summary-card-moderate">
        <div class="summary-count">${summary.moderate}</div>
        <div class="summary-label">Moderate</div>
      </div>
      <div class="summary-card summary-card-minor">
        <div class="summary-count">${summary.minor}</div>
        <div class="summary-label">Minor</div>
      </div>
    </div>
  `;

  if (summary.total === 0) {
    html += `
      <div class="empty-state">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--color-success)" stroke-width="1.5">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
          <polyline points="22 4 12 14.01 9 11.01"/>
        </svg>
        <h3>No adverse matches in the available rules</h3>
        <p>${summary.beneficial > 0 ? 'No harmful interactions detected. Beneficial combinations are noted below.' : 'No interactions found between the selected medications in our database.'}</p>
      </div>
    `;
  }

  // Rule-based interactions
  if (interactions.length > 0) {
    const sorted = [...interactions].sort(
      (a, b) => SEVERITY_SCORE[b.severity] - SEVERITY_SCORE[a.severity]
    );

    html += '<h3 class="result-section-title">Pairwise Interactions</h3>';
    for (const interaction of sorted) {
      html += renderInteractionCard(interaction);
    }
  }

  // Duplicate therapy
  if (duplicates.length > 0) {
    html += '<h3 class="result-section-title">Duplicate Therapy</h3>';
    for (const dup of duplicates) {
      html += renderInteractionCard({
        drugAName: dup.drugAName,
        drugBName: dup.drugBName,
        severity: dup.severity,
        mechanism: dup.mechanism,
        action: dup.action,
        tags: [dup.type === 'same_class' ? 'duplicate' : 'overlap'],
        references: dup.references,
      });
    }
  }

  // CYP interactions
  if (cypInteractions.length > 0) {
    html += '<h3 class="result-section-title">CYP450 Enzyme Interactions</h3>';
    for (const cyp of cypInteractions) {
      html += renderInteractionCard({
        drugAName: cyp.inhibitorName || cyp.inducerName,
        drugBName: cyp.substrateName,
        severity: cyp.severity,
        mechanism: cyp.mechanism,
        action: cyp.action,
        tags: ['cyp', cyp.enzyme],
        references: cyp.references,
      });
    }
  }

  container.innerHTML = html;
}

function renderInteractionCard(interaction) {
  const isBeneficial =
    interaction.severity === SEVERITY.NONE ||
    (interaction.tags && interaction.tags.includes('beneficial'));
  const severityClass = isBeneficial ? 'none' : interaction.severity.toLowerCase();
  const badgeLabel = isBeneficial ? 'Beneficial / No Interaction Concern' : interaction.severity;
  const tags = (interaction.tags || []).map((t) => `<span class="interaction-tag">${escapeHtml(t)}</span>`).join('');
  const refs = (interaction.references || []).map((r) => escapeHtml(r)).join('; ');

  const actionIcon = isBeneficial
    ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
      </svg>`
    : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>
      </svg>`;
  const actionHeading = isBeneficial ? 'Clinical note:' : 'Ask your pharmacist:';

  return `
    <div class="interaction-card severity-${severityClass}${isBeneficial ? ' severity-beneficial' : ''}">
      <div class="interaction-header">
        <div class="interaction-drugs">
          ${escapeHtml(interaction.drugAName)}<span class="drug-sep">+</span>${escapeHtml(interaction.drugBName)}
        </div>
        <span class="severity-badge ${severityClass}">${escapeHtml(badgeLabel)}</span>
      </div>
      <div class="interaction-mechanism">${escapeHtml(interaction.mechanism)}</div>
      <div class="interaction-action${isBeneficial ? ' interaction-action-beneficial' : ''}">
        ${actionIcon}
        <div><strong>${actionHeading}</strong> ${escapeHtml(interaction.action)}</div>
      </div>
      ${refs ? `<div class="interaction-refs"><strong>Sources:</strong> ${refs}</div>` : ''}
      ${tags ? `<div class="interaction-tags">${tags}</div>` : ''}
    </div>
  `;
}

// === Network Diagram ===
function renderNetwork() {
  const container = $('#network-diagram');

  if (!state.analysisResult || state.selectedMeds.length < 2) {
    container.innerHTML = `
      <div class="empty-state">
        <p>Add 2+ medications to see the CYP450 interaction network.</p>
      </div>
    `;
    return;
  }

  const drugs = state.selectedMeds.map((id) => getMedication(id)).filter(Boolean);
  const result = state.analysisResult;

  // Build SVG network
  const width = 800;
  const height = 500;
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.min(width, height) * 0.35;

  // Position drugs in a circle
  const nodes = drugs.map((drug, i) => {
    const angle = (2 * Math.PI * i) / drugs.length - Math.PI / 2;
    return {
      id: drug.id,
      name: drug.name,
      x: centerX + radius * Math.cos(angle),
      y: centerY + radius * Math.sin(angle),
      drug,
    };
  });

  // Build edges from pairwise rule interactions
  const edges = [];
  for (const interaction of result.interactions) {
    const source = nodes.find((n) => n.id === interaction.drugA);
    const target = nodes.find((n) => n.id === interaction.drugB);
    if (source && target) {
      edges.push({
        source,
        target,
        severity: interaction.severity,
        mechanism: interaction.mechanism,
        edgeType: 'rule',
      });
    }
  }

  // Build edges from CYP450 enzyme interactions
  for (const cyp of result.cypInteractions) {
    const sourceId = cyp.inhibitor || cyp.inducer;
    const source = nodes.find((n) => n.id === sourceId);
    const target = nodes.find((n) => n.id === cyp.substrate);
    if (source && target) {
      edges.push({
        source,
        target,
        severity: cyp.severity,
        mechanism: cyp.mechanism,
        edgeType: 'cyp',
        enzyme: cyp.enzyme,
      });
    }
  }

  // Determine node colors based on CYP roles (array-based)
  function getNodeColor(drug) {
    const allRoles = Object.values(drug.cypRoles).flat();
    if (allRoles.includes('inhibitor')) return '#ef4444';
    if (allRoles.includes('inducer')) return '#f59e0b';
    if (allRoles.includes('substrate')) return '#3b82f6';
    return '#9ca3af';
  }

  function getEdgeColor(severity) {
    if (severity === SEVERITY.MAJOR) return 'var(--color-major)';
    if (severity === SEVERITY.MODERATE) return 'var(--color-moderate)';
    return 'var(--color-minor)';
  }

  function getEdgeWidth(severity) {
    if (severity === SEVERITY.MAJOR) return 3;
    if (severity === SEVERITY.MODERATE) return 2;
    return 1;
  }

  let svg = `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">`;

  // Draw edges
  for (const edge of edges) {
    const isCyp = edge.edgeType === 'cyp';
    const dashArray = isCyp ? ' stroke-dasharray="6,3"' : '';
    const titleText = isCyp
      ? `${edge.source.name} --[${edge.enzyme}]--> ${edge.target.name}: ${edge.severity} (CYP450)`
      : `${edge.source.name} + ${edge.target.name}: ${edge.severity}`;
    svg += `<line 
      x1="${edge.source.x}" y1="${edge.source.y}" 
      x2="${edge.target.x}" y2="${edge.target.y}"
      stroke="${getEdgeColor(edge.severity)}" 
      stroke-width="${getEdgeWidth(edge.severity)}"
      stroke-opacity="0.6"${dashArray}
    >
      <title>${escapeHtml(titleText)}. ${escapeHtml(edge.mechanism)}</title>
    </line>`;

    // Add enzyme label at midpoint for CYP edges
    if (isCyp && edge.enzyme) {
      const midX = (edge.source.x + edge.target.x) / 2;
      const midY = (edge.source.y + edge.target.y) / 2;
      svg += `<text x="${midX}" y="${midY - 4}" text-anchor="middle" font-size="9" font-weight="600" fill="var(--color-text-muted)" opacity="0.8">${escapeHtml(edge.enzyme)}</text>`;
    }
  }

  // Draw nodes
  for (const node of nodes) {
    const color = getNodeColor(node.drug);
    // Build enzyme role badges
    const enzymeBadges = [];
    for (const [enzyme, roles] of Object.entries(node.drug.cypRoles)) {
      for (const role of roles) {
        const shortEnzyme = enzyme.replace('CYP', '');
        const roleInitial = role === 'inhibitor' ? 'I' : role === 'inducer' ? 'D' : 'S';
        enzymeBadges.push(`${shortEnzyme}${roleInitial}`);
      }
    }
    const badgeText = enzymeBadges.length > 0 ? enzymeBadges.join(' ') : '';
    svg += `
      <g class="network-node">
        <circle cx="${node.x}" cy="${node.y}" r="28" fill="${color}" fill-opacity="0.15" stroke="${color}" stroke-width="2"/>
        <text x="${node.x}" y="${node.y + 4}" text-anchor="middle" font-size="11" font-weight="600" fill="var(--color-text)">${escapeHtml(truncateName(node.name, 10))}</text>
        ${badgeText ? `<text x="${node.x}" y="${node.y + 40}" text-anchor="middle" font-size="8" fill="var(--color-text-muted)">${escapeHtml(badgeText)}</text>` : ''}
        <title>${escapeHtml(node.name)} (${escapeHtml(node.drug.drugClass)})${badgeText ? ' - CYP: ' + escapeHtml(badgeText) : ''}</title>
      </g>
    `;
  }

  // Center label
  svg += `
    <text x="${centerX}" y="${centerY - 10}" text-anchor="middle" font-size="14" font-weight="700" fill="var(--color-text-muted)">CYP450</text>
    <text x="${centerX}" y="${centerY + 8}" text-anchor="middle" font-size="11" fill="var(--color-text-muted)">Interaction Network</text>
  `;

  svg += '</svg>';

  container.innerHTML = svg;
}

function truncateName(name, maxLen) {
  if (name.length <= maxLen) return name;
  return name.substring(0, maxLen - 1) + '.';
}

// === Risk Summary ===
function renderRisk() {
  const container = $('#risk-results');

  if (!state.analysisResult || state.selectedMeds.length === 0) {
    container.innerHTML = `
      <div class="empty-state empty-state-lg">
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-muted)" stroke-width="1.5">
          <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
        </svg>
        <h3>No Risk Data</h3>
        <p>Add medications to see cumulative risk analysis.</p>
      </div>
    `;
    return;
  }

  const risk = state.analysisResult.cumulativeRisk;
  const heuristicLabel = risk.heuristicLabel || 'Educational Heuristic Burden Index (not a validated clinical risk score)';

  let html = `
    <div class="heuristic-notice" role="note">
      <strong>${escapeHtml(heuristicLabel)}.</strong>
      Values below sum curated educational drug weights (0 to 3 per medication) to highlight overlapping risk domains and are not a substitute for validated clinical scoring tools.
    </div>
    <div class="risk-gauges">
  `;

  html += renderRiskGauge('QT Prolongation Burden', risk.qt);
  html += renderRiskGauge('Bleeding Risk Burden', risk.bleeding);
  html += renderRiskGauge('Serotonergic Load Burden', risk.serotonergic);

  html += '</div>';

  // Risk explanation
  html += `
    <div class="result-section-title">Understanding Your Risk Profile</div>
    <div class="interaction-card">
      <div class="interaction-mechanism">
        <p><strong>QT Prolongation:</strong> Certain medications can affect the heart's electrical cycle, potentially causing dangerous arrhythmias. Risk increases when multiple QT-prolonging drugs are combined.</p>
        <p style="margin-top: 8px;"><strong>Bleeding Risk:</strong> Anticoagulants, antiplatelets, NSAIDs, and SSRIs can all increase bleeding risk. Combined use has additive effects.</p>
        <p style="margin-top: 8px;"><strong>Serotonergic Load:</strong> Multiple serotonergic medications can cause serotonin syndrome, a potentially life-threatening condition with symptoms including agitation, confusion, rapid heart rate, and muscle rigidity.</p>
      </div>
    </div>
  `;

  container.innerHTML = html;
}

function renderRiskGauge(title, riskData) {
  const level = riskData.level;
  const score = riskData.score;
  const maxScore = 9; // Approximate max for bar scaling
  const percentage = Math.min(100, (score / maxScore) * 100);

  const drugList = riskData.drugs.length > 0
    ? `<div class="risk-drug-list">
        ${riskData.drugs.map((d) => `
          <div class="risk-drug-item">
            <span class="risk-drug-name">${escapeHtml(d.name)}</span>
            <span class="risk-drug-score">+${d.risk || d.load}</span>
          </div>
        `).join('')}
      </div>`
    : '<p class="text-sm text-muted" style="margin-top: 8px;">No contributing medications</p>';

  return `
    <div class="risk-gauge">
      <div class="risk-gauge-title">${escapeHtml(title)}</div>
      <div class="risk-gauge-value risk-${level}">${score}</div>
      <div class="risk-gauge-label risk-${level}">${level} burden</div>
      <div class="risk-gauge-bar">
        <div class="risk-gauge-bar-fill risk-${level}" style="width: ${percentage}%"></div>
      </div>
      ${drugList}
    </div>
  `;
}


// === Caregiver Overview ===
function spacingPillsForEntry(entry, conflicts) {
  const pills = [];
  for (const c of conflicts) {
    let other = null;
    let before = 0;
    let after = 0;
    if (c.drugA === entry.drugId) {
      other = c.drugBName;
      before = c.minHoursBefore;
      after = c.minHoursAfter;
    } else if (c.drugB === entry.drugId) {
      other = c.drugAName;
      before = c.minHoursAfter;
      after = c.minHoursBefore;
    } else {
      continue;
    }
    if (getMedication(c.drugA).drugClass === 'Proton Pump Inhibitor' ||
        getMedication(c.drugB).drugClass === 'Proton Pump Inhibitor') {
      pills.push(`ask about monitoring with ${other}`);
      continue;
    }
    const text =
      before === after
        ? `space at least ${before}h from ${other}`
        : `at least ${before}h before or ${after}h after ${other}`;
    pills.push(text);
  }
  return pills;
}

function renderOverview() {
  const container = $('#overview');
  if (!container) return;

  if (!state.analysisResult || state.selectedMeds.length === 0) {
    container.innerHTML = '';
    container.style.display = 'none';
    return;
  }
  container.style.display = 'block';

  const analysis = state.analysisResult;
  const schedule = state.scheduleResult;
  const alert = topAlert(analysis, schedule);
  const summary = analysis.summary;

  let html = '<div class="overview-inner">';

  html += `
    <div class="overview-topline">
      <h2 class="overview-title">${state.activePreset ? `Example: ${escapeHtml(getPreset(state.activePreset).name)}` : 'Medication Overview'}</h2>
      <div class="overview-actions">
        <button type="button" class="btn btn-secondary btn-sm" id="overview-edit-btn">Edit medications</button>
        <button type="button" class="btn btn-secondary btn-sm" id="overview-presets-btn">Presets</button>
        <button type="button" class="btn btn-danger btn-sm" id="overview-clear-btn">Clear all</button>
      </div>
    </div>
  `;

  if (alert) {
    const severityClass = alert.pair.severity.toLowerCase();
    const spacingBadge = alert.timing
      ? '<span class="overview-spacing-badge spacing-yes">Spacing can help</span>'
      : '<span class="overview-spacing-badge spacing-no">Clinician review: spacing cannot resolve this</span>';
    html += `
      <div class="overview-alert overview-alert-${escapeHtml(severityClass)}">
        <p class="overview-sentence">${escapeHtml(alert.sentence)}</p>
        ${spacingBadge}
      </div>
    `;
  } else {
    html += `
      <div class="overview-alert overview-alert-none">
        <p class="overview-sentence">No adverse matches in the available rules.</p>
        <span class="overview-spacing-badge spacing-review">Not a guarantee of safety. Confirm with a pharmacist.</span>
      </div>
    `;
  }

  const timingCount = schedule ? schedule.conflicts.length : 0;
  html += `
    <div class="overview-stats" role="group" aria-label="Interaction totals">
      <button type="button" class="overview-stat overview-stat-major" data-jump="interactions">
        <span class="overview-stat-count">${summary.major}</span><span class="overview-stat-label">Major</span>
      </button>
      <button type="button" class="overview-stat overview-stat-moderate" data-jump="interactions">
        <span class="overview-stat-count">${summary.moderate}</span><span class="overview-stat-label">Moderate</span>
      </button>
      <button type="button" class="overview-stat overview-stat-minor" data-jump="interactions">
        <span class="overview-stat-count">${summary.minor}</span><span class="overview-stat-label">Minor</span>
      </button>
      <button type="button" class="overview-stat overview-stat-timing" data-jump="schedule">
        <span class="overview-stat-count">${timingCount}</span><span class="overview-stat-label">Spacing</span>
      </button>
    </div>
  `;

  if (schedule) {
    for (const note of schedule.reviewNotes) {
      html += `<p class="overview-clinician-note">${escapeHtml(note)}</p>`;
    }
    html += `
      <h3 class="overview-schedule-title">Day's Medication Schedule</h3>
      <p class="overview-example-note">Example schedule only. Not a prescription. Confirm every dose time with a pharmacist.</p>
    `;

    const majorNonTiming = schedule.nonTimingMajorInteractions || [];
    if (majorNonTiming.length > 0 || !schedule.timingResolved) {
      const bits = schedule.unscheduledDoses.map((d) => `unscheduled dose of ${d.drugName} ${d.dose}`);
      if (majorNonTiming.length > 0) {
        bits.push(`${majorNonTiming.length} major interaction${majorNonTiming.length === 1 ? '' : 's'} cannot be resolved by spacing`);
      }
      if (schedule.unresolvedConflicts.length > 0) {
        bits.push(`${schedule.unresolvedConflicts.length} spacing conflict${schedule.unresolvedConflicts.length === 1 ? '' : 's'} could not be resolved`);
      }
      html += `
        <p class="overview-clinician-note" role="alert">Clinician review needed before use: ${escapeHtml(bits.join('; '))}.</p>
      `;
    }

    const columns = [
      { name: 'Morning', test: (h) => h < 12 },
      { name: 'Midday', test: (h) => h >= 12 && h < 17 },
      { name: 'Evening', test: (h) => h >= 17 && h < 21 },
      { name: 'Bedtime', test: (h) => h >= 21 },
    ];

    html += `<button class="btn btn-secondary btn-sm" id="overview-day-toggle" aria-expanded="false" aria-controls="overview-day">Show daily doses</button>
      <div class="overview-grid" id="overview-day">`;
    for (const col of columns) {
      const entries = schedule.schedule.filter((e) => col.test(e.hour));
      html += `
        <div class="overview-col">
          <div class="overview-col-head">${col.name}</div>
          ${entries.length === 0 ? '<div class="overview-col-empty">No doses</div>' : entries.map((entry) => {
            const pills = spacingPillsForEntry(entry, schedule.conflicts);
            return `
              <div class="overview-dose">
                <div class="overview-dose-time">${escapeHtml(entry.timeLabel)}</div>
                <div class="overview-dose-name">${escapeHtml(entry.drugName)}</div>
                <div class="overview-dose-detail">${escapeHtml(entry.dose)}</div>
                ${pills.map((t) => `<span class="overview-spacing-pill">${escapeHtml(t)}</span>`).join('')}
              </div>
            `;
          }).join('')}
        </div>
      `;
    }
    html += '</div>';
  }

  html += '</div>';
  container.innerHTML = html;
}

// === Tabs ===
function switchTab(tabId) {
  state.activeTab = tabId;

  $$('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });

  $$('.tab-pane').forEach((pane) => {
    pane.classList.toggle('active', pane.id === `pane-${tabId}`);
  });

  // Re-render schedule if switching to it
  if (tabId === 'schedule' && state.scheduleResult) {
    renderSchedule();
  }
}

// === Schedule ===
function handleGenerateSchedule() {
  if (state.selectedMeds.length === 0) return;

  state.scheduleResult = generateSchedule(state.selectedMeds);
  renderSchedule();
  switchTab('schedule');

  if (state.scheduleResult.success) {
    showToast('Example timing complete. Review the findings.', 'success');
  } else if (
    state.scheduleResult.timingResolved &&
    state.scheduleResult.nonTimingMajorInteractions &&
    state.scheduleResult.nonTimingMajorInteractions.length > 0
  ) {
    showToast('Schedule timed, but major non-timing warnings require clinician review', 'warning');
  } else {
    showToast('Schedule generated with unresolved conflicts', 'error');
  }
}

function renderSchedule() {
  const container = $('#schedule-results');
  const exportButtons = $('#export-buttons');

  if (!state.scheduleResult) {
    container.innerHTML = `
      <div class="empty-state empty-state-lg">
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-muted)" stroke-width="1.5">
          <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
        </svg>
        <h3>No Schedule Generated</h3>
        <p>Add medications and click "Generate Schedule" to create a 24-hour timeline for pharmacist review.</p>
      </div>
    `;
    exportButtons.style.display = 'none';
    return;
  }

  const result = state.scheduleResult;
  exportButtons.style.display = 'flex';

  let html = '';

  $('#export-csv-btn').textContent = result.timingResolved ? 'CSV' : 'Review CSV';
  const { moderate, minor } = result.warningCounts;
  html += `
    <div class="schedule-status-badge schedule-status-${result.timingResolved ? 'timed' : 'error'}" role="status">
      ${result.timingResolved ? 'Example timing complete' : 'Incomplete timing. Review only.'}
      <p>Review ${moderate} moderate and ${minor} minor findings with a pharmacist.</p>
      ${result.reviewNotes.map((note) => `<p>${escapeHtml(note)}</p>`).join('')}
    </div>
  `;
  if (result.unscheduledDoses.length) {
    html += `<div class="schedule-conflict-warning" role="alert"><h4>Unscheduled doses</h4>
      <ul>${result.unscheduledDoses.map((d) =>
        `<li>${escapeHtml(d.drugName)} ${escapeHtml(d.dose)}. ${escapeHtml(d.reason)}</li>`
      ).join('')}</ul></div>`;
  }

  // Non-timing MAJOR interaction alert banner (cannot be resolved by spacing)
  if (result.nonTimingMajorInteractions && result.nonTimingMajorInteractions.length > 0) {
    html += `
      <div class="schedule-major-alert" role="alert">
        <h4>Active Major Interactions Cannot Be Resolved by Spacing</h4>
        <p>${escapeHtml(result.nonTimingWarning || NON_TIMING_WARNING_TEXT)}</p>
        <ul>
          ${result.nonTimingMajorInteractions.map((item) => `
            <li><strong>${escapeHtml(item.drugAName || item.inhibitorName || item.inducerName)}</strong> + <strong>${escapeHtml(item.drugBName || item.substrateName)}</strong>: ${escapeHtml(item.mechanism)}</li>
          `).join('')}
        </ul>
      </div>
    `;
  }

  // Unresolved conflicts warning
  if (result.unresolvedConflicts.length > 0) {
    html += `
      <div class="schedule-conflict-warning">
        <h4>Unresolved Timing Conflicts</h4>
        <p>Ask a pharmacist to review these incomplete pairs.</p>
        <ul>
          ${result.unresolvedConflicts.map((c) => {
            const spacingNote =
              c.minHoursBefore !== undefined &&
              c.minHoursAfter !== undefined &&
              c.minHoursBefore !== c.minHoursAfter
                ? `${c.minHoursBefore}h before or ${c.minHoursAfter}h after`
                : `minimum ${c.minSpacing}h spacing`;
            return `<li><strong>${escapeHtml(c.drugAName)}</strong> + <strong>${escapeHtml(c.drugBName)}</strong>: ${escapeHtml(c.mechanism)} (${spacingNote})</li>`;
          }).join('')}
        </ul>
      </div>
    `;
  }

  // SVG Timeline
  html += `<div class="schedule-timeline" role="region" aria-label="Dose timeline" tabindex="0">${renderScheduleTimeline(result)}</div>`;

  // Schedule list grouped by hour
  html += '<div class="schedule-list">';

  const grouped = {};
  for (const entry of result.schedule) {
    if (!grouped[entry.hour]) grouped[entry.hour] = [];
    grouped[entry.hour].push(entry);
  }

  for (const hour of Object.keys(grouped).sort((a, b) => Number(a) - Number(b))) {
    const entries = grouped[hour];
    html += `
      <div class="schedule-hour-group">
        <div class="schedule-hour-label">${formatHour(Number(hour))}</div>
        <div class="schedule-hour-items">
          ${entries.map((entry) => {
            const color = getDrugColor(entry.drugId);
            return `
              <div class="schedule-item">
                <div class="schedule-item-dot" style="background: ${color}"></div>
                <div class="schedule-item-info">
                  <div class="schedule-item-name">${escapeHtml(entry.drugName)} <span class="text-muted" style="font-weight: 400;">${escapeHtml(entry.dose)}</span></div>
                  ${entry.instructions.length > 0 ? `
                    <ul class="schedule-item-instructions">
                      ${entry.instructions.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}
                    </ul>
                  ` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  html += '</div>';

  // Summary stats
  html += `
    <div class="interaction-summary" style="margin-top: 20px;">
      <div class="summary-card">
        <div class="summary-count" style="color: var(--color-primary);">${result.drugCount}</div>
        <div class="summary-label">Medications</div>
      </div>
      <div class="summary-card">
        <div class="summary-count" style="color: var(--color-primary);">${result.totalDoses}</div>
        <div class="summary-label">Daily Doses</div>
      </div>
      <div class="summary-card">
        <div class="summary-count" style="color: ${result.unresolvedConflicts.length > 0 ? 'var(--color-warning)' : 'var(--color-success)'};">${result.conflicts.length - result.unresolvedConflicts.length}/${result.conflicts.length}</div>
        <div class="summary-label">Spacing checks met</div>
      </div>
    </div>
  `;

  container.innerHTML = html;
}

function renderScheduleTimeline(result) {
  const width = 800;
  const height = 120;
  const padding = 108;
  const timelineWidth = width - padding - 30;

  // Map hours 0-24 to x positions
  function hourToX(hour) {
    return padding + (hour / 24) * timelineWidth;
  }

  // Meal markers
  const mealColors = ['#f39c12', '#e67e22', '#d35400'];

  // Group by drug for lane assignment
  const drugLanes = {};
  let laneIndex = 0;
  for (const entry of result.schedule) {
    if (drugLanes[entry.drugId] === undefined) {
      drugLanes[entry.drugId] = laneIndex++;
    }
  }

  const laneHeight = 8;
  const maxLanes = Object.keys(drugLanes).length;
  const svgHeight = Math.max(height, 115 + maxLanes * (laneHeight + 6));

  let svg = `<svg viewBox="0 0 ${width} ${svgHeight}" xmlns="http://www.w3.org/2000/svg" style="margin-bottom: 16px;">`;

  // Background bar
  svg += `<rect x="${padding}" y="45" width="${timelineWidth}" height="30" rx="4" fill="var(--color-surface-hover)"/>`;

  // Hour markers
  for (let h = 0; h <= 24; h += 4) {
    const x = hourToX(h);
    const label = h === 0 ? '12AM' : h === 12 ? '12PM' : h === 24 ? '12AM' : h > 12 ? `${h - 12}PM` : `${h}AM`;
    svg += `<line x1="${x}" y1="40" x2="${x}" y2="80" stroke="var(--color-border)" stroke-width="1"/>`;
    svg += `<text x="${x}" y="95" text-anchor="middle" font-size="12" fill="var(--color-text-muted)">${label}</text>`;
  }

  // Meal markers
  for (const [index, meal] of result.meals.entries()) {
    const x = hourToX(meal.hour);
    svg += `<line x1="${x}" y1="45" x2="${x}" y2="75" stroke="${mealColors[index % mealColors.length]}" stroke-width="2" stroke-dasharray="3,2"/>`;
    svg += `<text x="${x}" y="35" text-anchor="middle" font-size="13" fill="var(--color-text)">${escapeHtml(meal.name)}</text>`;
  }

  // Drug lanes
  const laneStartY = 110;
  for (const [drugId, lane] of Object.entries(drugLanes)) {
    const drug = getMedication(drugId);
    const y = laneStartY + lane * (laneHeight + 6);
    const color = getDrugColor(drugId);

    // Lane label
    svg += `<text x="${padding - 8}" y="${y + laneHeight / 2 + 3}" text-anchor="end" font-size="12" font-weight="600" fill="var(--color-text-secondary)">${escapeHtml(truncateName(drug ? drug.name : drugId, 12))}</text>`;

    // Lane background
    svg += `<rect x="${padding}" y="${y}" width="${timelineWidth}" height="${laneHeight}" rx="2" fill="var(--color-surface-hover)" opacity="0.5"/>`;

    // Dose markers
    const entries = result.schedule.filter((e) => e.drugId === drugId);
    for (const entry of entries) {
      const x = hourToX(entry.hour);
      svg += `<circle cx="${x}" cy="${y + laneHeight / 2}" r="5" fill="${color}" stroke="white" stroke-width="1.5">`;
      svg += `<title>${escapeHtml(entry.drugName)} ${escapeHtml(entry.dose)} at ${escapeHtml(entry.timeLabel)}</title>`;
      svg += `</circle>`;
    }
  }

  svg += '</svg>';
  return svg;
}

// === Export Functions ===
function exportCSV() {
  if (!state.scheduleResult) return;
  const csv = scheduleToCSV(state.scheduleResult);
  downloadFile(csv, state.scheduleResult.timingResolved ? 'rxcheck-schedule.csv' : 'rxcheck-review.csv', 'text/csv');
  showToast('CSV downloaded', 'success');
}

function exportJSON() {
  if (!state.scheduleResult) return;
  const json = scheduleToJSON(state.scheduleResult);
  downloadFile(json, 'rxcheck-schedule.json', 'application/json');
  showToast('JSON downloaded', 'success');
}

function exportPrint() {
  if (!state.scheduleResult) return;
  const preset = state.activePreset ? getPreset(state.activePreset) : null;
  const html = scheduleToPrintableHTML(state.scheduleResult, preset ? preset.name : '');

  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 250);
  } else {
    // Fallback: download as HTML file
    downloadFile(html, 'rxcheck-caregiver-sheet.html', 'text/html');
    showToast('Caregiver sheet downloaded', 'success');
  }
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// === Guided Demo ===
function startDemo() {
  state.demoActive = true;
  state.demoStep = 0;
  $('#demo-modal').style.display = 'flex';
  renderDemoStep();
}

function endDemo() {
  state.demoActive = false;
  $('#demo-modal').style.display = 'none';
}

function nextDemoStep() {
  if (state.demoStep < GUIDED_DEMO_STEPS.length - 1) {
    state.demoStep++;
    renderDemoStep();
  } else {
    endDemo();
    showToast('Demo complete! Explore RxCheck on your own.', 'success');
  }
}

function prevDemoStep() {
  if (state.demoStep > 0) {
    state.demoStep--;
    renderDemoStep();
  }
}

function renderDemoStep() {
  const step = GUIDED_DEMO_STEPS[state.demoStep];

  if (state.activePreset !== step.presetId) loadPreset(step.presetId, false);
  switchTab(step.tabId);
  $('#demo-step-title').textContent = step.title;
  $('#demo-step-counter').textContent = `Step ${step.step} of ${GUIDED_DEMO_STEPS.length}`;
  $('#demo-description').textContent = step.description;
  $('#demo-progress-bar').style.width = `${((step.step) / GUIDED_DEMO_STEPS.length) * 100}%`;

  $('#demo-prev').disabled = state.demoStep === 0;
  $('#demo-next').textContent = state.demoStep === GUIDED_DEMO_STEPS.length - 1 ? 'Finish' : 'Next';
  $('#demo-modal').scrollIntoView({ block: 'start' });
}

// === Toast ===
function showToast(message, type = '') {
  const container = $('#toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type ? `toast-${type}` : ''}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// === Start ===
init();
