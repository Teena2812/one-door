// Unified Shell, Router & Persistent Chrome (Frosted Scroll Header + Progress Line, Page Transitions, Custom Demo Popover, Segmented Sliding Pill)
import { t, getLang, setLang } from './locales/index.js';
import {
  DEMO_USERS,
  getSession,
  setSession,
} from './core/identityService.js';
import { deleteDraft, resetDemoData } from './core/caseService.js';
import { resetCapacity } from './core/capacityService.js';
import {
  closeAnimatedOverlay,
  doorSvg,
  esc,
  initSegmentedControls,
  logoSvg,
  showToast,
  translateTeamName,
} from './ui/components.js';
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
let demoPopoverOpen = false;
let routeExitTimer = null;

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

function isWorkspaceSwitch(prevPath, nextPath) {
  const stuTabs = ['/case', '/support', '/you'];
  if (stuTabs.includes(prevPath) && stuTabs.includes(nextPath)) return true;
  if (prevPath.startsWith('/staff') && nextPath.startsWith('/staff')) return true;
  return false;
}

export function navigate(path, state = {}) {
  const prevPath = currentPath;
  currentPath = path;
  currentState = state;
  demoPopoverOpen = false;
  if (window.location.hash !== `#${path}`) {
    window.location.hash = `#${path}`;
  }

  const main = document.getElementById('app-main');
  const shouldAnimateRoute = path !== prevPath && !isWorkspaceSwitch(prevPath, path);

  if (routeExitTimer) {
    clearTimeout(routeExitTimer);
    routeExitTimer = null;
  }

  const doRender = () => {
    renderAll({ animateRouteEnter: shouldAnimateRoute });
    if (path !== prevPath) {
      window.scrollTo(0, 0);
      updateScrollChrome();
    }
    const heading = document.querySelector('#app-main h1');
    try {
      heading?.focus({ preventScroll: true });
    } catch {
      heading?.focus();
    }
  };

  if (shouldAnimateRoute && main && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    main.classList.add('page-exit');
    routeExitTimer = setTimeout(() => {
      main.classList.remove('page-exit');
      doRender();
    }, 115);
  } else {
    doRender();
  }
}

function getUrgentBackLabel(origin) {
  const path = origin || currentPath;
  if (path === '/checkin') return t('urgent.backCheckin');
  if (path === '/support') return t('urgent.backSupport');
  return t('urgent.backLanding');
}

function openUrgent(origin) {
  const backdrop = document.getElementById('urgent-backdrop');
  backdrop.setAttribute('aria-hidden', 'false');
  renderUrgentSheet(backdrop, {
    backLabel: getUrgentBackLabel(origin),
    onClose: () => {
      backdrop.setAttribute('aria-hidden', 'true');
    },
  });
}

function openInfoModal(dictKey) {
  const backdrop = document.getElementById('how-backdrop');
  const panel = document.getElementById('how-panel');
  backdrop.setAttribute('aria-hidden', 'false');
  backdrop.classList.add('open');

  if (dictKey === 'howModal') {
    const cards = t('guide.cards') || [];
    panel.innerHTML = `
      <div class="sheet-handle"></div>
      <div class="row-between">
        <h2 id="how-modal-title" class="student-heading" style="font-size:24px;line-height:32px;">${esc(t('howModal.title'))}</h2>
        <button type="button" class="btn-quiet" style="min-height:44px;min-width:44px;justify-content:center;" id="x-how-modal" aria-label="${esc(t('howModal.close'))}">×</button>
      </div>
      <p class="small muted">${esc(t('howModal.subtitle'))}</p>
      <div class="stack-12" style="position:relative;">
        ${cards.map((c, idx) => `
          <div class="card card-subtle row-between stagger-item stagger-${idx + 1}" style="flex-wrap:nowrap;align-items:flex-start;">
            <div style="display:flex;gap:12px;align-items:flex-start;">
              <span class="step-num" style="flex:none;">${idx + 1}</span>
              <div class="stack-8" style="gap:3px;">
                <strong style="font-size:16px;">${esc(c.title)}</strong>
                <span class="small muted">${esc(c.body)}</span>
              </div>
            </div>
            ${idx === cards.length - 1 ? doorSvg(true) : ''}
          </div>
        `).join('')}
      </div>
      <button type="button" class="btn-primary btn-full" id="close-how-modal">${esc(t('howModal.close'))}</button>
    `;
  } else {
    const paragraphs = [1, 2, 3, 4]
      .map((n) => t(`${dictKey}.body${n}`))
      .filter(Boolean);

    panel.innerHTML = `
      <div class="sheet-handle"></div>
      <div class="row-between">
        <h2 id="how-modal-title" class="student-heading" style="font-size:24px;line-height:32px;">${esc(t(`${dictKey}.title`))}</h2>
        <button type="button" class="btn-quiet" style="min-height:44px;min-width:44px;justify-content:center;" id="x-how-modal" aria-label="${esc(t(`${dictKey}.close`))}">×</button>
      </div>
      <p class="small muted">${esc(t(`${dictKey}.subtitle`))}</p>
      <div class="stack-12 small">
        ${paragraphs.map((p, idx) => `<p class="stagger-item stagger-${idx + 1}">${esc(p)}</p>`).join('')}
      </div>
      <button type="button" class="btn-primary btn-full" id="close-how-modal">${esc(t(`${dictKey}.close`))}</button>
    `;
  }

  const close = () => {
    document.removeEventListener('keydown', onEsc);
    closeAnimatedOverlay(backdrop);
  };
  const onEsc = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onEsc);
  panel.querySelector('#close-how-modal')?.addEventListener('click', close);
  panel.querySelector('#x-how-modal')?.addEventListener('click', close);
  backdrop.onclick = (e) => { if (e.target === backdrop) close(); };
}

