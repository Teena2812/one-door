// Review Summary (Real 44x24 toggle switches, 300ms morphing per-team preview, centered Approval modal popup, 600ms duplicate highlight ring)
import { t } from '../locales/index.js';
import { toRuleAnswers } from '../core/checkinConfig.js';
import { buildProvisionalPlan, buildTemplateSummary } from '../core/ruleEngine.js';
import { getCapacityMap } from '../core/capacityService.js';
import {
  loadDraft,
  saveDraft,
  findOpenCaseByCategory,
  createApprovedCase,
  mergeIntoExistingCase,
} from '../core/caseService.js';
import {
  getSession,
  signInStudentSSO,
  verifyStudentIdentity,
} from '../core/identityService.js';
import {
  closeAnimatedOverlay,
  esc,
  formatSlotDate,
  setButtonLoading,
  setButtonSuccess,
  showToast,
  teamBadge,
  translateTeamName,
} from '../ui/components.js';

function perTeamDiffMeta(teamName, ruleAnswers) {
  if (teamName === 'Student Finance' || teamName === 'Scholarships & Aid') {
    return {
      diff: t('summary.teamPreviewDiffFinance'),
      receives: ['Money stress & missed bills', 'Fee/rent deadline', 'Contact preference'],
      hidden: ['PHQ-4 feelings items', 'Other non-financial topics'],
    };
  }
  if (teamName === 'Counselling' || teamName === 'Wellbeing Advisers' || teamName === 'Duty Crisis Team') {
    return {
      diff: t('summary.teamPreviewDiffCounselling'),
      receives: ['Concern level summary', 'Daily impact & safety', ruleAnswers.leavingCourse ? 'Course-leaving flag' : 'Support barriers'].filter(Boolean),
      hidden: ['Individual PHQ-4 raw answers (when skipped)', 'Bank/fee specifics'],
    };
  }
  if (teamName === 'Academic Advising') {
    return {
      diff: t('summary.teamPreviewDiffAdvising'),
      receives: ['Study deadline & consequence', 'Course-leaving concern', 'Contact preference'],
      hidden: ['PHQ-4 feelings items', 'Housing/financial specifics'],
    };
  }
  return {
    diff: t('summary.teamPreviewDiffGeneral'),
    receives: ['Approved summary lines', 'Deadline & contact preference'],
    hidden: ['PHQ-4 feelings items'],
  };
}

