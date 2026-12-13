// Provisional Plan ("Your plan", 3-column grid, "One story -> N doors" visual, coordinator line, honest dates & busy fallbacks)
import { t } from '../locales/index.js';
import { toRuleAnswers } from '../core/checkinConfig.js';
import { buildProvisionalPlan } from '../core/ruleEngine.js';
import { getCapacityMap } from '../core/capacityService.js';
import { loadDraft, saveDraft } from '../core/caseService.js';
import {
  esc,
  formatSlotDate,
  getTeamMeta,
  iconCheck,
  iconClock,
  initials,
  showToast,
  teamBadge,
  translateTeamName,
} from '../ui/components.js';

function storyToDoorsSvg(count) {
  const n = Math.max(1, Math.min(3, count));
  const targets = n === 1 ? [300] : n === 2 ? [150, 450] : [100, 300, 500];
  return `
    <svg class="story-doors-svg" viewBox="0 0 600 42" preserveAspectRatio="none" aria-hidden="true">
      <circle cx="300" cy="5" r="4" fill="var(--accent)"/>
      ${targets.map((x) => `<path class="story-path" d="M300 7 C 300 24, ${x} 18, ${x} 39"/>`).join('')}
      ${targets.map((x) => `<circle cx="${x}" cy="38" r="3" fill="var(--accent)"/>`).join('')}
    </svg>
  `;
}

