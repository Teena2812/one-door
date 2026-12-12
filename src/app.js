// Unified Application Shell & Router (Landing, Guide, Login, Student Flow, Tracker, Urgent, Staff/Lead/Admin)
import { t, getLang, setLang } from './locales/index.js';
import {
  DEMO_USERS,
  getSession,
  setSession,
} from './core/identityService.js';
import { deleteDraft } from './core/caseService.js';
import { esc, logoSvg, showToast } from './ui/components.js';
import { renderLanding } from './screens/landing.js';
import { renderGuide } from './screens/guide.js';
import { renderLogin } from './screens/login.js';
import { renderCheckin } from './screens/checkin.js';
import { renderPlan } from './screens/plan.js';
import { renderSummary } from './screens/summary.js';
import { renderConfirm } from './screens/confirm.js';
import { renderStudentWorkspace } from './screens/studentWorkspace.js';
import { renderUrgentSheet } from './screens/urgentSheet.js';
import { renderStaffWorkspace } from './screens/staffWorkspace.js';

const THEME_KEY = 'onedoor_theme_v1';

let currentPath = '/';
let currentState = {};

function getTheme() {
  try {
    return localStorage.getItem(THEME_KEY) || 'light';
  } catch {
    return 'light';
  }
}

function applyTheme(theme) {
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* ignore */ }
  if (theme === 'system') {
    document.documentElement.removeAttribute('data-theme');
  } else {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

function parseHash() {
  const raw = window.location.hash.replace(/^#/, '');
  return raw || '/';
}

export function navigate(path, state = {}) {
  currentPath = path;
  currentState = state;
  if (window.location.hash !== `#${path}`) {
    window.location.hash = `#${path}`;
  }
  renderAll();
  window.scrollTo(0, 0);
  const heading = document.querySelector('#app-main h1');
  heading?.focus();
}

function openUrgent() {
  const backdrop = document.getElementById('urgent-backdrop');
  backdrop.setAttribute('aria-hidden', 'false');
  renderUrgentSheet(backdrop, {
    onClose: () => {
      backdrop.setAttribute('aria-hidden', 'true');
    },
  });
}

function openHowModal() {
  const backdrop = document.getElementById('how-backdrop');
  const panel = document.getElementById('how-panel');
  backdrop.setAttribute('aria-hidden', 'false');
  backdrop.classList.add('open');

  panel.innerHTML = `
    <div class="sheet-handle"></div>
    <h2 id="how-modal-title" class="student-heading" style="font-size:24px;line-height:32px;">${esc(t('howModal.title'))}</h2>
    <p class="small muted">${esc(t('howModal.subtitle'))}</p>
    <div class="stack-12 small">
      <p>${esc(t('howModal.body1'))}</p>
      <p>${esc(t('howModal.body2'))}</p>
      <p>${esc(t('howModal.body3'))}</p>
    </div>
    <button type="button" class="btn-primary btn-full" id="close-how-modal">${esc(t('howModal.close'))}</button>
  `;

  const close = () => {
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
  };
  panel.querySelector('#close-how-modal')?.addEventListener('click', close);
  backdrop.onclick = (e) => { if (e.target === backdrop) close(); };
}

function onQuickExit() {
  deleteDraft();
  showToast(t('you.draftsDeletedToast'));
  navigate('/');
}

function renderSampleAndOfflineBars() {
  const bar = document.getElementById('sample-bar');
  const session = getSession();
  const demoRoleKey = session.role === 'admin'
    ? 'admin'
    : session.role === 'lead'
      ? 'lead'
      : session.role === 'staff'
        ? (session.team === 'Counselling' ? 'staff_counselling' : session.team === 'Academic Advising' ? 'staff_advising' : 'staff_finance')
        : 'student';

  bar.innerHTML = `
    <div class="sample-bar-left">
      <span class="pill pill-neutral">${esc(t('brand.samplePill'))}</span>
      <span>${esc(t('brand.sampleBanner'))}</span>
    </div>
    <div class="demo-switcher">
      <label for="demo-role-select">${esc(t('brand.demoRoleLabel'))}</label>
      <select id="demo-role-select" class="demo-select">
        <option value="student"${demoRoleKey === 'student' ? ' selected' : ''}>Student (Aarav)</option>
        <option value="staff_finance"${demoRoleKey === 'staff_finance' ? ' selected' : ''}>Staff — Finance (Asha)</option>
        <option value="staff_counselling"${demoRoleKey === 'staff_counselling' ? ' selected' : ''}>Staff — Counselling (Dr Anita)</option>
        <option value="staff_advising"${demoRoleKey === 'staff_advising' ? ' selected' : ''}>Staff — Academic Advising</option>
        <option value="lead"${demoRoleKey === 'lead' ? ' selected' : ''}>Team Lead (Kavita)</option>
        <option value="admin"${demoRoleKey === 'admin' ? ' selected' : ''}>System Admin</option>
      </select>
    </div>
  `;

  bar.querySelector('#demo-role-select')?.addEventListener('change', (e) => {
    const key = e.target.value;
    const picked = DEMO_USERS[key];
    if (!picked) return;
    setSession({ ...picked });
    if (picked.role === 'student') {
      navigate('/');
    } else if (picked.role === 'admin') {
      navigate('/staff/settings');
    } else {
      navigate('/staff/queue');
    }
  });

  const offlineSlot = document.getElementById('offline-slot');
  if (!navigator.onLine) {
    offlineSlot.innerHTML = `<div class="banner warning" style="border-radius:0;border-left:0;border-right:0;"><span>${esc(t('brand.offlineBanner'))}</span></div>`;
  } else {
    offlineSlot.innerHTML = '';
  }
}

function renderTopbar() {
  const topbar = document.getElementById('app-topbar');
  const lang = getLang();
  const session = getSession();
  const isStaffRoute = currentPath.startsWith('/staff');

  topbar.innerHTML = `
    <div class="topbar-inner">
      <a href="#/" class="brand" id="top-brand-link">
        ${logoSvg()}
        <span>${esc(t('brand.name'))}</span>
        <span class="brand-sub">${isStaffRoute ? `· ${esc(session.team || 'Staff')}` : `· ${esc(t('brand.subtitle'))}`}</span>
      </a>

      <div class="top-controls">
        ${!isStaffRoute ? `
          <div class="lang-toggle" role="group" aria-label="Language">
            <button type="button" class="lang-btn" data-top-lang="en" aria-pressed="${lang === 'en'}">EN</button>
            <button type="button" class="lang-btn" data-top-lang="hi" aria-pressed="${lang === 'hi'}">हिन्दी</button>
            <button type="button" class="lang-btn" data-top-lang="hinglish" aria-pressed="${lang === 'hinglish'}">Hinglish</button>
          </div>
          <button type="button" class="btn-signin-quiet" id="top-signin-btn">${esc(t('nav.signIn'))}</button>
          <button type="button" class="btn-urgent-top" id="top-urgent-btn">${esc(t('nav.needHelpNow'))}</button>
        ` : `
          <button type="button" class="btn-signin-quiet" id="top-student-home">Student view</button>
          <button type="button" class="btn-signin-quiet" id="top-signin-btn">Switch account</button>
        `}
      </div>
    </div>
  `;

  topbar.querySelector('#top-brand-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    navigate('/');
  });
  topbar.querySelectorAll('[data-top-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setLang(btn.dataset.topLang);
      renderAll();
    });
  });
  topbar.querySelector('#top-signin-btn')?.addEventListener('click', () => {
    navigate('/login', { tab: isStaffRoute ? 'staff' : 'student' });
  });
  topbar.querySelector('#top-urgent-btn')?.addEventListener('click', openUrgent);
  topbar.querySelector('#top-student-home')?.addEventListener('click', () => {
    setSession({ ...DEMO_USERS.student });
    navigate('/');
  });
}

