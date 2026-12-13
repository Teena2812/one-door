// Focus-mode Student Check-in (Desktop side panel, sticky action bar, consistent option cards, all 4 PHQ-4 on 1 screen)
import { t } from '../locales/index.js';
import {
  NEED_KEYS,
  PHQ4_ITEMS,
  BARRIER_KEYS,
  CONTACT_METHODS,
  TIMING_PREFS,
  CONSEQUENCE_KEYS,
  getVisibleSteps,
  isStepComplete,
} from '../core/checkinConfig.js';
import { saveDraft, loadDraft, deleteDraft } from '../core/caseService.js';
import { esc, iconCheck, iconAlert, lineIcon, showToast } from '../ui/components.js';

const NEED_ICON_MAP = {
  Money: 'wallet',
  Housing: 'home',
  Studies: 'book',
  Health: 'heart',
  Loneliness: 'users',
  'Not sure': 'compass',
};

export function renderCheckin(container, { navigate, routeState = {}, openUrgent, onQuickExit }) {
  const draftState = loadDraft();
  let answers = {};
  let stepIdx = 0;
  let validationError = '';

  if (routeState.fresh) {
    routeState.fresh = false;
    answers = { quickStart: !!routeState.quickStart, phqSkipped: false };
    saveDraft({ answers, stepIdx: 0 });
  } else if (draftState?.answers) {
    answers = { ...draftState.answers };
    stepIdx = draftState.stepIdx || 0;
  } else {
    answers = { quickStart: !!routeState.quickStart, phqSkipped: false };
  }

  function persist() {
    saveDraft({ answers, stepIdx });
  }

  function currentSteps() {
    return getVisibleSteps(answers);
  }

  function tryAdvance() {
    const steps = currentSteps();
    const step = steps[stepIdx];
    if (!isStepComplete(step, answers)) {
      validationError = step.id === 'needs' ? t('checkin.pickOneHelper') : t('checkin.missingRequiredToast');
      draw();
      return;
    }
    validationError = '';
    if (stepIdx < steps.length - 1) {
      stepIdx += 1;
      persist();
      draw();
      window.scrollTo(0, 0);
    } else {
      persist();
      navigate('/plan', { answers });
    }
  }

  function skipCurrentStep() {
    validationError = '';
    const steps = currentSteps();
    const step = steps[stepIdx];
    if (step.id === 'phq') {
      answers.phqSkipped = true;
    }
    if (stepIdx < steps.length - 1) {
      stepIdx += 1;
      persist();
      draw();
      window.scrollTo(0, 0);
    } else {
      persist();
      navigate('/plan', { answers });
    }
  }

  function prevStep() {
    validationError = '';
    if (stepIdx > 0) {
      stepIdx -= 1;
      persist();
      draw();
      window.scrollTo(0, 0);
    } else {
      navigate('/');
    }
  }

  function renderSideSummaryHtml() {
    const needLabels = t('checkin.needsOptions') || {};
    const dlLabels = t('checkin.deadlineOptions') || {};
    const pickedNeeds = (answers.needs || []).map((k) => needLabels[k] || k);
    const items = [];
    if (answers.quickStart) {
      items.push(t('landing.talkCta'));
    } else if (pickedNeeds.length) {
      items.push(pickedNeeds.join(', '));
    }
    if (answers.deadline && answers.deadline !== 'no') {
      items.push(dlLabels[answers.deadline] || answers.deadline);
    }
    if (answers.safety) {
      items.push(`${t('checkin.safetyQ')} ${answers.safety === 'Yes' ? t('checkin.yes') : answers.safety === 'No' ? t('checkin.no') : t('checkin.notSure')}`);
    }

    return `
      <aside class="checkin-side-col">
        <div class="card stack-12">
          <div class="row-between">
            <strong style="font-size:15px;">${esc(t('checkin.sidePanelTitle'))}</strong>
            <span class="pill pill-neutral">${esc(t('checkin.promisePill'))}</span>
          </div>
          ${items.length ? `
            <ul class="stack-8" style="margin:0;padding-left:18px;">
              ${items.map((it) => `<li class="small">${esc(it)}</li>`).join('')}
            </ul>
          ` : `<p class="small muted">${esc(t('checkin.sidePanelEmpty'))}</p>`}
        </div>
        <div class="banner teal">
          ${lineIcon('lock', 16)}
          <span class="small">${esc(t('checkin.sidePanelPromise'))}</span>
        </div>
      </aside>
    `;
  }

  function optionCardHtml({ attrs, selected, square = false, label, sub = '' }) {
    return `
      <button type="button" class="option-card${selected ? ' selected' : ''}" ${attrs} aria-pressed="${selected}">
        <span class="option-card-left">
          <span class="option-indicator${square ? ' square' : ''}">${selected ? iconCheck() : ''}</span>
          <span class="stack-8" style="gap:2px;">
            <span>${esc(label)}</span>
            ${sub ? `<span class="caption">${esc(sub)}</span>` : ''}
          </span>
        </span>
      </button>
    `;
  }

  function draw() {
    const steps = currentSteps();
    if (stepIdx >= steps.length) stepIdx = Math.max(0, steps.length - 1);
    const step = steps[stepIdx];
    const progressPct = Math.round(((stepIdx + 1) / steps.length) * 100);
    const canSkip = Boolean(step.skippable || step.optional);

    let bodyHtml = '';

    if (step.id === 'needs') {
      const picked = answers.needs || [];
      const needLabels = t('checkin.needsOptions') || {};
      const needExamples = t('checkin.needExamples') || {};
      bodyHtml = `
        <div class="stack-8">
          <h1 class="student-heading" style="font-size:28px;line-height:36px;" tabindex="-1">${esc(t('checkin.needsTitle'))}</h1>
          <p class="muted">${esc(t('checkin.needsSub'))}</p>
        </div>
        <div class="option-grid-2">
          ${NEED_KEYS.map((k) => {
            const sel = picked.includes(k);
            return `
              <button type="button" class="option-card${sel ? ' selected' : ''}" data-need="${esc(k)}" aria-pressed="${sel}">
                <span class="option-card-left">
                  <span style="color:var(--accent);display:inline-flex;">${lineIcon(NEED_ICON_MAP[k] || 'compass', 19)}</span>
                  <span class="stack-8" style="gap:2px;">
                    <strong>${esc(needLabels[k] || k)}</strong>
                    <span class="caption">${esc(needExamples[k] || '')}</span>
                  </span>
                </span>
                <span class="option-indicator square">${sel ? iconCheck() : ''}</span>
              </button>
            `;
          }).join('')}
        </div>
        ${validationError ? `<div class="field-error" role="alert">${iconAlert()}<span>${esc(validationError)}</span></div>` : `<p class="helper">${esc(t('checkin.pickOneHelper'))}</p>`}
      `;
    } else if (step.need) {
      const needName = step.need;
      const needLabel = t(`checkin.needsOptions.${needName}`) || needName;
      const stressVals = ['Not stressed', 'A little', 'Quite', 'Very'];
      const stressLabels = t('checkin.stressOptions') || stressVals;
      const stressQ = needName === 'Money' ? t('checkin.moneyStress') : t('checkin.otherStress');

      bodyHtml = `
        <h1 class="student-heading" style="font-size:26px;line-height:34px;" tabindex="-1">${esc(t('checkin.followUpTitle'))} ${esc(needLabel)}</h1>
        <div class="stack-24">
          <div class="stack-8">
            <strong class="small">${esc(stressQ)}</strong>
            <div class="option-list">
              ${stressVals.map((val, i) => optionCardHtml({
                attrs: `data-q="${esc(needName)}.stress" data-val="${esc(val)}"`,
                selected: answers[`${needName}.stress`] === val,
                label: stressLabels[i] || val,
              })).join('')}
            </div>
          </div>

          ${needName === 'Money' ? `
            <div class="stack-8">
              <strong class="small">${esc(t('checkin.missedBill'))}</strong>
              <div class="option-grid-2">
                ${optionCardHtml({ attrs: 'data-q="Money.missedBill" data-val="yes"', selected: answers['Money.missedBill'] === 'yes', label: t('checkin.yes') })}
                ${optionCardHtml({ attrs: 'data-q="Money.missedBill" data-val="no"', selected: answers['Money.missedBill'] === 'no', label: t('checkin.no') })}
              </div>
            </div>
          ` : ''}

          ${validationError ? `<div class="field-error" role="alert">${iconAlert()}<span>${esc(validationError)}</span></div>` : ''}
        </div>
      `;
    } else if (step.id === 'courseDeadline') {
      const dlOpts = t('checkin.deadlineOptions') || {};
      const consOpts = t('checkin.consequenceOptions') || {};
      const showConsequence = answers.deadline === 'week' || answers.deadline === 'month';

      bodyHtml = `
        <h1 class="student-heading" style="font-size:26px;line-height:34px;" tabindex="-1">${esc(t('checkin.courseDeadlineTitle'))}</h1>
        <div class="stack-24">
          <div class="stack-8">
            <strong class="small">${esc(t('checkin.leavingQ'))}</strong>
            <p class="helper">${esc(t('checkin.leavingHelper'))}</p>
            <div class="option-grid-2">
              ${optionCardHtml({ attrs: 'data-q="leavingCourse" data-val="yes"', selected: answers.leavingCourse === 'yes', label: t('checkin.yes') })}
              ${optionCardHtml({ attrs: 'data-q="leavingCourse" data-val="no"', selected: answers.leavingCourse === 'no', label: t('checkin.no') })}
            </div>
          </div>

          <div class="stack-8">
            <strong class="small">${esc(t('checkin.deadlineQ'))}</strong>
            <div class="option-list">
              ${[['week', dlOpts.week], ['month', dlOpts.month], ['no', dlOpts.no]].map(([val, label]) => optionCardHtml({
                attrs: `data-q="deadline" data-val="${esc(val)}"`,
                selected: answers.deadline === val,
                label,
              })).join('')}
            </div>
          </div>

          ${showConsequence ? `
            <div class="stack-8">
              <strong class="small">${esc(t('checkin.consequenceQ'))}</strong>
              <div class="option-list">
                ${CONSEQUENCE_KEYS.map((ck) => optionCardHtml({
                  attrs: `data-q="consequence" data-val="${esc(ck)}"`,
                  selected: answers.consequence === ck,
                  label: consOpts[ck] || ck,
                })).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;
    } else if (step.id === 'phq') {
      const freqLabels = t('checkin.phqFreq') || [];
      bodyHtml = `
        <div class="stack-8">
          <div class="row-between">
            <h1 class="student-heading" style="font-size:26px;line-height:34px;" tabindex="-1">${esc(t('checkin.phqTitle'))}</h1>
            <button type="button" class="btn-quiet" id="phq-skip-all">${esc(t('nav.skipPart'))}</button>
          </div>
          <p class="muted">${esc(t('checkin.phqIntro'))}</p>
          <p class="caption">${esc(t('checkin.phqWhyLine'))}</p>
          <div class="banner teal"><span class="small">${esc(t('checkin.phqValidationNote'))}</span></div>
        </div>

        <div class="stack-16">
          ${PHQ4_ITEMS.map((itemText, idx) => `
            <div class="card card-subtle stack-12">
              <p style="font-weight:600;font-size:16px;">${idx + 1}. ${esc(itemText)}</p>
              <div class="option-grid-2">
                ${[0, 1, 2, 3].map((score) => optionCardHtml({
                  attrs: `data-q="phq${idx}" data-val="${score}"`,
                  selected: String(answers[`phq${idx}`]) === String(score),
                  label: freqLabels[score] || String(score),
                })).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (step.id === 'impactSafety') {
      const impactVals = ['Not much', 'Some days', 'Most days', 'Every day'];
      const impactLabels = t('checkin.impactOptions') || impactVals;
      const safetyVals = [
        ['Yes', t('checkin.yes')],
        ['Not sure', t('checkin.notSure')],
        ['No', t('checkin.no')],
      ];

      bodyHtml = `
        <h1 class="student-heading" style="font-size:26px;line-height:34px;" tabindex="-1">${esc(t('checkin.impactTitle'))}</h1>
        <div class="stack-24">
          ${!answers.quickStart ? `
            <div class="stack-8">
              <strong class="small">${esc(t('checkin.impactQ'))}</strong>
              <div class="option-grid-2">
                ${impactVals.map((val, i) => optionCardHtml({
                  attrs: `data-q="impact" data-val="${esc(val)}"`,
                  selected: answers.impact === val,
                  label: impactLabels[i] || val,
                })).join('')}
              </div>
            </div>

            <div class="stack-8">
              <strong class="small">${esc(t('checkin.practicalUrgencyQ'))}</strong>
              <p class="helper">${esc(t('checkin.practicalUrgencyHelper'))}</p>
              <div class="option-grid-2">
                ${optionCardHtml({ attrs: 'data-q="practicalUrgency" data-val="yes"', selected: answers.practicalUrgency === 'yes', label: t('checkin.yes') })}
                ${optionCardHtml({ attrs: 'data-q="practicalUrgency" data-val="no"', selected: answers.practicalUrgency === 'no', label: t('checkin.no') })}
              </div>
            </div>
          ` : ''}

          <div class="stack-8">
            <strong class="small">${esc(t('checkin.safetyQ'))}</strong>
            <p class="helper">${esc(t('checkin.safetyHelper'))}</p>
            <div class="segmented-row">
              ${safetyVals.map(([val, label]) => optionCardHtml({
                attrs: `data-safety="${esc(val)}"`,
                selected: answers.safety === val,
                label,
              })).join('')}
            </div>
          </div>

          ${validationError ? `<div class="field-error" role="alert">${iconAlert()}<span>${esc(validationError)}</span></div>` : ''}
        </div>
      `;
    } else if (step.id === 'reachingOut') {
      const pickedBarriers = answers.barriers || [];
      const bLabels = t('checkin.barriersOptions') || {};
      const cLabels = t('checkin.contactOptions') || {};
      const tLabels = t('checkin.timingOptions') || {};
      const contactMethod = answers.contactMethod || null;
      const timing = answers.timing || null;
      const noteLen = (answers.extraNote || '').length;

      bodyHtml = `
        <div class="stack-8">
          <h1 class="student-heading" style="font-size:26px;line-height:34px;" tabindex="-1">${esc(t('checkin.reachingTitle'))}</h1>
          <p class="muted">${esc(t('checkin.reachingSub'))}</p>
        </div>

        <div class="stack-24">
          <div class="option-list">
            ${BARRIER_KEYS.map((bk) => optionCardHtml({
              attrs: `data-barrier="${esc(bk)}"`,
              selected: pickedBarriers.includes(bk),
              square: true,
              label: bLabels[bk] || bk,
            })).join('')}
          </div>

          <div class="stack-8">
            <strong class="small">${esc(t('checkin.contactMethodQ'))}</strong>
            <div class="option-grid-2">
              ${CONTACT_METHODS.map((cm) => optionCardHtml({
                attrs: `data-toggle-opt="contactMethod" data-val="${esc(cm)}"`,
                selected: contactMethod === cm,
                label: cLabels[cm] || cm,
              })).join('')}
            </div>
          </div>

          <div class="field">
            <label for="checkin-contact-detail">${esc(t('checkin.contactDetailLabel'))}</label>
            <input id="checkin-contact-detail" class="input" type="text" value="${esc(answers.contactDetail || '')}" placeholder="${esc(t('checkin.contactDetailPlaceholder'))}">
          </div>

          <div class="stack-8">
            <strong class="small">${esc(t('checkin.timingQ'))}</strong>
            <div class="segmented-row">
              ${TIMING_PREFS.map((tp) => optionCardHtml({
                attrs: `data-toggle-opt="timing" data-val="${esc(tp)}"`,
                selected: timing === tp,
                label: tLabels[tp] || tp,
              })).join('')}
            </div>
          </div>

          <div class="field">
            <div class="row-between">
              <label for="checkin-extra-note">${esc(t('checkin.extraNoteLabel'))}</label>
              <span class="caption tabular" id="checkin-extra-count">${esc(t('checkin.charGuide', { count: noteLen }))}</span>
            </div>
            <textarea id="checkin-extra-note" class="textarea" rows="3" maxlength="400" placeholder="${esc(t('checkin.extraNotePlaceholder'))}">${esc(answers.extraNote || '')}</textarea>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="checkin-page">
        <div class="checkin-main-col">
          <div class="row-between" style="margin-bottom:12px;">
            <span class="caption tabular">${esc(t('nav.stepCounter', { current: stepIdx + 1, total: steps.length }))}</span>
            <div class="row-wrap">
              <button type="button" class="btn-quiet" id="checkin-delete">${esc(t('nav.deleteAnswers'))}</button>
              <button type="button" class="btn-quiet" id="checkin-quick-exit">${esc(t('nav.quickExit'))}</button>
            </div>
          </div>
          <div class="progress-hairline" role="progressbar" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100">
            <div class="progress-hairline-fill" style="width:${progressPct}%;"></div>
          </div>

          <div class="card-raised checkin-card-min card-enter">
            <div class="stack-16">${bodyHtml}</div>
          </div>
        </div>

        ${renderSideSummaryHtml()}
      </div>

      <div class="sticky-action-bar">
        <div class="sticky-action-inner">
          <button type="button" class="btn-text" id="checkin-back">← ${esc(t('nav.back'))}</button>
          <div class="row-wrap">
            ${canSkip ? `<button type="button" class="btn-secondary" id="step-skip">${esc(t('nav.skip'))}</button>` : ''}
            <button type="button" class="btn-primary" id="step-continue">${esc(t('nav.continue'))}</button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#checkin-back')?.addEventListener('click', prevStep);
    container.querySelector('#checkin-delete')?.addEventListener('click', () => {
      deleteDraft();
      showToast(t('checkin.draftDeletedToast'));
      navigate('/');
    });
    container.querySelector('#checkin-quick-exit')?.addEventListener('click', onQuickExit);
    container.querySelector('#step-continue')?.addEventListener('click', tryAdvance);
    container.querySelector('#step-skip')?.addEventListener('click', skipCurrentStep);

    container.querySelector('#phq-skip-all')?.addEventListener('click', () => {
      validationError = '';
      answers.phqSkipped = true;
      persist();
      const updated = currentSteps();
      const impactIdx = updated.findIndex((s) => s.id === 'impactSafety');
      stepIdx = impactIdx >= 0 ? impactIdx : stepIdx + 1;
      persist();
      draw();
      window.scrollTo(0, 0);
    });

    container.querySelectorAll('[data-need]').forEach((btn) => {
      btn.addEventListener('click', () => {
        validationError = '';
        const key = btn.dataset.need;
        const curr = new Set(answers.needs || []);
        if (curr.has(key)) curr.delete(key);
        else curr.add(key);
        answers.needs = [...curr];
        persist();
        draw();
      });
    });

    container.querySelectorAll('[data-barrier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.barrier;
        const curr = new Set(answers.barriers || []);
        if (curr.has(key)) curr.delete(key);
        else curr.add(key);
        answers.barriers = [...curr];
        persist();
        draw();
      });
    });

    container.querySelectorAll('[data-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        validationError = '';
        answers[btn.dataset.q] = btn.dataset.val;
        persist();
        draw();
      });
    });

    container.querySelectorAll('[data-toggle-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.toggleOpt;
        const val = btn.dataset.val;
        answers[key] = answers[key] === val ? null : val;
        persist();
        draw();
      });
    });

    container.querySelector('#checkin-contact-detail')?.addEventListener('input', (e) => {
      answers.contactDetail = e.target.value;
      persist();
    });

    container.querySelector('#checkin-extra-note')?.addEventListener('input', (e) => {
      answers.extraNote = e.target.value.slice(0, 400);
      const cntEl = container.querySelector('#checkin-extra-count');
      if (cntEl) cntEl.textContent = t('checkin.charGuide', { count: answers.extraNote.length });
      persist();
    });

    container.querySelectorAll('[data-safety]').forEach((btn) => {
      btn.addEventListener('click', () => {
        validationError = '';
        const val = btn.dataset.safety;
        answers.safety = val;
        persist();
        if (val === 'No' || val === 'Not sure') {
          draw();
          openUrgent('/checkin');
        } else {
          draw();
        }
      });
    });
  }

  draw();
}
