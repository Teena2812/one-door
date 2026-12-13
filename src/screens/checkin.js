// Focus-mode Student Check-in (Consistent Continue advancement, "Step X of Y", leaving asked once, no preselected contact)
import { t } from '../locales/index.js';
import {
  NEED_KEYS,
  PHQ4_ITEMS,
  BARRIER_KEYS,
  CONTACT_METHODS,
  TIMING_PREFS,
  getVisibleSteps,
  isStepComplete,
} from '../core/checkinConfig.js';
import { saveDraft, loadDraft, deleteDraft } from '../core/caseService.js';
import { esc, iconCheck, iconAlert, showToast } from '../ui/components.js';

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

  function draw() {
    const steps = currentSteps();
    if (stepIdx >= steps.length) stepIdx = Math.max(0, steps.length - 1);
    const step = steps[stepIdx];
    const progressPct = Math.round(((stepIdx + 1) / steps.length) * 100);

    let bodyHtml = '';

    if (step.id === 'needs') {
      const picked = answers.needs || [];
      const needLabels = t('checkin.needsOptions');
      bodyHtml = `
        <h1 class="student-heading" style="font-size:28px;line-height:36px;" tabindex="-1">${esc(t('checkin.needsTitle'))}</h1>
        <p class="muted">${esc(t('checkin.needsSub'))}</p>
        <div class="chips-grid-2">
          ${NEED_KEYS.map((k) => {
            const sel = picked.includes(k);
            return `<button type="button" class="choice-chip${sel ? ' selected' : ''}" data-need="${esc(k)}" aria-pressed="${sel}">
              <span>${esc(needLabels[k] || k)}</span>
              ${sel ? iconCheck() : ''}
            </button>`;
          }).join('')}
        </div>
        ${validationError ? `<div class="field-error" role="alert">${iconAlert()}<span>${esc(validationError)}</span></div>` : `<p class="helper">${esc(t('checkin.pickOneHelper'))}</p>`}
        <button type="button" class="btn-primary btn-full" id="step-continue">${esc(t('nav.continue'))}</button>
      `;
    } else if (step.need) {
      const needName = step.need;
      const needLabel = t(`checkin.needsOptions.${needName}`) || needName;
      const stressVals = ['Not stressed', 'A little', 'Quite', 'Very'];
      const stressLabels = t('checkin.stressOptions');
      const stressQ = needName === 'Money' ? t('checkin.moneyStress') : t('checkin.otherStress');

      bodyHtml = `
        <h1 class="student-heading" style="font-size:26px;line-height:34px;" tabindex="-1">${esc(t('checkin.followUpTitle'))} ${esc(needLabel)}</h1>
        <div class="stack-24">
          <div class="stack-8">
            <strong class="small">${esc(stressQ)}</strong>
            <div class="option-list">
              ${stressVals.map((val, i) => {
                const sel = answers[`${needName}.stress`] === val;
                return `<button type="button" class="option-row${sel ? ' selected' : ''}" data-q="${esc(needName)}.stress" data-val="${esc(val)}" aria-pressed="${sel}">
                  <span class="radio-dot"></span><span>${esc(stressLabels[i] || val)}</span>
                </button>`;
              }).join('')}
            </div>
          </div>

          ${needName === 'Money' ? `
            <div class="stack-8">
              <strong class="small">${esc(t('checkin.missedBill'))}</strong>
              <div class="segmented-row">
                <button type="button" class="choice-chip${answers['Money.missedBill'] === 'yes' ? ' selected' : ''}" style="justify-content:center;" data-q="Money.missedBill" data-val="yes" aria-pressed="${answers['Money.missedBill'] === 'yes'}">${esc(t('checkin.yes'))}</button>
                <button type="button" class="choice-chip${answers['Money.missedBill'] === 'no' ? ' selected' : ''}" style="justify-content:center;" data-q="Money.missedBill" data-val="no" aria-pressed="${answers['Money.missedBill'] === 'no'}">${esc(t('checkin.no'))}</button>
              </div>
            </div>
          ` : ''}

          ${validationError ? `<div class="field-error" role="alert">${iconAlert()}<span>${esc(validationError)}</span></div>` : ''}

          <div class="row-between">
            <button type="button" class="btn-text" id="step-skip">${esc(t('nav.skip'))}</button>
            <button type="button" class="btn-primary" id="step-continue">${esc(t('nav.continue'))}</button>
          </div>
        </div>
      `;
    } else if (step.id === 'courseDeadline') {
      const dlOpts = t('checkin.deadlineOptions');
      bodyHtml = `
        <h1 class="student-heading" style="font-size:26px;line-height:34px;" tabindex="-1">${esc(t('checkin.courseDeadlineTitle'))}</h1>
        <div class="stack-24">
          <div class="stack-8">
            <strong class="small">${esc(t('checkin.leavingQ'))}</strong>
            <p class="helper">${esc(t('checkin.leavingHelper'))}</p>
            <div class="segmented-row">
              <button type="button" class="choice-chip${answers.leavingCourse === 'yes' ? ' selected' : ''}" style="justify-content:center;" data-q="leavingCourse" data-val="yes" aria-pressed="${answers.leavingCourse === 'yes'}">${esc(t('checkin.yes'))}</button>
              <button type="button" class="choice-chip${answers.leavingCourse === 'no' ? ' selected' : ''}" style="justify-content:center;" data-q="leavingCourse" data-val="no" aria-pressed="${answers.leavingCourse === 'no'}">${esc(t('checkin.no'))}</button>
            </div>
          </div>

          <div class="stack-8">
            <strong class="small">${esc(t('checkin.deadlineQ'))}</strong>
            <div class="option-list">
              ${[['week', dlOpts.week], ['month', dlOpts.month], ['no', dlOpts.no]].map(([val, label]) => {
                const sel = answers.deadline === val;
                return `<button type="button" class="option-row${sel ? ' selected' : ''}" data-q="deadline" data-val="${esc(val)}" aria-pressed="${sel}">
                  <span class="radio-dot"></span><span>${esc(label)}</span>
                </button>`;
              }).join('')}
            </div>
          </div>

          <div class="row-between">
            <button type="button" class="btn-text" id="step-skip">${esc(t('nav.skip'))}</button>
            <button type="button" class="btn-primary" id="step-continue">${esc(t('nav.continue'))}</button>
          </div>
        </div>
      `;
    } else if (step.id.startsWith('phq')) {
      const idx = step.phqIndex;
      const freqLabels = t('checkin.phqFreq');
      bodyHtml = `
        <div class="stack-8">
          <h1 class="student-heading" style="font-size:26px;line-height:34px;" tabindex="-1">${esc(t('checkin.phqTitle'))} (${idx + 1}/4)</h1>
          <p class="small muted">${esc(t('checkin.phqIntro'))}</p>
          <p class="caption">${esc(t('checkin.phqWhyLine'))}</p>
          <div class="banner info"><span class="small">${esc(t('checkin.phqValidationNote'))}</span></div>
        </div>
        <div class="card stack-12">
          <p style="font-weight:600;font-size:17px;">${esc(PHQ4_ITEMS[idx])}</p>
          <div class="option-list">
            ${[0, 1, 2, 3].map((score) => {
              const sel = String(answers[`phq${idx}`]) === String(score);
              return `<button type="button" class="option-row${sel ? ' selected' : ''}" data-q="phq${idx}" data-val="${score}" aria-pressed="${sel}">
                <span class="radio-dot"></span><span>${esc(freqLabels[score])}</span>
              </button>`;
            }).join('')}
          </div>
        </div>
        <div class="row-between">
          <div class="row-wrap">
            <button type="button" class="btn-text" id="step-skip">${esc(t('nav.skip'))}</button>
            <button type="button" class="btn-quiet" id="phq-skip-all">${esc(t('nav.skipPart'))}</button>
          </div>
          <button type="button" class="btn-primary" id="step-continue">${esc(t('nav.continue'))}</button>
        </div>
      `;
    } else if (step.id === 'impactSafety') {
      const impactVals = ['Not much', 'Some days', 'Most days', 'Every day'];
      const impactLabels = t('checkin.impactOptions');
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
              <div class="option-list">
                ${impactVals.map((val, i) => {
                  const sel = answers.impact === val;
                  return `<button type="button" class="option-row${sel ? ' selected' : ''}" data-q="impact" data-val="${esc(val)}" aria-pressed="${sel}">
                    <span class="radio-dot"></span><span>${esc(impactLabels[i] || val)}</span>
                  </button>`;
                }).join('')}
              </div>
            </div>

            <div class="stack-8">
              <strong class="small">${esc(t('checkin.practicalUrgencyQ'))}</strong>
              <p class="helper">${esc(t('checkin.practicalUrgencyHelper'))}</p>
              <div class="segmented-row">
                <button type="button" class="choice-chip${answers.practicalUrgency === 'yes' ? ' selected' : ''}" style="justify-content:center;" data-q="practicalUrgency" data-val="yes" aria-pressed="${answers.practicalUrgency === 'yes'}">${esc(t('checkin.yes'))}</button>
                <button type="button" class="choice-chip${answers.practicalUrgency === 'no' ? ' selected' : ''}" style="justify-content:center;" data-q="practicalUrgency" data-val="no" aria-pressed="${answers.practicalUrgency === 'no'}">${esc(t('checkin.no'))}</button>
              </div>
            </div>
          ` : ''}

          <div class="stack-8">
            <strong class="small">${esc(t('checkin.safetyQ'))}</strong>
            <p class="helper">${esc(t('checkin.safetyHelper'))}</p>
            <div class="segmented-row">
              ${safetyVals.map(([val, label]) => {
                const sel = answers.safety === val;
                return `<button type="button" class="choice-chip${sel ? ' selected' : ''}" style="justify-content:center;" data-safety="${esc(val)}" aria-pressed="${sel}">${esc(label)}</button>`;
              }).join('')}
            </div>
          </div>

          ${validationError ? `<div class="field-error" role="alert">${iconAlert()}<span>${esc(validationError)}</span></div>` : ''}

          <button type="button" class="btn-primary btn-full" id="step-continue">${esc(t('nav.continue'))}</button>
        </div>
      `;
    } else if (step.id === 'reachingOut') {
      const pickedBarriers = answers.barriers || [];
      const bLabels = t('checkin.barriersOptions');
      const cLabels = t('checkin.contactOptions');
      const tLabels = t('checkin.timingOptions');
      const contactMethod = answers.contactMethod || null; // Never preselected
      const timing = answers.timing || null;               // Never preselected

      bodyHtml = `
        <h1 class="student-heading" style="font-size:26px;line-height:34px;" tabindex="-1">${esc(t('checkin.reachingTitle'))}</h1>
        <p class="muted">${esc(t('checkin.reachingSub'))}</p>
        <div class="stack-24">
          <div class="option-list">
            ${BARRIER_KEYS.map((bk) => {
              const sel = pickedBarriers.includes(bk);
              return `<button type="button" class="choice-chip${sel ? ' selected' : ''}" style="border-radius:12px;" data-barrier="${esc(bk)}" aria-pressed="${sel}">
                <span>${esc(bLabels[bk])}</span>
                ${sel ? iconCheck() : ''}
              </button>`;
            }).join('')}
          </div>

          <div class="stack-8">
            <strong class="small">${esc(t('checkin.contactMethodQ'))}</strong>
            <div class="chips-grid-2">
              ${CONTACT_METHODS.map((cm) => {
                const sel = contactMethod === cm;
                return `<button type="button" class="choice-chip${sel ? ' selected' : ''}" style="border-radius:12px;" data-toggle-opt="contactMethod" data-val="${esc(cm)}" aria-pressed="${sel}">
                  <span>${esc(cLabels[cm])}</span>
                  ${sel ? iconCheck() : ''}
                </button>`;
              }).join('')}
            </div>
          </div>

          <div class="stack-8">
            <strong class="small">${esc(t('checkin.timingQ'))}</strong>
            <div class="segmented-row">
              ${TIMING_PREFS.map((tp) => {
                const sel = timing === tp;
                return `<button type="button" class="choice-chip seg-rect${sel ? ' selected' : ''}" style="justify-content:center;" data-toggle-opt="timing" data-val="${esc(tp)}" aria-pressed="${sel}">${esc(tLabels[tp])}</button>`;
              }).join('')}
            </div>
          </div>

          <div class="field">
            <label for="checkin-extra-note">${esc(t('checkin.extraNoteLabel'))}</label>
            <textarea id="checkin-extra-note" class="textarea" rows="2" placeholder="${esc(t('checkin.extraNotePlaceholder'))}">${esc(answers.extraNote || '')}</textarea>
          </div>

          <div class="row-between">
            <button type="button" class="btn-text" id="step-skip">${esc(t('nav.skip'))}</button>
            <button type="button" class="btn-primary" id="step-continue">${esc(t('nav.continue'))}</button>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="checkin-shell screen-enter">
        <div class="checkin-nav">
          <button type="button" class="btn-text" id="checkin-back">← ${esc(t('nav.back'))}</button>
          <div class="row-wrap">
            <button type="button" class="btn-quiet" id="checkin-delete">${esc(t('nav.deleteAnswers'))}</button>
            <button type="button" class="btn-quiet" id="checkin-quick-exit">${esc(t('nav.quickExit'))}</button>
          </div>
        </div>
        <div class="row-between" style="margin-bottom:6px;">
          <span class="caption tabular">${esc(t('nav.stepCounter', { current: stepIdx + 1, total: steps.length }))}</span>
          <span class="pill pill-neutral">${esc(t('checkin.promisePill'))}</span>
        </div>
        <div class="progress-hairline" role="progressbar" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-hairline-fill" style="width:${progressPct}%;"></div>
        </div>
        <div class="stack-16">${bodyHtml}</div>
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

    container.querySelector('#checkin-extra-note')?.addEventListener('input', (e) => {
      answers.extraNote = e.target.value;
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
          openUrgent();
        } else {
          draw();
        }
      });
    });
  }

  draw();
}
