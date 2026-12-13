// Post-approval Student Workspace (Desktop left sidebar + mobile bottom nav, No-Silence Clock ring, searchable 12-team Support, grouped You)
import { t, getLang, setLang } from '../locales/index.js';
import { SERVICE_DIRECTORY, SERVICE_DIRECTORY_OWNER } from '../config/rules.config.js';
import {
  getStudentCases,
  addCaseMessage,
  recordDay2Response,
  reopenCase,
  closeCaseByStudent,
  deleteDraft,
  appendAudit,
} from '../core/caseService.js';
import { getSession, signOut } from '../core/identityService.js';
import {
  esc,
  doorSvg,
  statusPill,
  teamBadge,
  translateTeamName,
  noSilenceClockRing,
  formatLocalizedDateTime,
  formatTimeOnly,
  initSegmentedControls,
  lineIcon,
  iconCheck,
  iconAlert,
  showToast,
} from '../ui/components.js';

export function renderStudentWorkspace(container, {
  activeTab = 'case',
  navigate,
  routeState = {},
  openUrgent,
  onQuickExit,
  refresh,
  getTheme,
  setTheme,
}) {
  const session = getSession();
  let selectedCaseId = routeState.activeCaseId || null;
  let dirSearch = '';

  function draw() {
    const myCases = getStudentCases(session.id);
    if (!selectedCaseId || !myCases.some((c) => c.id === selectedCaseId)) {
      selectedCaseId = myCases[0]?.id || null;
    }
    const activeCase = myCases.find((c) => c.id === selectedCaseId) || null;

    let tabBody = '';

    if (activeTab === 'case') {
      if (!activeCase) {
        tabBody = `
          <div class="card card-enter stack-16" style="text-align:center;padding:36px 24px;justify-items:center;">
            ${doorSvg(false)}
            <h1 class="student-heading" style="font-size:26px;line-height:34px;" tabindex="-1">${esc(t('tracker.emptyTitle'))}</h1>
            <p class="small muted" style="max-width:40ch;">${esc(t('tracker.emptyBody'))}</p>
            <button type="button" class="btn-primary" id="empty-start-btn">${esc(t('tracker.emptyCta'))}</button>
          </div>
        `;
      } else {
        const stages = ['Received', 'Assigned', 'In touch', 'In progress', 'Resolved'];
        const curStageIdx = activeCase.status === 'Closed'
          ? 4
          : Math.max(0, stages.indexOf(activeCase.status));

        const ageHours = (Date.now() - activeCase.createdAt) / 3600e3;
        const isSimulatedDay2 = ageHours < 48;
        const targetActuallyPassed = Date.now() > activeCase.targetAt;
        const whenStr = formatLocalizedDateTime(activeCase.targetAt);
        const totalHrs = Math.max(1, Math.round((activeCase.targetAt - activeCase.createdAt) / 3600e3));

        let escalationBannerHtml = '';
        if (activeCase.escalated && activeCase.status !== 'Closed') {
          let bannerText = t('tracker.escalatedReopenBanner');
          if (activeCase.escalationReason === 'target_missed' && targetActuallyPassed) {
            bannerText = t('tracker.escalatedTargetBanner');
          } else if (activeCase.escalationReason === 'day2_no_contact') {
            bannerText = t('tracker.escalatedDay2Banner');
          }
          escalationBannerHtml = `
            <div class="banner amber">
              ${iconAlert()}
              <span>${esc(bannerText)}</span>
            </div>
          `;
        }

        const headline = activeCase.teams.length > 1
          ? t('tracker.teamsHeadline', { count: activeCase.teams.length, person: activeCase.coordinator })
          : t('tracker.singleTeamHeadline', { person: activeCase.coordinator, team: translateTeamName(activeCase.teams[0] || '') });

        const clockText = (activeCase.status === 'Closed' || activeCase.status === 'Resolved')
          ? t('tracker.clockDone', { status: t(`tracker.stages.${activeCase.status}`) || activeCase.status })
          : t('tracker.clockActive', {
              person: activeCase.coordinator,
              hours: totalHrs,
              when: whenStr,
              slot: activeCase.nextDateText,
            });

        tabBody = `
          <div class="stack-24 card-enter">
            ${myCases.length > 1 ? `
              <div class="row-wrap">
                ${myCases.map((c) => `
                  <button type="button" class="choice-chip${c.id === activeCase.id ? ' selected' : ''}" data-pick-case="${esc(c.id)}">
                    <span class="mono">${esc(c.id)}</span> · <span>${esc(c.primaryCategory)}</span>
                  </button>
                `).join('')}
              </div>
            ` : ''}

            <!-- Coordinator & Multi-Team Card -->
            <div class="card-raised stack-12">
              <div class="row-between">
                <span class="mono" style="font-weight:600;font-size:15px;">${esc(activeCase.id)}</span>
                ${statusPill(activeCase.status, t(`tracker.stages.${activeCase.status}`))}
              </div>
              <h1 class="student-heading" style="font-size:26px;line-height:34px;" tabindex="-1">${esc(headline)}</h1>
              <div class="row-wrap">
                ${activeCase.teams.map((tm) => teamBadge(tm)).join('')}
              </div>

              <div class="card-subtle" style="padding:12px 14px;">
                <div class="row-between">
                  <span class="small muted">${esc(t('tracker.nextDate'))}</span>
                  <strong class="small">${esc(activeCase.nextDateText)}</strong>
                </div>
                <div class="small muted" style="margin-top:4px;">${esc(activeCase.nextStep)}</div>
              </div>

              ${activeCase.subTasks && activeCase.subTasks.length > 1 ? `
                <div class="stack-8">
                  ${activeCase.subTasks.map((st) => `
                    <div class="row-between small" style="padding:6px 0;border-top:1px solid var(--border);">
                      <span><strong>${esc(translateTeamName(st.team))}</strong> · ${esc(st.owner)}</span>
                      ${statusPill(st.status, t(`tracker.stages.${st.status}`))}
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>

            <!-- No-Silence Clock Promise Card (Differentiating Visual #1) -->
            <div class="card row-between" style="flex-wrap:nowrap;">
              <div style="display:flex;align-items:center;gap:14px;">
                ${noSilenceClockRing({
                  createdAt: activeCase.createdAt,
                  targetAt: activeCase.targetAt,
                  status: activeCase.status,
                  escalated: activeCase.escalated,
                })}
                <div class="stack-8" style="gap:2px;">
                  <strong style="font-size:16px;">${esc(t('tracker.clockTitle'))}</strong>
                  <span class="small muted">${esc(clockText)}</span>
                </div>
              </div>
            </div>

            ${escalationBannerHtml}

            ${activeCase.mergedInto ? `
              <div class="banner info">
                ${iconCheck()}
                <span>${esc(t('tracker.mergedBanner', { id: activeCase.mergedInto }))}</span>
              </div>
            ` : ''}

            ${activeCase.status === 'Closed' ? `
              <div class="banner success">
                ${iconCheck()}
                <span>${esc(t('tracker.closedBanner'))}</span>
              </div>
            ` : ''}

            ${activeCase.status === 'Resolved' ? `
              <div class="card-raised stack-12" style="border:2px solid var(--accent);">
                <strong style="font-size:17px;">${esc(t('tracker.resolvedTitle'))}</strong>
                <div class="row-wrap">
                  <button type="button" class="btn-primary" id="resolved-yes">${esc(t('tracker.resolvedYes'))}</button>
                  <button type="button" class="btn-secondary" id="resolved-no">${esc(t('tracker.resolvedNo'))}</button>
                </div>
              </div>
            ` : ''}

            ${activeCase.status !== 'Closed' && activeCase.status !== 'Resolved' && activeCase.day2?.contactAnswered == null ? `
              <div class="card stack-12">
                ${isSimulatedDay2 ? `<span class="pill pill-neutral" style="width:fit-content;">${esc(t('tracker.day2SimPill'))}</span>` : ''}
                <strong class="small">${esc(t('tracker.day2Title'))}</strong>
                <div class="row-wrap">
                  <button type="button" class="btn-secondary" style="min-height:44px;padding:6px 14px;font-size:14.5px;" id="day2-yes">${esc(t('tracker.day2Yes'))}</button>
                  <button type="button" class="btn-secondary" style="min-height:44px;padding:6px 14px;font-size:14.5px;" id="day2-no">${esc(t('tracker.day2No'))}</button>
                  <button type="button" class="btn-text" style="min-height:44px;font-size:14.5px;" id="day2-nothelped">${esc(t('tracker.day2NotHelped'))}</button>
                </div>
              </div>
            ` : ''}

            ${activeCase.day2?.contactAnswered === 'yes' && activeCase.day2?.outcomeAnswered == null && activeCase.status !== 'Closed' ? `
              <div class="card stack-12">
                <strong class="small">${esc(t('tracker.day2OutcomeTitle'))}</strong>
                <div class="row-wrap">
                  <button type="button" class="btn-secondary" style="min-height:44px;padding:6px 14px;font-size:14.5px;" id="day2-outcome-yes">${esc(t('tracker.day2OutcomeYes'))}</button>
                  <button type="button" class="btn-text" style="min-height:44px;font-size:14.5px;" id="day2-outcome-no">${esc(t('tracker.day2OutcomeNo'))}</button>
                </div>
              </div>
            ` : ''}

            <!-- Timeline -->
            <div class="card stack-12">
              <strong class="small">${esc(t('tracker.timelineTitle'))}</strong>
              <div class="timeline">
                ${stages.map((st, idx) => {
                  const cls = idx < curStageIdx ? 'done' : idx === curStageIdx ? 'current' : '';
                  const matchingHist = idx <= curStageIdx ? [...activeCase.history].reverse().find((h) => h.status === st) : null;
                  const stageLabel = t(`tracker.stages.${st}`) || st;
                  return `
                    <div class="tl-item ${cls}">
                      <div class="tl-rail"><span class="tl-dot"></span><span class="tl-line"></span></div>
                      <div>
                        <div class="tl-title">${esc(stageLabel)}</div>
                        ${matchingHist ? `<div class="tl-meta">${esc(matchingHist.by)} · ${esc(formatTimeOnly(matchingHist.at))}</div>` : ''}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- In-app Messages -->
            <div class="card stack-12">
              <div class="row-between">
                <strong class="small">${esc(t('tracker.messagesTitle'))}</strong>
                <button type="button" class="btn-quiet" style="min-height:36px;font-size:13px;" id="msg-report-btn">${esc(t('tracker.reportBlock'))}</button>
              </div>
              <div class="msg-list">
                ${activeCase.messages.length === 0 ? `<p class="small muted">${esc(t('tracker.noMessages'))}</p>` : activeCase.messages.map((m) => `
                  <div class="msg-bubble ${m.from === 'student' ? 'mine' : ''}">
                    <div class="caption" style="margin-bottom:2px;">${esc(m.author)}</div>
                    <div>${esc(m.text)}</div>
                  </div>
                `).join('')}
              </div>
              ${activeCase.status !== 'Closed' ? `
                <form id="stu-msg-form" style="display:flex;gap:8px;">
                  <label class="sr-only" for="stu-msg-input">${esc(t('tracker.msgPlaceholder'))}</label>
                  <input id="stu-msg-input" class="input" type="text" placeholder="${esc(t('tracker.msgPlaceholder'))}">
                  <button type="submit" class="btn-primary" style="flex:none;">${esc(t('tracker.sendMsg'))}</button>
                </form>
              ` : ''}
            </div>

            ${activeCase.status !== 'Closed' ? `
              <div class="row-between">
                <button type="button" class="btn-secondary" id="case-reopen-btn">${esc(t('tracker.didNotHelpBtn'))}</button>
                <button type="button" class="btn-text" id="case-close-btn">${esc(t('tracker.closeCaseBtn'))}</button>
              </div>
            ` : ''}
          </div>
        `;
      }
    } else if (activeTab === 'support') {
      const q = dirSearch.trim().toLowerCase();
      const filteredDir = q
        ? SERVICE_DIRECTORY.filter((d) =>
            d.name.toLowerCase().includes(q) ||
            translateTeamName(d.name).toLowerCase().includes(q) ||
            d.handles.toLowerCase().includes(q) ||
            d.contact.toLowerCase().includes(q) ||
            (d.location || '').toLowerCase().includes(q) ||
            d.lead.toLowerCase().includes(q)
          )
        : SERVICE_DIRECTORY;

      tabBody = `
        <div class="stack-24 card-enter">
          <div>
            <h1 class="student-heading" tabindex="-1">${esc(t('support.title'))}</h1>
            <p class="small muted">${esc(t('support.subtitle'))}</p>
          </div>

          <div class="card-raised stack-12">
            <strong>${esc(t('support.urgentCardTitle'))}</strong>
            <p class="small muted">${esc(t('support.urgentCardBody'))}</p>
            <button type="button" class="btn-primary" id="sup-urgent-btn">${esc(t('support.urgentBtn'))}</button>
          </div>

          <div class="card stack-12">
            <strong>${esc(t('support.fallbacksTitle'))}</strong>
            <ul class="stack-8" style="margin:0;padding-left:18px;">
              <li class="small">${esc(t('tips.Money'))}</li>
              <li class="small">${esc(t('tips.Studies'))}</li>
              <li class="small">${esc(t('tips.default'))}</li>
            </ul>
          </div>

          <div class="stack-12">
            <div>
              <strong>${esc(t('support.directoryTitle'))}</strong>
              <p class="caption">${esc(t('support.directoryOwner'))} ${esc(SERVICE_DIRECTORY_OWNER)}</p>
            </div>
            <div class="field">
              <label class="sr-only" for="sup-dir-search">${esc(t('support.directorySearchPlaceholder'))}</label>
              <input id="sup-dir-search" class="input" type="search" placeholder="${esc(t('support.directorySearchPlaceholder'))}" value="${esc(dirSearch)}">
            </div>
            <div class="stack-8">
              ${filteredDir.length === 0 ? `<p class="small muted">${esc(t('support.directoryEmpty'))}</p>` : filteredDir.map((d) => `
                <div class="card" style="padding:14px 16px;">
                  <div class="row-between">
                    ${teamBadge(d.name)}
                    <span class="caption">${esc(d.hours)}</span>
                  </div>
                  <p class="small" style="margin-top:6px;">${esc(d.handles)}</p>
                  <p class="caption" style="margin-top:4px;"><strong>${esc(t('support.directoryLeadLabel'))}</strong> ${esc(d.lead)} · <strong>${esc(t('support.directoryContactLabel'))}</strong> ${esc(d.contact)}</p>
                  <p class="caption" style="margin-top:2px;"><strong>${esc(t('support.directoryLocationLabel'))}</strong> ${esc(d.location || 'Student Services Hub')}</p>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === 'you') {
      const lang = getLang();
      const theme = getTheme();
      tabBody = `
        <div class="stack-24 card-enter">
          <h1 class="student-heading" tabindex="-1">${esc(t('you.title'))}</h1>

          <!-- Group 1: Profile -->
          <div class="card stack-8">
            <strong class="eyebrow">${esc(t('you.profileGroup'))}</strong>
            <p class="small">
              ${session.verified
                ? `<strong>${esc(t('you.profileName'))}</strong> ${esc(session.name)} · <strong>${esc(t('you.profileRoleLabel'))}</strong> ${esc(t(`roles.${session.role}`))}`
                : esc(t('you.profileGuest'))}
            </p>
          </div>

          <!-- Group 2: Language & Appearance -->
          <div class="card stack-16">
            <strong class="eyebrow">${esc(t('you.languageGroup'))}</strong>
            <div class="stack-8">
              <strong class="small">${esc(t('you.languageLabel'))}</strong>
              <div class="seg-group rect" role="group" aria-label="${esc(t('you.languageLabel'))}">
                <span class="seg-thumb" aria-hidden="true"></span>
                <button type="button" class="seg-btn no-thumb-fallback" data-you-lang="en" aria-pressed="${lang === 'en'}">${lang === 'en' ? iconCheck() : ''}<span>EN</span></button>
                <button type="button" class="seg-btn no-thumb-fallback" data-you-lang="hi" aria-pressed="${lang === 'hi'}">${lang === 'hi' ? iconCheck() : ''}<span>हिन्दी</span></button>
                <button type="button" class="seg-btn no-thumb-fallback" data-you-lang="hinglish" aria-pressed="${lang === 'hinglish'}">${lang === 'hinglish' ? iconCheck() : ''}<span>Hinglish</span></button>
              </div>
            </div>

            <div class="stack-8">
              <strong class="small">${esc(t('you.themeLabel'))}</strong>
              <div class="seg-group rect" role="group" aria-label="${esc(t('you.themeLabel'))}">
                <span class="seg-thumb" aria-hidden="true"></span>
                <button type="button" class="seg-btn no-thumb-fallback" data-theme="light" aria-pressed="${theme === 'light'}">${theme === 'light' ? iconCheck() : ''}<span>${esc(t('you.themeLight'))}</span></button>
                <button type="button" class="seg-btn no-thumb-fallback" data-theme="dark" aria-pressed="${theme === 'dark'}">${theme === 'dark' ? iconCheck() : ''}<span>${esc(t('you.themeDark'))}</span></button>
                <button type="button" class="seg-btn no-thumb-fallback" data-theme="system" aria-pressed="${theme === 'system'}">${theme === 'system' ? iconCheck() : ''}<span>${esc(t('you.themeSystem'))}</span></button>
              </div>
            </div>
          </div>

          <!-- Group 3: Safety -->
          <div class="card stack-12">
            <strong class="eyebrow">${esc(t('you.sharedPhoneTitle'))}</strong>
            <p class="small muted">${esc(t('you.sharedPhoneBody'))}</p>
            <button type="button" class="btn-secondary" id="you-quick-exit">${esc(t('you.quickExitBtn'))}</button>
          </div>

          <!-- Group 4: Privacy & Consent -->
          <div class="card stack-12">
            <strong class="eyebrow">${esc(t('you.consentTitle'))}</strong>
            <p class="small muted">${esc(t('you.consentBody'))}</p>
            <div class="row-wrap">
              <button type="button" class="btn-secondary" id="you-delete-drafts">${esc(t('you.deleteAllBtn'))}</button>
              <button type="button" class="btn-quiet" id="you-signout">${esc(t('you.signOutBtn'))}</button>
            </div>
          </div>
        </div>
      `;
    }

    const navItems = [
      { path: '/case', key: 'case', icon: 'folder', label: t('nav.tabCase') },
      { path: '/support', key: 'support', icon: 'lifebuoy', label: t('nav.tabSupport') },
      { path: '/you', key: 'you', icon: 'user', label: t('nav.tabYou') },
    ];

    container.innerHTML = `
      <div class="student-layout">
        <aside class="student-sidebar" aria-label="Student navigation">
          ${navItems.map((item) => `
            <button type="button" class="side-nav-btn" data-nav-tab="${item.path}" aria-current="${activeTab === item.key ? 'page' : 'false'}">
              <span class="side-nav-btn-left">${lineIcon(item.icon, 18)}<span>${esc(item.label)}</span></span>
            </button>
          `).join('')}
        </aside>
        <div class="student-app-shell">${tabBody}</div>
      </div>

      <nav class="bottom-nav" aria-label="Student navigation">
        <div class="bottom-nav-inner">
          ${navItems.map((item) => `
            <button type="button" class="tab-btn" data-nav-tab="${item.path}" aria-current="${activeTab === item.key ? 'page' : 'false'}">
              ${lineIcon(item.icon, 19)}<span>${esc(item.label)}</span>
            </button>
          `).join('')}
        </div>
      </nav>
    `;

    container.querySelectorAll('[data-nav-tab]').forEach((b) => {
      b.addEventListener('click', () => navigate(b.dataset.navTab));
    });
    initSegmentedControls(container);
    container.querySelector('#empty-start-btn')?.addEventListener('click', () => navigate('/checkin', { fresh: true }));
    container.querySelectorAll('[data-pick-case]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedCaseId = b.dataset.pickCase;
        draw();
      });
    });

    if (activeCase) {
      container.querySelector('#day2-yes')?.addEventListener('click', () => {
        recordDay2Response(activeCase.id, { type: 'contact', answer: 'yes' });
        draw();
      });
      container.querySelector('#day2-no')?.addEventListener('click', () => {
        recordDay2Response(activeCase.id, { type: 'contact', answer: 'no' });
        showToast(t('tracker.day2NoReply'));
        draw();
      });
      container.querySelector('#day2-nothelped')?.addEventListener('click', () => {
        recordDay2Response(activeCase.id, { type: 'contact', answer: 'not-helped' });
        showToast(t('tracker.reopenToast'));
        draw();
      });
      container.querySelector('#day2-outcome-yes')?.addEventListener('click', () => {
        recordDay2Response(activeCase.id, { type: 'outcome', answer: 'yes' });
        draw();
      });
      container.querySelector('#day2-outcome-no')?.addEventListener('click', () => {
        recordDay2Response(activeCase.id, { type: 'outcome', answer: 'no' });
        showToast(t('tracker.reopenToast'));
        draw();
      });
      container.querySelector('#resolved-yes')?.addEventListener('click', () => {
        closeCaseByStudent(activeCase.id);
        draw();
      });
      container.querySelector('#resolved-no')?.addEventListener('click', () => {
        reopenCase(activeCase.id, 'Student clicked Not yet on Resolved screen');
        showToast(t('tracker.reopenToast'));
        draw();
      });
      container.querySelector('#case-reopen-btn')?.addEventListener('click', () => {
        reopenCase(activeCase.id);
        showToast(t('tracker.reopenToast'));
        draw();
      });
      container.querySelector('#case-close-btn')?.addEventListener('click', () => {
        closeCaseByStudent(activeCase.id);
        draw();
      });
      container.querySelector('#msg-report-btn')?.addEventListener('click', () => {
        appendAudit({ actor: session.id, action: 'conversation_reported', target: activeCase.id });
        showToast(t('tracker.reportDone'));
      });
      container.querySelector('#stu-msg-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = container.querySelector('#stu-msg-input');
        const txt = inp?.value.trim();
        if (!txt) return;
        addCaseMessage(activeCase.id, { from: 'student', author: session.name, text: txt });
        draw();
      });
    }

    container.querySelector('#sup-urgent-btn')?.addEventListener('click', () => openUrgent('/support'));
    container.querySelector('#sup-dir-search')?.addEventListener('input', (e) => {
      dirSearch = e.target.value;
      const pos = e.target.selectionStart ?? dirSearch.length;
      draw();
      const restored = container.querySelector('#sup-dir-search');
      if (restored) {
        restored.focus();
        try { restored.setSelectionRange(pos, pos); } catch { /* ignore */ }
      }
    });

    container.querySelectorAll('[data-you-lang]').forEach((b) => {
      b.addEventListener('click', () => {
        setLang(b.dataset.youLang);
        refresh?.();
      });
    });
    container.querySelectorAll('[data-theme]').forEach((b) => {
      b.addEventListener('click', () => {
        setTheme(b.dataset.theme);
        draw();
      });
    });
    container.querySelector('#you-quick-exit')?.addEventListener('click', onQuickExit);
    container.querySelector('#you-delete-drafts')?.addEventListener('click', () => {
      deleteDraft();
      showToast(t('you.draftsDeletedToast'));
    });
    container.querySelector('#you-signout')?.addEventListener('click', () => {
      signOut();
      refresh?.();
      navigate('/');
    });
  }

  draw();
}