const openHowModal = () => openInfoModal('howModal');
const openPrivacyModal = () => openInfoModal('privacyModal');

function onQuickExit() {
  deleteDraft();
  showToast(t('you.draftsDeletedToast'));
  navigate('/');
}

function closeDemoPopoverAnimated() {
  const pop = document.getElementById('demo-popover');
  demoPopoverOpen = false;
  if (pop) {
    pop.classList.add('is-closing');
    setTimeout(() => {
      renderPresenterDemoPopover();
      renderTopbar();
    }, 140);
  } else {
    renderPresenterDemoPopover();
    renderTopbar();
  }
}

function renderPresenterDemoPopover() {
  const root = document.getElementById('presenter-demo-root');
  if (!root) return;

  const isFocusedRoute = currentPath === '/checkin' || currentPath === '/login';
  if (isFocusedRoute || !demoPopoverOpen) {
    root.innerHTML = '';
  } else {
    const session = getSession();
    const demoRoleKey = session.role === 'admin'
      ? 'admin'
      : session.role === 'lead'
        ? 'lead'
        : session.role === 'staff'
          ? (session.team === 'Counselling' ? 'staff_counselling' : session.team === 'Academic Advising' ? 'staff_advising' : 'staff_finance')
          : 'student';

    root.innerHTML = `
      <div class="demo-popover" id="demo-popover" role="dialog" aria-label="${esc(t('brand.demoPopoverTitle'))}">
        <div class="row-between">
          <strong style="font-size:15px;">${esc(t('brand.demoPopoverTitle'))}</strong>
          <button type="button" class="btn-quiet" style="min-height:36px;min-width:36px;justify-content:center;" id="demo-popover-close" aria-label="${esc(t('guide.closeBtn'))}">×</button>
        </div>
        <p class="caption">${esc(t('brand.sampleBanner'))}</p>
        <div class="field">
          <label for="demo-role-select">${esc(t('brand.demoRoleLabel'))}</label>
          <select id="demo-role-select" class="demo-select">
            <option value="student"${demoRoleKey === 'student' ? ' selected' : ''}>${esc(t('roles.student'))} (Aarav)</option>
            <option value="staff_finance"${demoRoleKey === 'staff_finance' ? ' selected' : ''}>${esc(t('roles.staff'))} — ${esc(translateTeamName('Student Finance'))} (Asha)</option>
            <option value="staff_counselling"${demoRoleKey === 'staff_counselling' ? ' selected' : ''}>${esc(t('roles.staff'))} — ${esc(translateTeamName('Counselling'))} (Dr Anita)</option>
            <option value="staff_advising"${demoRoleKey === 'staff_advising' ? ' selected' : ''}>${esc(t('roles.staff'))} — ${esc(translateTeamName('Academic Advising'))}</option>
            <option value="lead"${demoRoleKey === 'lead' ? ' selected' : ''}>${esc(t('roles.lead'))} (Kavita)</option>
            <option value="admin"${demoRoleKey === 'admin' ? ' selected' : ''}>${esc(t('roles.admin'))}</option>
          </select>
        </div>
        <button type="button" class="btn-secondary btn-full" style="min-height:42px;font-size:14.5px;" id="demo-reset-btn">${esc(t('brand.demoResetBtn'))}</button>
      </div>
    `;

    root.querySelector('#demo-popover-close')?.addEventListener('click', closeDemoPopoverAnimated);

    root.querySelector('#demo-role-select')?.addEventListener('change', (e) => {
      const key = e.target.value;
      const picked = DEMO_USERS[key];
      if (!picked) return;
      demoPopoverOpen = false;
      setSession({ ...picked });
      if (picked.role === 'student') navigate('/');
      else if (picked.role === 'admin') navigate('/staff/settings');
      else navigate('/staff/queue');
    });

    root.querySelector('#demo-reset-btn')?.addEventListener('click', () => {
      resetDemoData();
      resetCapacity();
      deleteDraft();
      setSession({ ...DEMO_USERS.student });
      demoPopoverOpen = false;
      showToast(t('brand.demoResetBtn'));
      navigate('/');
    });
  }

  const offlineSlot = document.getElementById('offline-slot');
  if (offlineSlot) {
    if (!navigator.onLine) {
      offlineSlot.innerHTML = `<div class="banner warning" style="border-radius:0;border-left:0;border-right:0;"><span>${esc(t('brand.offlineBanner'))}</span></div>`;
    } else {
      offlineSlot.innerHTML = '';
    }
  }
}

