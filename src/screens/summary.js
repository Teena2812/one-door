// Review Summary (2-Pane: editable summary + toggles on left; sticky per-team diff & in-place verification on right)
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
import { esc, formatSlotDate, iconCheck, showToast, teamBadge, translateTeamName } from '../ui/components.js';

function perTeamDiffText(teamName) {
  if (teamName === 'Student Finance' || teamName === 'Scholarships & Aid') return t('summary.teamPreviewDiffFinance');
  if (teamName === 'Counselling' || teamName === 'Wellbeing Advisers' || teamName === 'Duty Crisis Team') return t('summary.teamPreviewDiffCounselling');
  if (teamName === 'Academic Advising') return t('summary.teamPreviewDiffAdvising');
  return t('summary.teamPreviewDiffGeneral');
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
  let showVerifyInPlace = false;
  let otpSent = false;
  let contactValue = rawAnswers.contactDetail || '';
  let verifyError = '';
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

  function finalizeApproval() {
    const activeTeams = fullPlan.services.filter((s) => !excludedTeams.has(s));
    const activePlan = buildProvisionalPlan(ruleAnswers, getCapacityMap(), [...excludedTeams]);
    const firstOpt = activePlan.cards[0]?.options[0];
    const slotDateText = firstOpt ? formatSlotDate(firstOpt.inDays, firstOpt.time) : formatSlotDate(1, '10:00');
    const session = getSession();

    // In-place identity verification (stays right beside summary — NO redirect away!)
    if (!session.verified) {
      showVerifyInPlace = true;
      persistLocal();
      draw();
      container.querySelector('#inplace-verify-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    // Side-by-side duplicate check unless user explicitly chose separate new case
    if (!allowSeparateCase) {
      const existing = findOpenCaseByCategory(session.id, fullPlan.primaryCategory);
      if (existing) {
        duplicatePromptCase = existing;
        draw();
        return;
      }
    }

    const { caseRecord } = createApprovedCase({
      studentId: session.id,
      studentName: session.name,
      answers: ruleAnswers,
      summaryLines,
      approvedTeams: activeTeams,
      idempotencyKey,
      slotDateText,
    });

    navigate('/confirm', { caseId: caseRecord.id, answers: ruleAnswers });
  }

  if (routeState.autoApproveAfterVerify) {
    setTimeout(finalizeApproval, 50);
  }

  function draw() {
    const activeTeams = fullPlan.services.filter((s) => !excludedTeams.has(s));
    const activePlan = buildProvisionalPlan(ruleAnswers, getCapacityMap(), [...excludedTeams]);
    const session = getSession();

    container.innerHTML = `
      <div class="wide-shell card-enter">
        <div class="row-between" style="margin-bottom:18px;">
          <button type="button" class="btn-text" id="sum-back">← ${esc(t('nav.back'))}</button>
          <span class="caption mono">${esc(draftRef)}</span>
        </div>

        <div class="summary-2pane">
          <!-- Left Column: Editable Summary & Per-Team Toggles -->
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
                    <button type="button" class="option-card${enabled ? ' selected' : ''}" data-toggle-team="${esc(teamName)}" aria-pressed="${enabled}">
                      <span class="option-card-left">
                        ${teamBadge(teamName)}
                      </span>
                      <span class="small" style="font-weight:600;">${enabled ? iconCheck() : esc(t('summary.teamOff'))}</span>
                    </button>
                  `;
                }).join('')}
              </div>

              ${activeTeams.length === 0 ? `<p class="field-error">${esc(t('summary.atLeastOneTeam'))}</p>` : ''}
              ${activePlan.cards[0] ? `
                <p class="caption">${esc(t('summary.coordinatorEarliest', { person: activePlan.coordinator, date: formatSlotDate(activePlan.cards[0].options[0].inDays, activePlan.cards[0].options[0].time) }))}</p>
              ` : ''}
            </div>

            ${duplicatePromptCase ? `
              <div class="card-raised stack-16" style="border:2px solid var(--accent);">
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

          <!-- Right Sticky Column: Live Per-Team Preview + In-Place Identity Verification -->
          <div class="summary-sticky-pane stack-16">
            <div class="card stack-12">
              <strong style="font-size:16px;">${esc(t('summary.previewPaneTitle'))}</strong>
              ${activePlan.cards.length === 0 ? `<p class="small muted">${esc(t('summary.atLeastOneTeam'))}</p>` : `
                <div class="stack-12">
                  ${activePlan.cards.map((card) => `
                    <div class="card-subtle stack-8" style="padding:14px;">
                      <div class="row-between">
                        ${teamBadge(card.service)}
                        <span class="caption">${esc(card.person)}</span>
                      </div>
                      <p class="small">${esc(perTeamDiffText(card.service))}</p>
                      <p class="caption muted" style="border-top:1px solid var(--border);padding-top:6px;">${esc(summaryLines[0] || '')}</p>
                    </div>
                  `).join('')}
                </div>
              `}
            </div>

            ${showVerifyInPlace && !session.verified ? `
              <div class="card-raised stack-16" id="inplace-verify-card" style="border:2px solid var(--accent);">
                <div class="stack-8">
                  <h2 class="student-heading" style="font-size:22px;line-height:28px;">${esc(t('summary.verifyInPlaceTitle'))}</h2>
                  <p class="small muted">${esc(t('summary.verifyInPlaceSub'))}</p>
                </div>

                ${verifyError ? `<div class="banner error" role="alert"><span>${esc(verifyError)}</span></div>` : ''}

                <button type="button" class="btn-primary btn-full" id="inplace-sso">${esc(t('login.ssoBtn'))}</button>
                <p class="caption" style="text-align:center;">${esc(t('login.orText'))}</p>

                <div class="field">
                  <label for="inplace-contact">${esc(t('login.contactLabel'))}</label>
                  <input id="inplace-contact" class="input" type="text" value="${esc(contactValue)}" placeholder="${esc(t('login.contactPlaceholder'))}">
                </div>

                ${!otpSent ? `
                  <button type="button" class="btn-secondary btn-full" id="inplace-send-otp">${esc(t('login.sendOtp'))}</button>
                ` : `
                  <div class="field">
                    <label for="inplace-otp">${esc(t('login.otpLabel'))}</label>
                    <input id="inplace-otp" class="input mono" type="text" inputmode="numeric" maxlength="6" value="123456">
                    <span class="helper">${esc(t('login.otpHint'))}</span>
                  </div>
                  <button type="button" class="btn-primary btn-full" id="inplace-verify-otp">${esc(t('login.verifyBtn'))}</button>
                `}
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;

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
        if (excludedTeams.has(team)) excludedTeams.delete(team);
        else excludedTeams.add(team);
        persistLocal();
        draw();
      });
    });

    container.querySelector('#sum-save-draft')?.addEventListener('click', () => {
      persistLocal();
      showToast(t('summary.draftSavedToast'));
      navigate('/');
    });

    container.querySelector('#sum-approve-btn')?.addEventListener('click', () => {
      finalizeApproval();
    });

    container.querySelector('#inplace-sso')?.addEventListener('click', () => {
      signInStudentSSO();
      onAuthSuccess?.();
      showVerifyInPlace = false;
      finalizeApproval();
    });

    container.querySelector('#inplace-send-otp')?.addEventListener('click', () => {
      contactValue = container.querySelector('#inplace-contact')?.value.trim() || 'aarav.sharma@uni.edu';
      otpSent = true;
      verifyError = '';
      showToast(t('login.otpSentToast'));
      draw();
    });

    container.querySelector('#inplace-verify-otp')?.addEventListener('click', () => {
      const code = container.querySelector('#inplace-otp')?.value.trim();
      const res = verifyStudentIdentity(contactValue, code);
      if (!res.ok) {
        verifyError = t('login.otpError');
        draw();
        return;
      }
      onAuthSuccess?.();
      showVerifyInPlace = false;
      finalizeApproval();
    });

    container.querySelector('#dup-merge-btn')?.addEventListener('click', () => {
      if (!duplicatePromptCase) return;
      mergeIntoExistingCase(duplicatePromptCase.id, { summaryLines });
      showToast(t('tracker.mergedToast'));
      navigate('/case', { activeCaseId: duplicatePromptCase.id });
    });

    container.querySelector('#dup-separate-btn')?.addEventListener('click', () => {
      duplicatePromptCase = null;
      allowSeparateCase = true;
      finalizeApproval();
    });

    container.querySelector('#dup-cancel-btn')?.addEventListener('click', () => {
      duplicatePromptCase = null;
      draw();
    });
  }

  draw();
}
