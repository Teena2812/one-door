// Case Confirmation (600ms ring + check draw + halo pulse, staggered rise, morphing Copy ID button for 1.6s)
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
  const methodLabel = t(`checkin.confirmContactOptions.${caseRecord.contactPreference}`)
    || t(`checkin.contactOptions.${caseRecord.contactPreference}`)
    || caseRecord.contactPreference
    || t('checkin.confirmContactOptions.text');

  container.innerHTML = `
    <div class="checkin-shell" style="max-width:580px;padding-top:28px;">
      <div class="card-raised stack-24" style="padding:30px;">
        <div class="stack-12">
          <div class="row-wrap" style="gap:14px;">
            ${drawnCheckSvg()}
            <span class="pill pill-success">${iconCheck()}<span>${esc(t('confirm.badge'))}</span></span>
          </div>
          <h1 class="student-heading stagger-item stagger-1" style="font-size:30px;line-height:38px;" tabindex="-1">${esc(t('confirm.title'))}</h1>
        </div>

        <div class="card-subtle row-between stagger-item stagger-2">
          <div>
            <div class="caption">${esc(t('confirm.caseIdLabel'))}</div>
            <strong class="mono tabular" style="font-size:21px;">${esc(caseRecord.id)}</strong>
          </div>
          <button type="button" class="btn-secondary" style="min-height:42px;padding:6px 14px;font-size:14.5px;" id="copy-case-id">
            <span>${esc(t('confirm.copyBtn'))}</span>
          </button>
        </div>

        <div class="stack-12 stagger-item stagger-3">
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

        <div class="card stack-8 stagger-item stagger-4">
          <strong class="small">${esc(t('confirm.tonightTitle'))}</strong>
          <p class="small muted">${esc(tonightTip)}</p>
        </div>

        <div class="card-subtle stack-8 stagger-item stagger-5">
          <span class="caption">${esc(t('confirm.notifTitle'))}</span>
          <div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:10px 14px;font-size:15px;">
            ${esc(t('confirm.notifSample'))}
          </div>
          <span class="caption">${esc(t('confirm.notifExplain'))}</span>
        </div>

        <p class="small muted stagger-item stagger-6">${esc(t('confirm.day2Note'))}</p>

        <button type="button" class="btn-primary btn-full stagger-item stagger-6" id="confirm-view-case">${esc(t('confirm.viewCaseBtn'))}</button>
      </div>
    </div>
  `;

  let copyResetTimer = null;
  container.querySelector('#copy-case-id')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    navigator.clipboard?.writeText(caseRecord.id).catch(() => null);
    const rect = btn.getBoundingClientRect();
    if (rect.width > 0) btn.style.minWidth = `${Math.ceil(rect.width)}px`;
    btn.innerHTML = `${iconCheck(true)}<span>${esc(t('confirm.copied'))}</span>`;
    btn.style.background = 'var(--accent-tint)';
    btn.style.borderColor = 'var(--accent)';
    showToast(`${t('confirm.copied')}: ${caseRecord.id}`);
    clearTimeout(copyResetTimer);
    copyResetTimer = setTimeout(() => {
      if (!document.body.contains(btn)) return;
      btn.innerHTML = `<span>${esc(t('confirm.copyBtn'))}</span>`;
      btn.style.background = '';
      btn.style.borderColor = '';
    }, 1600);
  });

  container.querySelector('#confirm-view-case')?.addEventListener('click', () => {
    navigate('/case', { activeCaseId: caseRecord.id });
  });
}