function renderTopbar() {
  const topbar = document.getElementById('app-topbar');
  const lang = getLang();
  const session = getSession();
  const isStaffRoute = currentPath.startsWith('/staff');
  const isLoginRoute = currentPath === '/login';
  const isCheckinRoute = currentPath === '/checkin';
  const showDemoBtn = !isLoginRoute && !isCheckinRoute;

  const isStaffSession = session.role !== 'student';
  const signedInBadge = isStaffSession
    ? `<button type="button" class="btn-signin-quiet" id="top-staff-account" style="color:var(--accent);font-weight:600;">${esc(session.name)} · ${esc(t(`roles.${session.role}`))}</button>`
    : session.verified
      ? `<button type="button" class="btn-signin-quiet" id="top-account-btn" style="color:var(--accent);font-weight:600;">${esc(session.name || t('nav.signedInStudent'))}</button>`
      : `<button type="button" class="btn-signin-quiet" id="top-signin-btn">${esc(t('nav.signIn'))}</button>`;

  topbar.innerHTML = `
    <div class="topbar-inner">
      <a href="#/" class="brand" id="top-brand-link">
        ${logoSvg()}
        <span>${esc(t('brand.name'))}</span>
        <span class="brand-sub">${isStaffRoute ? `· ${esc(translateTeamName(session.team || '') || t(`roles.${session.role}`))}` : `· ${esc(t('brand.subtitle'))}`}</span>
      </a>

      <div class="top-controls">
        ${!isStaffRoute ? `
          <div class="seg-group" role="group" aria-label="Language">
            <span class="seg-thumb" aria-hidden="true"></span>
            <button type="button" class="seg-btn no-thumb-fallback" data-top-lang="en" aria-pressed="${lang === 'en'}">EN</button>
            <button type="button" class="seg-btn no-thumb-fallback" data-top-lang="hi" aria-pressed="${lang === 'hi'}">हिन्दी</button>
            <button type="button" class="seg-btn no-thumb-fallback" data-top-lang="hinglish" aria-pressed="${lang === 'hinglish'}">Hinglish</button>
          </div>
          ${!isLoginRoute ? signedInBadge : ''}
          ${showDemoBtn ? `
            <button type="button" class="demo-trigger" id="demo-fab-btn" aria-expanded="${demoPopoverOpen}" aria-controls="demo-popover">
              <span aria-hidden="true">◆</span><span>${esc(t('brand.demoFab'))}</span>
            </button>
          ` : ''}
          <button type="button" class="btn-urgent-top" id="top-urgent-btn">${esc(t('nav.needHelpNow'))}</button>
        ` : `
          <span class="small muted" style="font-weight:600;color:var(--accent);">${esc(session.name)} · ${esc(t(`roles.${session.role}`))}</span>
          <button type="button" class="btn-signin-quiet" id="top-student-home">${esc(t('roles.student'))}</button>
          <button type="button" class="btn-signin-quiet" id="top-signin-btn">${esc(t('nav.switchAccount'))}</button>
          <button type="button" class="demo-trigger" id="demo-fab-btn" aria-expanded="${demoPopoverOpen}" aria-controls="demo-popover">
            <span aria-hidden="true">◆</span><span>${esc(t('brand.demoFab'))}</span>
          </button>
        `}
      </div>
    </div>
    <div class="scroll-progress-line" id="scroll-progress-line" aria-hidden="true"></div>
  `;

  initSegmentedControls(topbar);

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
  topbar.querySelector('#top-account-btn')?.addEventListener('click', () => {
    navigate('/case');
  });
  topbar.querySelector('#top-staff-account')?.addEventListener('click', () => {
    navigate(session.role === 'admin' ? '/staff/settings' : '/staff/queue');
  });
  topbar.querySelector('#top-urgent-btn')?.addEventListener('click', () => openUrgent(currentPath));
  topbar.querySelector('#top-student-home')?.addEventListener('click', () => {
    setSession({ ...DEMO_USERS.student });
    navigate('/');
  });
  topbar.querySelector('#demo-fab-btn')?.addEventListener('click', () => {
    if (demoPopoverOpen) closeDemoPopoverAnimated();
    else {
      demoPopoverOpen = true;
      renderTopbar();
      renderPresenterDemoPopover();
    }
  });
}

