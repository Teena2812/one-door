// Shared accessible UI helpers, 12-team visual identity (colour + line icon), and presentation visuals
import { t, getLang } from '../locales/index.js';
import { SERVICE_DIRECTORY, addWorkingDays } from '../config/rules.config.js';

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function translateTeamName(teamName) {
  const translated = t(`teams.${teamName}`);
  return typeof translated === 'string' ? translated : teamName;
}

export function getTeamMeta(teamName) {
  return SERVICE_DIRECTORY.find((d) => d.name === teamName) || {
    name: teamName,
    color: '#0E5A58',
    bg: '#E3F0EE',
    icon: 'compass',
  };
}

export function lineIcon(key, size = 18) {
  const s = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
  const icons = {
    wallet:    `<svg ${s}><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M16 12.5h2"/><path d="M3 10h18"/></svg>`,
    home:      `<svg ${s}><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M9.5 20v-6h5v6"/></svg>`,
    book:      `<svg ${s}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
    heart:     `<svg ${s}><path d="M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/></svg>`,
    compass:   `<svg ${s}><circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"/></svg>`,
    shield:    `<svg ${s}><path d="M12 3l7 3v6c0 5-3.5 8-7 9-3.5-1-7-4-7-9V6l7-3z"/></svg>`,
    phone:     `<svg ${s}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
    users:     `<svg ${s}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    key:       `<svg ${s}><circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>`,
    globe:     `<svg ${s}><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18"/><path d="M12 3a14 14 0 0 0 0 18"/></svg>`,
    briefcase: `<svg ${s}><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>`,
    award:     `<svg ${s}><circle cx="12" cy="9" r="6"/><path d="M8.5 14.5 7 22l5-3 5 3-1.5-7.5"/></svg>`,
    help:      `<svg ${s}><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 5 .5c0 1.5-2.5 2-2.5 3.5"/><path d="M12 17h.01"/></svg>`,
    user:      `<svg ${s}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    folder:    `<svg ${s}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/></svg>`,
    lifebuoy:  `<svg ${s}><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M5.6 5.6 9.2 9.2M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6"/></svg>`,
    settings:  `<svg ${s}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09A1.65 1.65 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    lock:      `<svg ${s}><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
    arrow:     `<svg ${s}><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`,
  };
  return icons[key] || icons.compass;
}