function renderMain() {
  const main = document.getElementById('app-main');
  const ctx = {
    navigate,
    routeState: currentState,
    openUrgent,
    openHowModal,
    onQuickExit,
    refresh: renderAll,
    getTheme,
    setTheme: applyTheme,
    onAuthSuccess: renderAll,
  };

  if (currentPath === '/' || currentPath === '/landing') {
    return renderLanding(main, ctx);
  }
  if (currentPath === '/guide') {
    return renderGuide(main, ctx);
  }
  if (currentPath === '/login') {
    return renderLogin(main, ctx);
  }
  if (currentPath === '/checkin') {
    return renderCheckin(main, ctx);
  }
  if (currentPath === '/plan') {
    return renderPlan(main, ctx);
  }
  if (currentPath === '/summary') {
    return renderSummary(main, ctx);
  }
  if (currentPath === '/confirm') {
    return renderConfirm(main, ctx);
  }
  if (currentPath === '/case') {
    return renderStudentWorkspace(main, { ...ctx, activeTab: 'case' });
  }
  if (currentPath === '/support') {
    return renderStudentWorkspace(main, { ...ctx, activeTab: 'support' });
  }
  if (currentPath === '/you') {
    return renderStudentWorkspace(main, { ...ctx, activeTab: 'you' });
  }
  if (currentPath === '/staff' || currentPath === '/staff/queue') {
    return renderStaffWorkspace(main, { ...ctx, section: 'queue' });
  }
  if (currentPath === '/staff/capacity') {
    return renderStaffWorkspace(main, { ...ctx, section: 'capacity' });
  }
  if (currentPath === '/staff/directory') {
    return renderStaffWorkspace(main, { ...ctx, section: 'directory' });
  }
  if (currentPath === '/staff/settings') {
    return renderStaffWorkspace(main, { ...ctx, section: 'settings' });
  }

  return renderLanding(main, ctx);
}

function renderAll() {
  try {
    renderSampleAndOfflineBars();
    renderTopbar();
    renderMain();
    window.__oneDoorMounted = true;
  } catch (err) {
    const main = document.getElementById('app-main');
    if (main) {
      main.innerHTML = `<div class="checkin-shell"><div class="banner error"><strong>Runtime error:</strong> <span>${esc(err?.message || String(err))}</span></div></div>`;
    }
    console.error(err);
  }
}

// Initialize language, theme, offline listener, hash router, and service worker
setLang(getLang());
applyTheme(getTheme());
currentPath = parseHash();

window.addEventListener('hashchange', () => {
  const next = parseHash();
  if (next !== currentPath) {
    currentPath = next;
    currentState = {};
    renderAll();
  }
});

window.addEventListener('online', renderSampleAndOfflineBars);
window.addEventListener('offline', renderSampleAndOfflineBars);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => null);
}

renderAll();
