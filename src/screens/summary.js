// S7 Review Summary, Per-Team Share Preview, Team Toggles, Persistent Verify Banner, & Side-by-Side Duplicate Choice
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
import { getSession } from '../core/identityService.js';
import { esc, formatSlotDate, iconCheck, showToast } from '../ui/components.js';

export function renderSummary(container, { navigate, routeState = {} }) {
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

    // Verify identity on Approve — keep persistent plan context banner through Login!
    if (!session.verified) {
      const pendingApproval = {
        draftRef,
        teams: activeTeams,
        coordinator: activePlan.coordinator,
        slotDateText,
      };
      persistLocal({ pendingApproval });
      navigate('/login', {
        tab: 'student',
        returnToApprove: true,
        pendingApproval,
        onVerified: () => {
          navigate('/summary', {
            answers: rawAnswers,
            excludedTeams: [...excludedTeams],
            summaryLines,
            draftRef,
            idempotencyKey,
            autoApproveAfterVerify: true,
          });
        },
      });
      return;
    }

    // Real side-by-side duplicate check unless user explicitly chose "Submit as separate new case"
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
    const contactLabel = ruleAnswers.contactMethod
      ? (t(`checkin.contactOptions.${ruleAnswers.contactMethod}`) || ruleAnswers.contactMethod)
      : 'not specified';
    const deadlineLabel = ruleAnswers.deadline === 'week'
      ? t('checkin.deadlineOptions.week')
      : ruleAnswers.deadline === 'month'
        ? t('checkin.deadlineOptions.month')
        : t('checkin.deadlineOptions.no');

    container.innerHTML = `
      <div class="checkin-shell screen-enter" style="max-width:580px;">
        <div class="checkin-nav">
          <button type="button" class="btn-text" id="sum-back">← ${esc(t('nav.back'))}</button>
          <span class="caption mono">${esc(draftRef)}</span>
        </div>

        <div class="stack-24">
          <div class="stack-8">
            <h1 class="student-heading" style="font-size:28px;line-height:36px;" tabindex="-1">${esc(t('summary.title'))}</h1>
            <p class="small muted">${esc(t('summary.subtitle'))}</p>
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
                  <button type="button" class="choice-chip${enabled ? ' selected' : ''}" style="width:100%;border-radius:12px;" data-toggle-team="${esc(teamName)}" aria-pressed="${enabled}">
                    <span>${esc(teamName)}</span>
                    <span>${enabled ? iconCheck() : esc(t('summary.teamOff'))}</span>
                  </button>
                `;
              }).join('')}
            </div>

            ${activePlan.cards.length > 0 ? `
              <div class="stack-8" style="margin-top:6px;">
                ${activePlan.cards.map((card) => `
                  <div class="card-subtle" style="padding:10px 12px;">
                    <strong class="caption" style="display:block;color:var(--text);">${esc(t('summary.teamPreviewHeader', { team: card.service, owner: card.person }))}</strong>
                    <span class="caption">${esc(t('summary.teamPreviewFields', { contact: contactLabel, deadline: deadlineLabel }))}</span>
                  </div>
                `).join('')}
              </div>
            ` : ''}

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
                  <span class="caption">${esc(activeTeams.join(', '))}</span>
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
