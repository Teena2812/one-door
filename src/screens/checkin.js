// Focus-mode Student Check-in (S1 Needs -> S2 Follow-ups & Deadline -> S3 PHQ-4 -> S4 Impact, Practical Urgency & Safety -> S5 Reaching out)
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
import { esc, iconCheck, showToast } from '../ui/components.js';

export function renderCheckin(container, { navigate, routeState = {}, openUrgent, onQuickExit }) {
  let draftState = loadDraft();
  let answers = {};
  let stepIdx = 0;
  let autoAdvanceTimer = null;

  function clearAutoAdvance() {
    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
  }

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

  function nextStep() {
    clearAutoAdvance();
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
    clearAutoAdvance();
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
    const complete = isStepComplete(step, answers);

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
        ${picked.length === 0 ? `<p class="helper">${esc(t('checkin.pickOneHelper'))}</p>` : ''}
        <button type="button" class="btn-primary btn-full" id="step-continue" ${complete ? '' : 'disabled'}>${esc(t('nav.continue'))}</button>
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

          <div class="stack-8">
            <strong class="small">${esc(t('checkin.leavingQ'))}</strong>
            <p class="helper">${esc(t('checkin.leavingHelper'))}</p>
            <div class="segmented-row">
              <button type="button" class="choice-chip${answers[`${needName}.leaving`] === 'yes' ? ' selected' : ''}" style="justify-content:center;" data-q="${esc(needName)}.leaving" data-val="yes" aria-pressed="${answers[`${needName}.leaving`] === 'yes'}">${esc(t('checkin.yes'))}</button>
              <button type="button" class="choice-chip${answers[`${needName}.leaving`] === 'no' ? ' selected' : ''}" style="justify-content:center;" data-q="${esc(needName)}.leaving" data-val="no" aria-pressed="${answers[`${needName}.leaving`] === 'no'}">${esc(t('checkin.no'))}</button>
            </div>
          </div>

          <div class="row-between">
            <button type="button" class="btn-text" id="step-skip">${esc(t('nav.skip'))}</button>
            <button type="button" class="btn-primary" id="step-continue" ${complete ? '' : 'disabled'}>${esc(t('nav.continue'))}</button>
          </div>
        </div>
      `;
    } else if (step.id === 'deadline') {
      const dlOpts = t('checkin.deadlineOptions');
      bodyHtml = `
        <h1 class="student-heading" style="font-size:26px;line-height:34px;" tabindex="-1">${esc(t('checkin.deadlineQ'))}</h1>
        <div class="option-list">
          ${[['week', dlOpts.week], ['month', dlOpts.month], ['no', dlOpts.no]].map(([val, label]) => {
            const sel = answers.deadline === val;
            return `<button type="button" class="option-row${sel ? ' selected' : ''}" data-auto-q="deadline" data-val="${esc(val)}" aria-pressed="${sel}">
              <span class="radio-dot"></span><span>${esc(label)}</span>
            </button>`;
          }).join('')}
        </div>
        <div class="row-between">
          <button type="button" class="btn-text" id="step-skip">${esc(t('nav.skip'))}</button>
          <button type="button" class="btn-primary" id="step-continue">${esc(t('nav.continue'))}</button>
        </div>
      `;
    } else if (step.id.startsWith('phq')) {
      const idx = step.phqIndex;
      const freqLabels = t('checkin.phqFreq');
      bodyHtml = `
        <div class="stack-8">
          <h1 class="student-heading" style="font-size:26px;line-height:34px;" tabindex="-1">${esc(t('checkin.phqTitle'))}</h1>
          <p class="small muted">${esc(t('checkin.phqIntro'))}</p>
          <div class="banner info"><span class="small">${esc(t('checkin.phqValidationNote'))}</span></div>
        </div>
        <div class="card stack-12">
          <p style="font-weight:600;font-size:17px;">${esc(PHQ4_ITEMS[idx])}</p>
          <div class="option-list">
            ${[0, 1, 2, 3].map((score) => {
              const sel = String(answers[`phq${idx}`]) === String(score);
              return `<button type="button" class="option-row${sel ? ' selected' : ''}" data-auto-q="phq${idx}" data-val="${score}" aria-pressed="${sel}">
                <span class="radio-dot"></span><span>${esc(freqLabels[score])}</span>
              </button>`;
            }).join('')}
          </div>
        </div>
        <div class="row-between">
          <button type="button" class="btn-text" id="phq-skip-all">${esc(t('nav.skipPart'))}</button>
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

          <button type="button" class="btn-primary btn-full" id="step-continue" ${complete ? '' : 'disabled'}>${esc(t('nav.continue'))}</button>
        </div>
      `;
    } else if (step.id === 'reachingOut') {
      const pickedBarriers = answers.barriers || [];
      const bLabels = t('checkin.barriersOptions');
      const cLabels = t('checkin.contactOptions');
      const tLabels = t('checkin.timingOptions');
      const contactMethod = answers.contactMethod || 'text';
      const timing = answers.timing || 'anytime';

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
                return `<button type="button" class="choice-chip${sel ? ' selected' : ''}" data-q="contactMethod" data-val="${esc(cm)}" aria-pressed="${sel}">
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
                return `<button type="button" class="choice-chip${sel ? ' selected' : ''}" style="justify-content:center;" data-q="timing" data-val="${esc(tp)}" aria-pressed="${sel}">${esc(tLabels[tp])}</button>`;
              }).join('')}
            </div>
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
        <div class="progress-hairline" role="progressbar" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-hairline-fill" style="width:${progressPct}%;"></div>
        </div>
        <div style="margin-bottom:16px;">
          <span class="pill pill-neutral">${esc(t('checkin.promisePill'))}</span>
        </div>
        <div class="stack-16">${bodyHtml}</div>
      </div>
    `;

    container.querySelector('#checkin-back')?.addEventListener('click', prevStep);
    container.querySelector('#checkin-delete')?.addEventListener('click', () => {
      clearAutoAdvance();
      deleteDraft();
      showToast(t('checkin.draftDeletedToast'));
      navigate('/');
    });
    container.querySelector('#checkin-quick-exit')?.addEventListener('click', onQuickExit);
    container.querySelector('#step-continue')?.addEventListener('click', nextStep);
    container.querySelector('#step-skip')?.addEventListener('click', nextStep);

    container.querySelector('#phq-skip-all')?.addEventListener('click', () => {
      clearAutoAdvance();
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
        answers[btn.dataset.q] = btn.dataset.val;
        persist();
        draw();
      });
    });

    container.querySelectorAll('[data-auto-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clearAutoAdvance();
        answers[btn.dataset.autoQ] = btn.dataset.val;
        persist();
        draw();
        autoAdvanceTimer = setTimeout(() => nextStep(), 220);
      });
    });

    container.querySelectorAll('[data-safety]').forEach((btn) => {
      btn.addEventListener('click', () => {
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