export function renderPlan(container, { navigate, routeState = {} }) {
  const draft = loadDraft() || {};
  if (!routeState.answers && !draft.answers) {
    navigate('/checkin', { fresh: true });
    return;
  }
  const rawAnswers = routeState.answers || draft.answers;
  const excludedTeams = routeState.excludedTeams || draft.excludedTeams || [];
  let timingPref = rawAnswers.timing || null;
  let editingTime = !timingPref;

  function draw() {
    const ruleAnswers = toRuleAnswers({ ...rawAnswers, timing: timingPref });
    const capacityMap = getCapacityMap();
    const plan = buildProvisionalPlan(ruleAnswers, capacityMap, excludedTeams);

    container.innerHTML = `
      <div class="wide-shell card-enter">
        <div class="row-between" style="margin-bottom:18px;">
          <button type="button" class="btn-text" id="plan-back">← ${esc(t('nav.back'))}</button>
          <span class="pill pill-info">${iconClock()}<span>${esc(t('plan.provisionalBadge'))}</span></span>
        </div>

        <div class="stack-24">
          <div class="stack-8">
            <h1 class="student-heading" tabindex="-1">${esc(t('plan.title'))}</h1>
            <p class="muted">${esc(t('plan.subtitle'))}</p>
          </div>

          <!-- Coordinator promise + One Story -> N Doors connector visual -->
          <div class="card card-subtle stack-12">
            <div class="row-between">
              <strong style="font-size:16px;color:var(--accent);">
                ${esc(t('plan.coordinatorTopLine', { person: plan.coordinator, count: plan.cards.length }))}
              </strong>
              <span class="caption">${esc(t('plan.storyToDoorsTitle', { count: plan.cards.length }))}</span>
            </div>
            ${storyToDoorsSvg(plan.cards.length)}
          </div>

          <!-- 3-Column Plan Cards -->
          <div class="plan-grid-3">
            ${plan.cards.map((card) => {
              const meta = getTeamMeta(card.service);
              const primaryOpt = card.options[0];
              const dateStr = formatSlotDate(primaryOpt.inDays, primaryOpt.time);
              const eqOpt = card.options.find((o) => o.kind === 'equivalent');
              const checkBackDate = formatSlotDate(Math.min(2, Math.max(1, primaryOpt.inDays - 1)), '');

              return `
                <article class="card-raised card-hover stack-12" style="border-top:4px solid ${esc(meta.color)};display:flex;flex-direction:column;justify-content:space-between;">
                  <div class="stack-12">
                    <div class="row-between">
                      ${teamBadge(card.service)}
                      ${card.full ? `<span class="pill pill-amber">${iconClock()}<span>${esc(t('plan.serviceFullBadge'))}</span></span>` : ''}
                    </div>

                    <div style="display:flex;align-items:center;gap:12px;">
                      <div style="width:44px;height:44px;border-radius:999px;background:var(--accent-tint);color:var(--accent);display:flex;align-items:center;justify-content:center;font-weight:700;flex:none;">
                        ${esc(initials(card.person))}
                      </div>
                      <div>
                        <strong style="font-size:17px;display:block;">${esc(card.person)}</strong>
                        <span class="caption">${esc(translateTeamName(card.service))}</span>
                      </div>
                    </div>

                    <!-- Earliest working-day date (largest bold datum on card) -->
                    <div class="card-subtle" style="padding:12px 14px;">
                      <div class="caption">${esc(t('plan.earliestLabel'))}</div>
                      <strong class="student-heading tabular" style="font-size:22px;line-height:28px;color:var(--text);display:block;margin-top:2px;">
                        ${esc(dateStr)}
                      </strong>
                    </div>

                    <!-- Why this team (tick bullet) -->
                    <div class="stack-8">
                      <span class="caption" style="font-weight:600;">${esc(t('plan.whyMatchedLabel'))}</span>
                      <div style="display:flex;align-items:flex-start;gap:8px;">
                        <span style="color:var(--accent);flex:none;margin-top:3px;">${iconCheck()}</span>
                        <span class="small">${esc(card.reason)}</span>
                      </div>
                    </div>

                    ${card.full ? `
                      <div class="banner amber" style="flex-direction:column;gap:8px;">
                        <p class="small" style="font-weight:600;">${esc(t('plan.serviceFullMsg', { days: primaryOpt.inDays, date: dateStr }))}</p>
                        ${primaryOpt.interimAction ? `<p class="small"><strong>${esc(t('plan.interimLabel'))}</strong> ${esc(primaryOpt.interimAction)}</p>` : ''}
                        <p class="caption"><strong>${esc(t('plan.checkBackLabel'))}</strong> ${esc(checkBackDate)}</p>
                        ${eqOpt ? `<p class="caption"><strong>${esc(t('plan.fallbackEquivalent', { team: translateTeamName(eqOpt.team), date: formatSlotDate(eqOpt.inDays, eqOpt.time) }))}</strong></p>` : ''}
                        <p class="caption">${esc(t('plan.fallbackTele'))}</p>
                      </div>
                    ` : ''}
                  </div>
                </article>
              `;
            }).join('')}
          </div>

          <!-- Single Preferred Appointment Time Selector -->
          <div class="card stack-12">
            <div class="row-between">
              <strong class="small">${esc(t('plan.timePrefTitle'))}</strong>
              ${!editingTime && timingPref ? `<button type="button" class="btn-text" style="min-height:36px;padding:4px 8px;" id="plan-edit-time">${esc(t('checkin.timingOptions.' + timingPref))}</button>` : ''}
            </div>
            ${editingTime ? `
              <div class="segmented-row">
                ${['morning', 'afternoon', 'anytime'].map((tp) => {
                  const sel = timingPref === tp;
                  return `<button type="button" class="choice-chip seg-rect${sel ? ' selected' : ''}" style="justify-content:center;" data-timing="${esc(tp)}" aria-pressed="${sel}">${esc(t(`checkin.timingOptions.${tp}`))}</button>`;
                }).join('')}
              </div>
            ` : `
              <p class="small muted">${esc(t('plan.timePrefChosen', { pref: t(`checkin.timingOptions.${timingPref}`) }))}</p>
            `}
            <p class="caption">${esc(t('plan.expectations'))}</p>
          </div>

          <div>
            <button type="button" class="btn-primary" style="min-width:260px;" id="plan-to-summary">${esc(t('plan.reviewSummaryBtn'))}</button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#plan-back')?.addEventListener('click', () => navigate('/checkin'));
    container.querySelector('#plan-edit-time')?.addEventListener('click', () => {
      editingTime = true;
      draw();
    });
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
