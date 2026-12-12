// S8 Confirmation + "One thing to do tonight" + Neutral Lock-screen Notification Preview
import { t } from '../locales/index.js';
import { TIPS } from '../config/rules.config.js';
import { getCaseById } from '../core/caseService.js';
import { esc, iconCheck, showToast } from '../ui/components.js';

export function renderConfirm(container, { navigate, routeState = {} }) {
  const caseRecord = getCaseById(routeState.caseId);
  if (!caseRecord) {
    navigate('/case');
    return;
  }

  const tipKey = caseRecord.needs?.find((n) => t(`tips.${n}`)) || 'default';
  const tonightTip = t(`tips.${tipKey}`) || TIPS[tipKey] || TIPS.default;
  const teamStr = caseRecord.teams.join(' & ');
  const methodLabel = t(`checkin.contactOptions.${caseRecord.contactPreference}`) || caseRecord.contactPreference;

  container.innerHTML = `
    <div class="checkin-shell screen-enter" style="max-width:540px;padding-top:24px;">
      <div class="card-raised stack-24" style="padding:28px;">
        <div class="stack-12">
          <span class="pill pill-success" style="width:fit-content;">${iconCheck()}<span>${esc(t('confirm.badge'))}</span></span>
          <h1 class="student-heading" style="font-size:28px;line-height:36px;" tabindex="-1">${esc(t('confirm.title'))}</h1>
        </div>

        <div class="card-subtle row-between">
          <div>
            <div class="caption">${esc(t('confirm.caseIdLabel'))}</div>
            <strong class="mono" style="font-size:20px;">${esc(caseRecord.id)}</strong>
          </div>
          <button type="button" class="btn-secondary" style="min-height:42px;padding:6px 14px;font-size:14px;" id="copy-case-id">
            ${esc(t('confirm.copyBtn'))}
          </button>
        </div>

        <p style="font-size:16px;">
          ${esc(t('confirm.whoLine', {
            person: caseRecord.coordinator,
            team: teamStr,
            when: caseRecord.nextDateText,
            method: methodLabel,
          }))}
        </p>

        <div class="card stack-8">
          <strong class="small">${esc(t('confirm.tonightTitle'))}</strong>
          <p class="small muted">${esc(tonightTip)}</p>
        </div>

        <div class="card-subtle stack-8">
          <span class="caption">${esc(t('confirm.notifTitle'))}</span>
          <div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:10px 14px;font-size:14px;">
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
