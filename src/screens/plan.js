// S6 Provisional Plan screen (shows named person, team, honest earliest date + fallback ladder when Full)
import { t } from '../locales/index.js';
import { toRuleAnswers } from '../core/checkinConfig.js';
import { buildProvisionalPlan } from '../core/ruleEngine.js';
import { getCapacityMap } from '../core/capacityService.js';
import { loadDraft, saveDraft } from '../core/caseService.js';
import { esc, formatSlotDate, initials, showToast, iconClock, iconCheck } from '../ui/components.js';

export function renderPlan(container, { navigate, routeState = {} }) {
  const draft = loadDraft() || {};
  if (!routeState.answers && !draft.answers) {
    navigate('/checkin', { fresh: true });
    return;
  }
  const rawAnswers = routeState.answers || draft.answers;
  const excludedTeams = routeState.excludedTeams || draft.excludedTeams || [];
  let timingPref = rawAnswers.timing || 'anytime';

  function draw() {
    const ruleAnswers = toRuleAnswers({ ...rawAnswers, timing: timingPref });
    const capacityMap = getCapacityMap();
    const plan = buildProvisionalPlan(ruleAnswers, capacityMap, excludedTeams);

    container.innerHTML = `
      <div class="checkin-shell screen-enter" style="max-width:560px;">
        <div class="checkin-nav">
          <button type="button" class="btn-text" id="plan-back">← ${esc(t('nav.back'))}</button>
          <span class="pill pill-info">${iconClock()}<span>${esc(t('plan.provisionalBadge'))}</span></span>
        </div>

        <div class="stack-16">
          <div class="stack-8">
            <h1 class="student-heading" style="font-size:28px;line-height:36px;" tabindex="-1">${esc(t('plan.title'))}</h1>
            <p class="small muted">${esc(t('plan.subtitle'))}</p>
          </div>

          ${plan.cards.length > 1 ? `
            <div class="banner info">${iconCheck()}<span>${esc(t('plan.twoCardsNote', { count: plan.cards.length }))}</span></div>
          ` : ''}

          <div class="stack-16">
            ${plan.cards.map((card) => {
              const primaryOpt = card.options[0];
              const dateStr = formatSlotDate(primaryOpt.inDays, primaryOpt.time);
              const eqOpt = card.options.find((o) => o.kind === 'equivalent');

              return `
                <article class="card-raised stack-12">
                  <div class="row-between">
                    <span class="caption">${esc(t('plan.forNeed'))}</span>
                    ${card.full ? `<span class="pill pill-warning">${iconClock()}<span>${esc(t('plan.serviceFullBadge'))}</span></span>` : ''}
                  </div>

                  <div style="display:flex;align-items:center;gap:14px;">
                    <div style="width:48px;height:48px;border-radius:999px;background:var(--accent-tint);color:var(--accent);display:flex;align-items:center;justify-content:center;font-weight:600;flex:none;">
                      ${esc(initials(card.person))}
                    </div>
                    <div>
                      <strong style="font-size:18px;display:block;">${esc(card.person)}</strong>
                      <span class="small muted">${esc(card.service)}</span>
                    </div>
                  </div>

                  <div class="card-subtle" style="padding:12px 14px;">
                    <div class="row-between">
                      <span class="small muted">${esc(t('plan.earliestLabel'))}</span>
                      <strong class="tabular">${esc(dateStr)}</strong>
                    </div>
                    ${plan.cards.length > 1 ? `
                      <div class="row-between" style="margin-top:6px;">
                        <span class="small muted">${esc(t('plan.coordinatorLabel'))}</span>
                        <span class="small">${esc(plan.coordinator)}</span>
                      </div>
                    ` : ''}
                  </div>

                  ${card.full ? `
                    <div class="stack-8" style="border-top:1px solid var(--border);padding-top:12px;">
                      <p class="small">${esc(t('plan.serviceFullMsg', { days: primaryOpt.inDays, date: dateStr }))}</p>
                      <ul class="stack-8" style="margin:0;padding-left:18px;">
                        ${eqOpt ? `<li class="small"><strong>${esc(t('plan.fallbackEquivalent', { team: eqOpt.team, days: eqOpt.inDays }))}</strong></li>` : ''}
                        <li class="small muted">${esc(t('plan.fallbackSelfHelp'))}</li>
                        <li class="small muted">${esc(t('plan.fallbackTele'))}</li>
                      </ul>
                    </div>
                  ` : ''}
                </article>
              `;
            }).join('')}
          </div>

          <div class="card stack-12">
            <strong class="small">${esc(t('plan.changeTimeLabel'))}</strong>
            <div class="segmented-row">
              ${['morning', 'afternoon', 'anytime'].map((tp) => {
                const sel = timingPref === tp;
                return `<button type="button" class="choice-chip${sel ? ' selected' : ''}" style="justify-content:center;" data-timing="${esc(tp)}" aria-pressed="${sel}">${esc(t(`checkin.timingOptions.${tp}`))}</button>`;
              }).join('')}
            </div>
            <p class="caption">${esc(t('plan.expectations'))}</p>
          </div>

          <button type="button" class="btn-primary btn-full" id="plan-to-summary">${esc(t('plan.reviewSummaryBtn'))}</button>
        </div>
      </div>
    `;

    container.querySelector('#plan-back')?.addEventListener('click', () => navigate('/checkin'));
    container.querySelectorAll('[data-timing]').forEach((btn) => {
      btn.addEventListener('click', () => {
        timingPref = btn.dataset.timing;
        rawAnswers.timing = timingPref;
        saveDraft({ ...draft, answers: rawAnswers, excludedTeams });
        showToast(t('plan.rescheduleSaved'));
        draw();
      });
    });

    container.querySelector('#plan-to-summary')?.addEventListener('click', () => {
      navigate('/summary', { answers: rawAnswers, excludedTeams, plan });
    });
  }

  draw();
}
