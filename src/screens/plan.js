// Provisional Plan (Clean full-width accent bars without clipped corners, crisp connector lines, zero stray dots, bordered timing chips)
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
  initSegmentedControls,
  initials,
  showToast,
  teamBadge,
  translateTeamName,
} from '../ui/components.js';

function storyToDoorsVisual(ruleAnswers, cards) {
  const needLabels = t('checkin.needsOptions') || {};
  const topics = ruleAnswers.quickStart
    ? [t('landing.talkCta')]
    : (ruleAnswers.needs || []).map((k) => needLabels[k] || k);
  const topicText = topics.length ? topics : [t('plan.yourStoryLabel')];

  const n = Math.max(1, Math.min(3, cards.length));
  const targets = n === 1 ? [300] : n === 2 ? [150, 450] : [100, 300, 500];

  return `
    <div class="card card-subtle stack-12" style="padding:16px 20px;">
      <div class="row-between">
        <strong style="font-size:16px;color:var(--accent);">
          ${esc(t('plan.coordinatorTopLine', { person: cards[0]?.person || 'Riya Menon', count: cards.length }))}
        </strong>
        <span class="caption">${esc(t('plan.storyToDoorsTitle', { count: cards.length }))}</span>
      </div>

      <div class="stack-8" style="align-items:center;justify-items:center;gap:4px;">
        <div class="row-wrap" style="justify-content:center;">
          ${topicText.map((lbl) => `<span class="pill pill-info">${esc(lbl)}</span>`).join('')}
        </div>

        <svg class="story-doors-svg" viewBox="0 0 600 32" preserveAspectRatio="none" aria-hidden="true">
          ${targets.map((x) => `<path class="story-path" d="M300 2 C 300 18, ${x} 14, ${x} 30"/>`).join('')}
        </svg>

        <div class="row-wrap" style="justify-content:center;">
          ${cards.map((c) => teamBadge(c.service)).join('')}
        </div>
      </div>
    </div>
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
      <div class="wide-shell">
        <div class="row-between" style="margin-bottom:14px;">
          <button type="button" class="btn-text" id="plan-back">← ${esc(t('nav.back'))}</button>
          <span class="pill pill-info">${iconClock()}<span>${esc(t('plan.provisionalBadge'))}</span></span>
        </div>

        <div class="stack-16">
          <div class="stack-8" style="gap:4px;">
            <h1 class="student-heading" tabindex="-1">${esc(t('plan.title'))}</h1>
            <p class="muted">${esc(t('plan.subtitle'))}</p>
          </div>

          ${storyToDoorsVisual(ruleAnswers, plan.cards)}

          <!-- 3-Column Plan Cards (Clean overflow-hidden accent strip, zero corner clipping) -->
          <div class="plan-grid-3">
            ${plan.cards.map((card, idx) => {
              const meta = getTeamMeta(card.service);
              const primaryOpt = card.options[0];
              const dateStr = formatSlotDate(primaryOpt.inDays, primaryOpt.time);
              const eqOpt = card.options.find((o) => o.kind === 'equivalent');
              const checkBackDate = formatSlotDate(Math.min(2, Math.max(1, primaryOpt.inDays - 1)), '');

              return `
                <article class="card-raised card-hover plan-card stagger-item stagger-${Math.min(idx + 1, 6)}">
                  <div class="plan-card-accent" style="background:${esc(meta.color)};"></div>
                  <div class="plan-card-body">
                    <div class="stack-12">
                      <div class="row-between">
                        ${teamBadge(card.service)}
                        ${card.full ? `<span class="pill pill-amber">${iconClock()}<span>${esc(t('plan.serviceFullBadge'))}</span></span>` : ''}
                      </div>

                      <div style="display:flex;align-items:center;gap:12px;">
                        <div style="width:42px;height:42px;border-radius:999px;background:var(--accent-tint);color:var(--accent);display:flex;align-items:center;justify-content:center;font-weight:700;flex:none;">
                          ${esc(initials(card.person))}
                        </div>
                        <div>
                          <strong style="font-size:17px;display:block;">${esc(card.person)}</strong>
                          <span class="caption">${esc(translateTeamName(card.service))}</span>
                        </div>
                      </div>

                      <div class="card-subtle" style="padding:12px 14px;">
                        <div class="caption">${esc(t('plan.earliestLabel'))}</div>
                        <strong class="student-heading tabular" style="font-size:21px;line-height:28px;color:var(--text);display:block;margin-top:2px;">
                          ${esc(dateStr)}
                        </strong>
                      </div>

                      <div class="stack-8">
                        <span class="caption" style="font-weight:600;">${esc(t('plan.whyMatchedLabel'))}</span>
                        <ul class="stack-8" style="margin:0;padding:0;list-style:none;">
                          ${(card.reasons || [card.reason]).map((r) => `
                            <li style="display:flex;align-items:flex-start;gap:8px;">
                              <span style="color:var(--accent);flex:none;margin-top:3px;">${iconCheck()}</span>
                              <span class="small">${esc(r)}</span>
                            </li>
                          `).join('')}
                        </ul>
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
                  </div>
                </article>
              `;
            }).join('')}
          </div>

          <!-- Preferred Appointment Time (Visible borders & sliding segmented indicator when selected) -->
          <div class="card stack-12">
            <div class="row-between">
              <strong class="small">${esc(t('plan.timePrefTitle'))}</strong>
              ${!editingTime && timingPref ? `<button type="button" class="btn-text" style="min-height:36px;padding:4px 8px;" id="plan-edit-time">${esc(t('checkin.timingOptions.' + timingPref))}</button>` : ''}
            </div>
            ${editingTime ? `
              <div class="${timingPref ? 'seg-group rect' : 'segmented-row'}">
                ${timingPref ? '<span class="seg-thumb" aria-hidden="true"></span>' : ''}
                ${['morning', 'afternoon', 'anytime'].map((tp) => {
                  const sel = timingPref === tp;
                  if (timingPref) {
                    return `<button type="button" class="seg-btn no-thumb-fallback" data-timing="${esc(tp)}" aria-pressed="${sel}">${sel ? iconCheck(true) : ''}<span>${esc(t(`checkin.timingOptions.${tp}`))}</span></button>`;
                  }
                  return `<button type="button" class="choice-chip seg-rect" style="justify-content:center;" data-timing="${esc(tp)}" aria-pressed="false">${esc(t(`checkin.timingOptions.${tp}`))}</button>`;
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

    initSegmentedControls(container);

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
