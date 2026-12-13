// Case Confirmation (Calm drawn check animation, Case ID copy, coordinator + supporting teams, identical date)
import { t } from '../locales/index.js';
import { TIPS } from '../config/rules.config.js';
import { getCaseById } from '../core/caseService.js';
import { drawnCheckSvg, esc, iconCheck, showToast, teamBadge, translateTeamName } from '../ui/components.js';

export function renderConfirm(container, { navigate, routeState = {} }) {
  const caseRecord = getCaseById(routeState.caseId);
  if (!caseRecord) {
    navigate('/case');
    return;
  }

  const tipKey = caseRecord.needs?.find((n) => t(`tips.${n}`)) || 'default';
  const tonightTip = t(`tips.${tipKey}`) || TIPS[tipKey] || TIPS.default;
  const coordinatorTeam = caseRecord.subTasks?.[0]?.team || caseRecord.teams[0] || 'Wellbeing Advisers';
  const otherTeams = caseRecord.teams.slice(1).map((tm) => translateTeamName(tm));
  const methodLabel = t(`checkin.contactOptions.${caseRecord.contactPreference}`) || caseRecord.contactPreference || t('checkin.contactOptions.text');

  container.innerHTML = `
    <div class="checkin-shell card-enter" style="max-width:580px;padding-top:28px;">
      <div class="card-raised stack-24" style="padding:30px;">
        <div class="stack-12">
          <div class="row-wrap">
            ${drawnCheckSvg()}
            <span class="pill pill-success">${iconCheck()}<span>${esc(t('confirm.badge'))}</span></span>
          </div>
          <h1 class="student-heading" style="font-size:30px;line-height:38px;" tabindex="-1">${esc(t('confirm.title'))}</h1>
        </div>

        <div class="card-subtle row-between">
          <div>
            <div class="caption">${esc(t('confirm.caseIdLabel'))}</div>
            <strong class="mono" style="font-size:21px;">${esc(caseRecord.id)}</strong>
          </div>
          <button type="button" class="btn-secondary" style="min-height:42px;padding:6px 14px;font-size:14.5px;" id="copy-case-id">
            ${esc(t('confirm.copyBtn'))}
          </button>
        </div>

        <div class="stack-12">
          <div class="row-wrap">
            ${caseRecord.teams.map((tm) => teamBadge(tm)).join('')}
          </div>
          <p style="font-size:17px;line-height:25px;">
            ${esc(t('confirm.whoLine', {
              person: caseRecord.coordinator,
              coordinatorTeam: translateTeamName(coordinatorTeam),
              when: caseRecord.nextDateText,
              method: methodLabel,
            }))}
          </p>
          ${otherTeams.length > 0 ? `
            <p class="small muted">${esc(t('confirm.alsoSupporting', { teams: otherTeams.join(', ') }))}</p>
          ` : ''}
        </div>

        <div class="card stack-8">
          <strong class="small">${esc(t('confirm.tonightTitle'))}</strong>
          <p class="small muted">${esc(tonightTip)}</p>
        </div>

        <div class="card-subtle stack-8">
          <span class="caption">${esc(t('confirm.notifTitle'))}</span>
          <div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:10px 14px;font-size:15px;">
            ${esc(t('confirm.notifSample'))}
          </div>
          <span class="caption">${esc(t('confirm.notifExplain'))}</span>
        </div>

        <p class="small muted">${esc(t('confirm.day2Note'))}</p>

        <button type="button" class="btn-primary btn-full" id="confirm-view-case">${esc(t('confirm.viewCaseBtn'))}</button>
      </div>
    </div>
  `;

  container.querySelector('#copy-case-id')?.addEventListener('click', () => {
    navigator.clipboard?.writeText(caseRecord.id).catch(() => null);
    showToast(`${t('confirm.copied')}: ${caseRecord.id}`);
  });

  container.querySelector('#confirm-view-case')?.addEventListener('click', () => {
    navigate('/case', { activeCaseId: caseRecord.id });
  });
}