export function renderSummary(container, { navigate, routeState = {}, onAuthSuccess }) {
  const draft = loadDraft() || {};
  if (!routeState.answers && !draft.answers) {
    navigate('/checkin', { fresh: true });
    return;
  }
  const rawAnswers = routeState.answers || draft.answers;
  const ruleAnswers = toRuleAnswers(rawAnswers);
  const fullPlan = buildProvisionalPlan(ruleAnswers, getCapacityMap(), []);

  let excludedTeams = new Set(routeState.excludedTeams || draft.excludedTeams || []);
  let summaryLines = routeState.summaryLines || draft.summaryLines || buildTemplateSummary(ruleAnswers);
  let duplicatePromptCase = null;
  let allowSeparateCase = Boolean(routeState.allowSeparateCase);
  let otpSent = false;
  let contactValue = rawAnswers.contactDetail || '';
  let verifyError = '';
  let highlightDup = false;
  const draftRef = routeState.draftRef || draft.draftRef || `REF-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const idempotencyKey = routeState.idempotencyKey || draft.idempotencyKey || `idem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  function persistLocal(extra = {}) {
    saveDraft({
      answers: rawAnswers,
      excludedTeams: [...excludedTeams],
      summaryLines,
      draftRef,
      idempotencyKey,
      ...extra,
    });
  }

  function closeApprovalModal(after) {
    const backdrop = document.getElementById('approval-backdrop');
    document.removeEventListener('keydown', window.__odApprovalEsc);
    closeAnimatedOverlay(backdrop, after);
  }

  function submitCaseWithFeedback(triggerBtn, activeTeams, slotDateText) {
    const session = getSession();
    const doCreate = () => {
      const { caseRecord } = createApprovedCase({
        studentId: session.id,
        studentName: session.name,
        answers: ruleAnswers,
        summaryLines,
        approvedTeams: activeTeams,
        idempotencyKey,
        slotDateText,
      });
      closeApprovalModal(() => {
        navigate('/confirm', { caseId: caseRecord.id, answers: ruleAnswers });
      });
    };

    if (triggerBtn && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setButtonLoading(triggerBtn, t('confirm.badge'));
      setTimeout(() => {
        setButtonSuccess(triggerBtn, t('confirm.badge'));
        setTimeout(doCreate, 220);
      }, 220);
    } else {
      doCreate();
    }
  }

  function openApprovalModal() {
    const activeTeams = fullPlan.services.filter((s) => !excludedTeams.has(s));
    const activePlan = buildProvisionalPlan(ruleAnswers, getCapacityMap(), [...excludedTeams]);
    const firstOpt = activePlan.cards[0]?.options[0];
    const slotDateText = firstOpt ? formatSlotDate(firstOpt.inDays, firstOpt.time) : formatSlotDate(1, '10:00');
    const session = getSession();

    const backdrop = document.getElementById('approval-backdrop');
    const panel = document.getElementById('approval-panel');
    if (!backdrop || !panel) return;

    backdrop.setAttribute('aria-hidden', 'false');
    backdrop.classList.add('open');

    const drawModal = () => {
      panel.innerHTML = `
        <div class="sheet-handle"></div>
        <div class="row-between">
          <div>
            <h2 id="approval-modal-title" class="student-heading" style="font-size:24px;line-height:30px;">${esc(t('summary.verifyInPlaceTitle'))}</h2>
            <p class="small muted">${esc(t('summary.verifyInPlaceSub'))}</p>
          </div>
          <button type="button" class="btn-quiet" style="min-height:44px;min-width:44px;justify-content:center;" id="approval-modal-close" aria-label="${esc(t('howModal.close'))}">×</button>
        </div>

        <div class="card card-subtle stack-8" style="padding:14px;">
          <strong class="caption">${esc(t('summary.whoTitle'))}</strong>
          <div class="row-wrap">${activePlan.cards.map((c) => teamBadge(c.service)).join('')}</div>
          <p class="small muted">${esc(t('summary.coordinatorEarliest', { person: activePlan.coordinator, date: slotDateText }))}</p>
        </div>

        ${verifyError ? `<div class="banner error" role="alert"><span>${esc(verifyError)}</span></div>` : ''}

        ${!session.verified ? `
          <div class="stack-12">
            <button type="button" class="btn-primary btn-full" id="inplace-sso">${esc(t('login.ssoBtn'))}</button>
            <p class="caption" style="text-align:center;">${esc(t('login.orText'))}</p>
            <div class="field">
              <label for="inplace-contact">${esc(t('login.contactLabel'))}</label>
              <input id="inplace-contact" class="input" style="min-height:46px;" type="text" value="${esc(contactValue)}" placeholder="${esc(t('login.contactPlaceholder'))}">
            </div>
            ${!otpSent ? `
              <button type="button" class="btn-secondary btn-full" id="inplace-send-otp">${esc(t('login.sendOtp'))}</button>
            ` : `
              <div class="field">
                <label for="inplace-otp">${esc(t('login.otpLabel'))}</label>
                <input id="inplace-otp" class="input mono" style="min-height:46px;" type="text" inputmode="numeric" maxlength="6" value="123456">
                <span class="helper">${esc(t('login.otpHint'))}</span>
              </div>
              <button type="button" class="btn-primary btn-full" id="inplace-verify-otp">${esc(t('login.verifyBtn'))}</button>
            `}
          </div>
        ` : `
          <button type="button" class="btn-primary btn-full" id="inplace-confirm-send">${esc(t('summary.approveBtn'))}</button>
        `}
      `;

      const handleVerifiedOrConfirmed = (btnEl) => {
        const curSession = getSession();
        if (!allowSeparateCase) {
          const existing = findOpenCaseByCategory(curSession.id, fullPlan.primaryCategory);
          if (existing) {
            duplicatePromptCase = existing;
            highlightDup = true;
            closeApprovalModal(() => {
              draw();
              container.querySelector('#duplicate-prompt-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
            return;
          }
        }
        submitCaseWithFeedback(btnEl, activeTeams, slotDateText);
      };

      panel.querySelector('#approval-modal-close')?.addEventListener('click', () => closeApprovalModal());
      panel.querySelector('#inplace-sso')?.addEventListener('click', (e) => {
        signInStudentSSO();
        onAuthSuccess?.();
        handleVerifiedOrConfirmed(e.currentTarget);
      });
      panel.querySelector('#inplace-send-otp')?.addEventListener('click', () => {
        contactValue = panel.querySelector('#inplace-contact')?.value.trim() || 'aarav.sharma@uni.edu';
        otpSent = true;
        verifyError = '';
        showToast(t('login.otpSentToast'));
        drawModal();
      });
      panel.querySelector('#inplace-verify-otp')?.addEventListener('click', (e) => {
        const code = panel.querySelector('#inplace-otp')?.value.trim();
        const res = verifyStudentIdentity(contactValue, code);
        if (!res.ok) {
          verifyError = t('login.otpError');
          drawModal();
          return;
        }
        onAuthSuccess?.();
        handleVerifiedOrConfirmed(e.currentTarget);
      });
      panel.querySelector('#inplace-confirm-send')?.addEventListener('click', (e) => {
        handleVerifiedOrConfirmed(e.currentTarget);
      });
    };

    const onEsc = (e) => { if (e.key === 'Escape') closeApprovalModal(); };
    document.removeEventListener('keydown', window.__odApprovalEsc);
    window.__odApprovalEsc = onEsc;
    document.addEventListener('keydown', onEsc);
    backdrop.onclick = (e) => { if (e.target === backdrop) closeApprovalModal(); };

    drawModal();
  }

  function refreshTeamPreviewsSmooth() {
    const activeTeams = fullPlan.services.filter((s) => !excludedTeams.has(s));
    container.querySelectorAll('[data-preview-team]').forEach((wrap) => {
      const tm = wrap.dataset.previewTeam;
      wrap.classList.toggle('is-hidden', excludedTeams.has(tm));
    });
    const approveBtn = container.querySelector('#sum-approve-btn');
    if (approveBtn) approveBtn.disabled = activeTeams.length === 0;
  }

  function draw() {
    const activeTeams = fullPlan.services.filter((s) => !excludedTeams.has(s));
    const activePlan = buildProvisionalPlan(ruleAnswers, getCapacityMap(), [...excludedTeams]);

    container.innerHTML = `
      <div class="wide-shell">
        <div class="row-between" style="margin-bottom:18px;">
          <button type="button" class="btn-text" id="sum-back">← ${esc(t('nav.back'))}</button>
          <span class="caption mono">${esc(draftRef)}</span>
        </div>

        <div class="summary-2pane">
          <!-- Left Column: Editable Summary & Real Toggle Switches -->
          <div class="stack-24">
            <div class="stack-8">
              <h1 class="student-heading" tabindex="-1">${esc(t('summary.title'))}</h1>
              <p class="muted">${esc(t('summary.subtitle'))}</p>
            </div>

            <div class="card stack-12">
              <strong class="small">${esc(t('summary.linesLabel'))}</strong>
              ${summaryLines.map((line, i) => `
                <div class="field">
                  <label class="sr-only" for="sum-line-${i}">Summary line ${i + 1}</label>
                  <textarea id="sum-line-${i}" class="textarea" rows="2" style="min-height:68px;" data-line-idx="${i}">${esc(line)}</textarea>
                </div>
              `).join('')}
            </div>

            <div class="card stack-12">
              <div>
                <strong style="display:block;font-size:16px;">${esc(t('summary.whoTitle'))}</strong>
                <span class="small muted">${esc(t('summary.whoSub'))}</span>
              </div>
              <div class="stack-8">
                ${fullPlan.services.map((teamName) => {
                  const enabled = !excludedTeams.has(teamName);
                  return `
                    <button type="button" role="switch" class="switch-row${enabled ? ' on' : ''}" data-toggle-team="${esc(teamName)}" aria-checked="${enabled}">
                      <span class="option-card-left">${teamBadge(teamName)}</span>
                      <span class="row-wrap" style="gap:10px;">
                        <span class="caption" style="font-weight:600;color:${enabled ? 'var(--accent)' : 'var(--text-muted)'};">${enabled ? 'On' : esc(t('summary.teamOff'))}</span>
                        <span class="switch-track" aria-hidden="true"><span class="switch-knob"></span></span>
                      </span>
                    </button>
                  `;
                }).join('')}
              </div>

              ${activeTeams.length === 0 ? `<p class="field-error">${esc(t('summary.atLeastOneTeam'))}</p>` : ''}
              ${activePlan.cards[0] ? `
                <p class="caption" id="sum-coord-caption">${esc(t('summary.coordinatorEarliest', { person: activePlan.coordinator, date: formatSlotDate(activePlan.cards[0].options[0].inDays, activePlan.cards[0].options[0].time) }))}</p>
              ` : ''}
            </div>

            ${duplicatePromptCase ? `
              <div class="card-raised stack-16${highlightDup ? ' highlight-ring-600' : ''}" id="duplicate-prompt-card" style="border:2px solid var(--accent);">
                <div class="stack-8">
                  <h2 class="student-heading" style="font-size:22px;line-height:30px;">${esc(t('summary.duplicateTitle'))}</h2>
                  <p class="small muted">${esc(t('summary.duplicateSub'))}</p>
                </div>
                <div class="grid-2" style="gap:12px;">
                  <div class="card-subtle stack-8" style="padding:12px;">
                    <strong class="small">${esc(t('summary.dupExistingTitle', { id: duplicatePromptCase.id }))}</strong>
                    <span class="caption">${esc(t('summary.dupMeta', { status: duplicatePromptCase.status, person: duplicatePromptCase.coordinator }))}</span>
                    <p class="caption">${esc(duplicatePromptCase.summary[0] || '')}</p>
                  </div>
                  <div class="card stack-8" style="padding:12px;">
                    <strong class="small">${esc(t('summary.dupNewTitle'))}</strong>
                    <span class="caption">${esc(activeTeams.map(translateTeamName).join(', '))}</span>
                    <p class="caption">${esc(summaryLines[0] || '')}</p>
                  </div>
                </div>
                <div class="row-wrap">
                  <button type="button" class="btn-primary" id="dup-merge-btn">${esc(t('summary.duplicateMergeBtn', { id: duplicatePromptCase.id }))}</button>
                  <button type="button" class="btn-secondary" id="dup-separate-btn">${esc(t('summary.duplicateSeparateBtn'))}</button>
                  <button type="button" class="btn-text" id="dup-cancel-btn">${esc(t('summary.duplicateCancelBtn'))}</button>
                </div>
              </div>
            ` : ''}

            <div class="stack-8">
              <button type="button" class="btn-primary btn-full" id="sum-approve-btn" ${activeTeams.length === 0 ? 'disabled' : ''}>
                ${esc(t('summary.approveBtn'))}
              </button>
              <button type="button" class="btn-text btn-full" id="sum-save-draft">${esc(t('summary.saveDraftLink'))}</button>
            </div>
          </div>

          <!-- Right Sticky Column: Morphing Per-Team Preview -->
          <div class="summary-sticky-pane stack-16">
            <div class="card stack-12">
              <strong style="font-size:16px;">${esc(t('summary.previewPaneTitle'))}</strong>
              <div class="stack-8">
                ${fullPlan.cards.map((card) => {
                  const meta = perTeamDiffMeta(card.service, ruleAnswers);
                  const hidden = excludedTeams.has(card.service);
                  return `
                    <div class="preview-morph${hidden ? ' is-hidden' : ''}" data-preview-team="${esc(card.service)}">
                      <div class="preview-morph-inner">
                        <div class="card-subtle stack-8" style="padding:14px;border-left:3px solid var(--accent);">
                          <div class="row-between">
                            ${teamBadge(card.service)}
                            <span class="caption">${esc(card.person)}</span>
                          </div>
                          <p class="small">${esc(meta.diff)}</p>
                          <div class="row-wrap" style="gap:6px;">
                            ${meta.receives.map((tag) => `<span class="pill pill-info" style="min-height:24px;padding:2px 9px;font-size:13px;">✓ ${esc(tag)}</span>`).join('')}
                            ${meta.hidden.map((tag) => `<span class="pill pill-neutral" style="min-height:24px;padding:2px 9px;font-size:13px;">✕ ${esc(tag)}</span>`).join('')}
                          </div>
                        </div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
              ${activeTeams.length === 0 ? `<p class="small muted">${esc(t('summary.atLeastOneTeam'))}</p>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;

    highlightDup = false;

    container.querySelector('#sum-back')?.addEventListener('click', () => {
      persistLocal();
      navigate('/plan', { answers: rawAnswers, excludedTeams: [...excludedTeams] });
    });

    container.querySelectorAll('[data-line-idx]').forEach((el) => {
      el.addEventListener('input', () => {
        summaryLines[Number(el.dataset.lineIdx)] = el.value;
        persistLocal();
      });
    });

    container.querySelectorAll('[data-toggle-team]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const team = btn.dataset.toggleTeam;
        const willEnable = excludedTeams.has(team);
        if (willEnable) excludedTeams.delete(team);
        else excludedTeams.add(team);
        persistLocal();
        btn.classList.toggle('on', willEnable);
        btn.setAttribute('aria-checked', willEnable ? 'true' : 'false');
        const labelEl = btn.querySelector('.caption');
        if (labelEl) {
          labelEl.textContent = willEnable ? 'On' : t('summary.teamOff');
          labelEl.style.color = willEnable ? 'var(--accent)' : 'var(--text-muted)';
        }
        refreshTeamPreviewsSmooth();
      });
    });

    container.querySelector('#sum-save-draft')?.addEventListener('click', () => {
      persistLocal();
      showToast(t('summary.draftSavedToast'));
      navigate('/');
    });

    container.querySelector('#sum-approve-btn')?.addEventListener('click', openApprovalModal);

    container.querySelector('#dup-merge-btn')?.addEventListener('click', () => {
      if (!duplicatePromptCase) return;
      mergeIntoExistingCase(duplicatePromptCase.id, { summaryLines });
      showToast(t('tracker.mergedToast'));
      navigate('/case', { activeCaseId: duplicatePromptCase.id });
    });

    container.querySelector('#dup-separate-btn')?.addEventListener('click', () => {
      duplicatePromptCase = null;
      allowSeparateCase = true;
      openApprovalModal();
    });

    container.querySelector('#dup-cancel-btn')?.addEventListener('click', () => {
      duplicatePromptCase = null;
      draw();
    });
  }

  draw();
}