export function teamBadge(teamName) {
  const meta = getTeamMeta(teamName);
  const label = translateTeamName(teamName);
  return `<span class="team-pill" style="--team-color:${esc(meta.color)};--team-bg:${esc(meta.bg)};">${lineIcon(meta.icon, 15)}<span>${esc(label)}</span></span>`;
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

export function iconCheck(animate = false) {
  return `<svg class="${animate ? 'option-check-draw' : ''}" width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export function drawnCheckSvg() {
  return `<span class="confirm-hero-mark" aria-hidden="true">
    <span class="confirm-halo"></span>
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
      <circle cx="32" cy="32" r="27" fill="var(--accent-tint)"/>
      <circle class="drawn-circle-path" pathLength="100" cx="32" cy="32" r="27" stroke="var(--accent)" stroke-width="2.8" stroke-linecap="round" transform="rotate(-90 32 32)"/>
      <path class="drawn-check-path" pathLength="100" d="M20 33l8 8 16-17" stroke="var(--accent)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  </span>`;
}

export function archHeroOutlineSvg() {
  return `<svg class="arch-outline-svg" viewBox="0 0 420 500" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <path class="arch-draw-path" pathLength="100" d="M16 488V195C16 90 100 14 210 14C320 14 404 90 404 195V488" stroke="currentColor" stroke-width="3"/>
    <path class="arch-draw-path" pathLength="100" d="M38 488V198C38 106 112 36 210 36C308 36 382 106 382 198V488" stroke="currentColor" stroke-width="1.8"/>
  </svg>`;
}

export function archDoorIllustration(cls = 'login-arch-bg') {
  return `<svg class="${esc(cls)}" viewBox="0 0 260 320" fill="none" aria-hidden="true">
    <path d="M36 306V130C36 68 82 22 130 22C178 22 224 68 224 130V306" stroke="currentColor" stroke-width="3"/>
    <path d="M56 306V134C56 82 90 44 130 44C170 44 204 82 204 134V306" stroke="currentColor" stroke-width="2" stroke-dasharray="6 6"/>
    <path d="M56 44L142 74V292L56 270V44Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2"/>
    <circle cx="122" cy="186" r="5" fill="currentColor"/>
    <path d="M16 306H244" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}

export function iconAlert() {
  return `<svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 3L2 17h16L10 3z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 8v4m0 2.5h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
}

export function iconClock() {
  return `<svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="7.5" stroke="currentColor" stroke-width="1.8"/><path d="M10 6v4.5l3 1.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
}

export function priorityPill(priority) {
  const map = {
    '1-Critical': { cls: 'prio-critical', icon: '<span class="pulse-dot" aria-hidden="true"></span>' },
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

// Promise ring visual for the No-Silence Clock (Differentiating Idea #1)
export function noSilenceClockRing({ createdAt, targetAt, status, escalated }) {
  const now = Date.now();
  const total = Math.max(1, targetAt - createdAt);
  const elapsed = Math.max(0, now - createdAt);
  const pct = status === 'Closed' || status === 'Resolved' ? 1 : Math.min(1, elapsed / total);
  const missed = (now > targetAt || escalated) && status !== 'Closed' && status !== 'Resolved';
  const r = 18;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct);
  const stroke = missed ? 'var(--error)' : pct >= 0.75 ? 'var(--amber)' : 'var(--accent)';
  return `<svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true" style="flex:none;">
    <circle cx="23" cy="23" r="${r}" fill="none" stroke="var(--border)" stroke-width="4"/>
    <circle cx="23" cy="23" r="${r}" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round"
      stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 23 23)"/>
    <circle cx="23" cy="23" r="3" fill="${stroke}"/>
  </svg>`;
}

const HI_WEEKDAYS = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
const HI_MONTHS = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुल', 'अग', 'सितं', 'अक्टू', 'नवं', 'दिसं'];
const HINGLISH_WEEKDAYS = ['Rav', 'Som', 'Mangal', 'Budh', 'Guru', 'Shukra', 'Shani'];
const HINGLISH_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatShortDate(d) {
  const lang = getLang();
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return t('brand.today') || 'Today';
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (d.toDateString() === tomorrow.toDateString()) return t('brand.tomorrow') || 'Tomorrow';

  if (lang === 'hi') {
    return `${HI_WEEKDAYS[d.getDay()]}, ${d.getDate()} ${HI_MONTHS[d.getMonth()]}`;
  }
  if (lang === 'hinglish') {
    return `${HINGLISH_WEEKDAYS[d.getDay()]}, ${d.getDate()} ${HINGLISH_MONTHS[d.getMonth()]}`;
  }
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function formatTimeOnly(tsOrDate) {
  const d = tsOrDate instanceof Date ? tsOrDate : new Date(tsOrDate);
  const lang = getLang();
  const locale = lang === 'hi' ? 'hi-IN' : 'en-GB';
  return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatLocalizedDateTime(ts) {
  const d = new Date(ts);
  return `${formatShortDate(d)}, ${formatTimeOnly(d)}`;
}

export function formatSlotDate(workingDaysAhead, timeText = '') {
  const d = addWorkingDays(new Date(), Number(workingDaysAhead || 0));
  const str = formatShortDate(d);
  if (timeText === 'Immediate') return `${str} (${t('urgent.immediateLabel') || 'Immediate'})`;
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
  const stack = document.getElementById('app-toast');
  if (!stack) return;

  const item = document.createElement('div');
  item.className = 'toast-item';
  item.innerHTML = `
    <div class="toast-left">
      <span style="color:var(--accent);display:inline-flex;flex:none;">${iconCheck()}</span>
      <span>${esc(message)}</span>
    </div>
    ${undoLabel ? `<button type="button" class="btn-text toast-undo-btn" style="min-height:30px;padding:2px 8px;flex:none;">${esc(undoLabel)}</button>` : ''}
    <div class="toast-progress" style="animation-duration:${duration}ms;"></div>
  `;

  let closed = false;
  const dismiss = () => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    item.classList.add('is-leaving');
    setTimeout(() => item.remove(), 180);
  };

  const undoBtn = item.querySelector('.toast-undo-btn');
  if (undoBtn && onUndo) {
    undoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dismiss();
      onUndo();
    }, { once: true });
  }

  item.addEventListener('click', dismiss);
  stack.appendChild(item);
  while (stack.children.length > 3) {
    stack.firstElementChild?.remove();
  }
  const timer = setTimeout(dismiss, duration);
}

export function initSegmentedControls(rootEl = document) {
  const positionThumb = (group) => {
    const thumb = group.querySelector('.seg-thumb');
    const active = group.querySelector('.seg-btn[aria-pressed="true"], .seg-btn.active');
    if (!thumb || !active) return;
    const left = active.offsetLeft;
    const width = active.offsetWidth;
    if (width > 0) {
      thumb.style.width = `${width}px`;
      thumb.style.transform = `translateX(${left}px)`;
      group.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('no-thumb-fallback'));
    }
  };

  rootEl.querySelectorAll('.seg-group').forEach((group) => {
    positionThumb(group);
    requestAnimationFrame(() => positionThumb(group));
  });
}

export function setButtonLoading(btn, loadingLabel) {
  if (!btn) return;
  const rect = btn.getBoundingClientRect();
  if (rect.width > 0) btn.style.minWidth = `${Math.ceil(rect.width)}px`;
  btn.disabled = true;
  btn.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span><span>${esc(loadingLabel)}</span>`;
}

export function setButtonSuccess(btn, doneLabel) {
  if (!btn) return;
  btn.disabled = true;
  btn.innerHTML = `${iconCheck(true)}<span>${esc(doneLabel)}</span>`;
}

export function closeAnimatedOverlay(backdropEl, onDone) {
  if (!backdropEl) {
    onDone?.();
    return;
  }
  backdropEl.classList.add('is-closing');
  setTimeout(() => {
    backdropEl.classList.remove('open', 'is-closing');
    backdropEl.setAttribute('aria-hidden', 'true');
    onDone?.();
  }, 200);
}
