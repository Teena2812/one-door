// Calm Full-Height Urgent Sheet (Escape + Backdrop close, origin-aware back label, works offline)
import { t } from '../locales/index.js';
import { APP_META } from '../config/rules.config.js';
import { createApprovedCase } from '../core/caseService.js';
import { getSession } from '../core/identityService.js';
import { esc } from '../ui/components.js';

export function renderUrgentSheet(backdropEl, { onClose, backLabel }) {
  let alertSentContact = null;

  function close() {
    document.removeEventListener('keydown', onEsc);
    backdropEl.classList.remove('open');
    onClose?.();
  }

  function onEsc(e) {
    if (e.key === 'Escape') close();
  }
  document.removeEventListener('keydown', window.__odUrgentEsc);
  window.__odUrgentEsc = onEsc;
  document.addEventListener('keydown', onEsc);

  backdropEl.onclick = (e) => {
    if (e.target === backdropEl) close();
  };

  function draw() {
    const bodyText = alertSentContact ? t('urgent.bodyAlertSent') : t('urgent.bodyNoContact');

    backdropEl.innerHTML = `
      <div class="urgent-card card-enter" role="dialog" aria-modal="true" aria-labelledby="urgent-title">
        <div class="row-between">
          <span class="pill pill-neutral">${esc(t('urgent.badge'))}</span>
          <button type="button" class="btn-quiet" style="min-height:36px;" id="urgent-x-btn" aria-label="${esc(t('guide.closeBtn'))}">×</button>
        </div>

        <h1 id="urgent-title" class="student-heading" style="font-size:28px;line-height:34px;" tabindex="-1">${esc(t('urgent.title'))}</h1>
        <p class="muted">${esc(bodyText)}</p>

        <div class="banner teal">
          <span>${esc(t('urgent.diffNote'))}</span>
        </div>

        ${alertSentContact ? `
          <div class="banner success">
            <span>${esc(t('urgent.alertConfirm'))} <strong>${esc(alertSentContact)}</strong></span>
          </div>
        ` : ''}

        <a class="btn-urgent-call" href="tel:+91${esc(APP_META.crisisLineSample.replace(/[^0-9]/g, ''))}">
          ${esc(t('urgent.callBtn'))}
        </a>

        <a class="btn-secondary btn-full" href="sms:+91${esc(APP_META.crisisSmsSample.replace(/[^0-9]/g, ''))}">
          ${esc(t('urgent.textBtn'))}
        </a>

        <a class="btn-secondary btn-full" href="tel:${esc(APP_META.emergencyNumber)}">
          ${esc(t('urgent.emergencyBtn'))}
        </a>

        <hr class="divider">

        <div class="stack-12">
          <div class="field">
            <label for="urgent-reach-input">${esc(t('urgent.reachLabel'))}</label>
            <input id="urgent-reach-input" class="input" type="text" placeholder="${esc(t('urgent.reachPlaceholder'))}" value="${esc(alertSentContact || '')}">
          </div>
          <button type="button" class="btn-secondary btn-full" id="urgent-alert-btn">${esc(t('urgent.sendAlertBtn'))}</button>
        </div>

        <p class="caption">${esc(t('urgent.disclaimer'))}</p>

        <button type="button" class="btn-text" id="urgent-back-btn">${esc(backLabel || t('urgent.backLanding'))}</button>
      </div>
    `;

    backdropEl.querySelector('#urgent-alert-btn')?.addEventListener('click', () => {
      const contact = backdropEl.querySelector('#urgent-reach-input')?.value.trim();
      if (!contact) {
        backdropEl.querySelector('#urgent-reach-input')?.focus();
        return;
      }
      alertSentContact = contact;
      const session = getSession();
      createApprovedCase({
        studentId: session.id,
        studentName: `${session.name} (Urgent)`,
        answers: {
          quickStart: false,
          needs: ['Health'],
          followUps: {},
          deadline: 'week',
          consequence: 'housing',
          phq: null,
          impact: 'Every day',
          practicalUrgency: 'yes',
          safety: 'No',
          contactMethod: 'call',
          contactDetail: contact,
          barriers: [],
        },
        summaryLines: [
          'Requested immediate urgent outreach via Need help now?.',
          `Contact shared: ${contact}`,
          'Alerted Duty Crisis Team per privacy promise safety exception.',
        ],
        approvedTeams: ['Duty Crisis Team'],
        idempotencyKey: `urgent-${Date.now()}`,
        slotDateText: 'Immediate duty outreach',
      });
      draw();
    });

    backdropEl.querySelector('#urgent-back-btn')?.addEventListener('click', close);
    backdropEl.querySelector('#urgent-x-btn')?.addEventListener('click', close);
  }

  backdropEl.classList.add('open');
  draw();
  backdropEl.querySelector('#urgent-title')?.focus();
}
