// Shared accessible UI helpers & icons (no colour-only meaning, 48px+ targets)
import { t } from '../locales/index.js';
import { addWorkingDays } from '../config/rules.config.js';

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function doorSvg(open = true, cls = '') {
  if (!open) {
    return `<svg class="${cls}" width="72" height="72" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="16" y="10" width="32" height="44" rx="2" fill="var(--surface-subtle)" stroke="var(--accent)" stroke-width="2"/>
      <circle cx="41" cy="33" r="2" fill="var(--accent)"/>
      <path d="M10 54h44" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  }
  return `<svg class="${cls}" width="88" height="88" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <path d="M16 54V12a2 2 0 0 1 2-2h28a2 2 0 0 1 2 2v42" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"/>
    <path d="M18 10l17 4.5v39.5l-17-4.5V10z" fill="var(--accent-tint)" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="31" cy="33" r="2" fill="var(--accent)"/>
    <path d="M10 54h44" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

export function logoSvg() {
  return `<svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <path d="M16 54V12a2 2 0 0 1 2-2h28a2 2 0 0 1 2 2v42" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/>
    <path d="M18 10l17 4.5v39.5l-17-4.5V10z" fill="var(--accent-tint)" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="31" cy="33" r="2.2" fill="var(--accent)"/>
    <path d="M10 54h44" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}

export function iconCheck() {
  return `<svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export function iconAlert() {
  return `<svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 3L2 17h16L10 3z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 8v4m0 2.5h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
}

export function iconClock() {
  return `<svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="7.5" stroke="currentColor" stroke-width="1.8"/><path d="M10 6v4.5l3 1.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
}

export function priorityPill(priority) {
  const map = {
    '1-Critical': { cls: 'prio-critical', icon: iconAlert() },
    '2-High':     { cls: 'prio-high',     icon: iconAlert() },
    '3-Moderate': { cls: 'prio-moderate', icon: iconClock() },
    '4-Low':      { cls: 'prio-low',      icon: iconCheck() },
  };
  const cfg = map[priority] || map['4-Low'];
  return `<span class="pill ${cfg.cls}">${cfg.icon}<span>${esc(priority)}</span></span>`;
}

export function statusPill(status, labelOverride = null) {
  const map = {
    Received:     'pill-info',
    Assigned:     'pill-info',
    'In touch':   'pill-warning',
    'In progress':'pill-warning',
    Resolved:     'pill-success',
    Closed:       'pill-neutral',
  };
  const cls = map[status] || 'pill-neutral';
  const text = labelOverride || status;
  return `<span class="pill ${cls}">${status === 'Resolved' || status === 'Closed' ? iconCheck() : iconClock()}<span>${esc(text)}</span></span>`;
}

// Formats a realistic working-day slot date (skipping weekends & holidays like 25 Dec)
export function formatSlotDate(workingDaysAhead, timeText = '') {
  const d = addWorkingDays(new Date(), Number(workingDaysAhead || 0));
  const now = new Date();
  const isSameDay = d.toDateString() === now.toDateString();
  const str = isSameDay
    ? (t('brand.today') || 'Today')
    : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return timeText ? `${str}, ${timeText}` : str;
}

export function initials(name) {
  return String(name || 'OD')
    .replace(/^(Dr|Nurse)\s+/i, '')
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function showToast(message, { undoLabel = null, onUndo = null, duration = 4000 } = {}) {
  const el = document.getElementById('app-toast');
  if (!el) return;
  el.innerHTML = `<span>${esc(message)}</span>${undoLabel ? `<button type="button" class="btn-text" id="toast-undo" style="min-height:32px;padding:2px 8px;">${esc(undoLabel)}</button>` : ''}`;
  el.classList.add('show');
  if (undoLabel && onUndo) {
    const btn = document.getElementById('toast-undo');
    btn?.addEventListener('click', () => {
      el.classList.remove('show');
      onUndo();
    }, { once: true });
  }
  clearTimeout(window.__odToastTimer);
  window.__odToastTimer = setTimeout(() => el.classList.remove('show'), duration);
}