function renderMain({ animateRouteEnter = false } = {}) {
  const main = document.getElementById('app-main');
  const hasBottom = currentPath === '/checkin' || ['/case', '/support', '/you'].includes(currentPath);
  document.body.classList.toggle('has-bottom-bar', hasBottom);

  const ctx = {
    navigate,
    routeState: currentState,
    openUrgent: (origin) => openUrgent(typeof origin === 'string' ? origin : currentPath),
    openHowModal,
    openPrivacyModal,
    onQuickExit,
    refresh: renderAll,
    getTheme,
    setTheme: applyTheme,
    onAuthSuccess: renderAll,
  };

  if (animateRouteEnter) {
    main.classList.remove('page-enter');
    void main.offsetWidth;
    main.classList.add('page-enter');
  } else {
    main.classList.remove('page-enter');
  }

  if (currentPath === '/' || currentPath === '/landing') return renderLanding(main, ctx);
  if (currentPath === '/guide') return renderGuide(main, ctx);
  if (currentPath === '/login') return renderLogin(main, ctx);
  if (currentPath === '/checkin') return renderCheckin(main, ctx);
  if (currentPath === '/plan') return renderPlan(main, ctx);
  if (currentPath === '/summary') return renderSummary(main, ctx);
  if (currentPath === '/confirm') return renderConfirm(main, ctx);
  if (currentPath === '/case') return renderStudentWorkspace(main, { ...ctx, activeTab: 'case' });
  if (currentPath === '/support') return renderStudentWorkspace(main, { ...ctx, activeTab: 'support' });
  if (currentPath === '/you') return renderStudentWorkspace(main, { ...ctx, activeTab: 'you' });
  if (currentPath === '/staff' || currentPath === '/staff/queue') return renderStaffWorkspace(main, { ...ctx, section: 'queue' });
  if (currentPath === '/staff/capacity') return renderStaffWorkspace(main, { ...ctx, section: 'capacity' });
  if (currentPath === '/staff/directory') return renderStaffWorkspace(main, { ...ctx, section: 'directory' });
  if (currentPath === '/staff/settings') return renderStaffWorkspace(main, { ...ctx, section: 'settings' });

  return renderLanding(main, ctx);
}

function renderAll(opts = {}) {
  try {
    renderTopbar();
    renderPresenterDemoPopover();
    renderMain(opts);
    initSegmentedControls(document.getElementById('app-main'));
    window.__oneDoorMounted = true;
  } catch (err) {
    const main = document.getElementById('app-main');
    if (main) {
      main.innerHTML = `<div class="checkin-shell"><div class="banner error"><strong>Runtime error:</strong> <span>${esc(err?.message || String(err))}</span></div></div>`;
    }
    console.error(err);
  }
}

function updateScrollChrome() {
  const topbar = document.getElementById('app-topbar');
  if (!topbar) return;
  const y = window.scrollY || window.pageYOffset || 0;
  topbar.classList.toggle('scrolled', y > 12);
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const ratio = Math.min(1, Math.max(0, y / maxScroll));
  topbar.style.setProperty('--scroll-progress', ratio.toFixed(4));
  document.documentElement.style.setProperty('--topbar-h', `${topbar.offsetHeight || 61}px`);
}

window.addEventListener('scroll', updateScrollChrome, { passive: true });
window.addEventListener('resize', () => {
  initSegmentedControls(document);
  updateScrollChrome();
}, { passive: true });

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && demoPopoverOpen) closeDemoPopoverAnimated();
});

document.addEventListener('click', (e) => {
  if (demoPopoverOpen && !e.target.closest('#demo-popover') && !e.target.closest('#demo-fab-btn')) {
    closeDemoPopoverAnimated();
  }
});

setLang(getLang());
applyTheme(getTheme());
currentPath = parseHash();

window.addEventListener('hashchange', () => {
  const next = parseHash();
  if (next !== currentPath) {
    const prev = currentPath;
    currentPath = next;
    currentState = {};
    demoPopoverOpen = false;
    renderAll({ animateRouteEnter: !isWorkspaceSwitch(prev, next) });
  }
});

window.addEventListener('online', renderPresenterDemoPopover);
window.addEventListener('offline', renderPresenterDemoPopover);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => null);
}

renderAll();
updateScrollChrome();
