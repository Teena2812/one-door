// Split-Screen Login & Verification (Deep-teal promise left + Clean role card & one-tap demo chips right)
import { t } from '../locales/index.js';
import { SERVICE_DIRECTORY } from '../config/rules.config.js';
import { loadDraft } from '../core/caseService.js';
import {
  DEMO_USERS,
  setSession,
  verifyStudentIdentity,
  signInStudentSSO,
  signInStaff,
  signInLeadOrAdmin,
} from '../core/identityService.js';
import { esc, iconCheck, lineIcon, showToast, statusPill, translateTeamName } from '../ui/components.js';

export function renderLogin(container, { navigate, routeState = {}, onAuthSuccess }) {
  let activeTab = routeState.tab || 'student';
  let otpSent = false;
  let errorMsg = '';
  let contactValue = '';

  const draft = loadDraft();
  const pendingApproval = routeState.pendingApproval || draft?.pendingApproval || null;
  const pendingApprove = Boolean(routeState.returnToApprove || pendingApproval);
  const roleCards = t('login.roleCards') || [];

  function resumePendingApproval() {
    if (typeof routeState.onVerified === 'function') {
      routeState.onVerified();
    } else if (draft?.answers) {
      navigate('/summary', {
        answers: draft.answers,
        excludedTeams: draft.excludedTeams || [],
        summaryLines: draft.summaryLines,
        draftRef: draft.draftRef,
        idempotencyKey: draft.idempotencyKey,
        autoApproveAfterVerify: true,
      });
    } else {
      navigate('/case');
    }
  }

  function iconForRole(id) {
    if (id === 'staff') return lineIcon('folder', 20);
    if (id === 'lead') return lineIcon('settings', 20);
    return lineIcon('user', 20);
  }

  function draw() {
    container.innerHTML = `
      <div class="login-split">
        <!-- Left Brand Promise Panel -->
        <aside class="login-left">
          <div style="max-width:440px;margin:0 auto;width:100%;" class="stack-24">
            <div class="stack-12">
              <p class="eyebrow" style="color:var(--accent-tint);">${esc(t('login.leftEyebrow'))}</p>
              <h1 class="student-heading" style="font-size:clamp(28px,3.2vw,38px);line-height:1.15;" tabindex="-1">${esc(t('login.leftTitle'))}</h1>
              <p style="font-size:17px;line-height:26px;opacity:0.94;">${esc(t('login.leftPromise'))}</p>
            </div>

            <div style="background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.22);border-radius:16px;padding:18px;" class="stack-8">
              <div class="row-between">
                <strong style="font-size:15px;">${esc(t('landing.samplePreviewPerson'))}</strong>
                ${statusPill('In progress', t('tracker.stages.In progress'))}
              </div>
              <p style="font-size:14.5px;opacity:0.9;">${esc(t('landing.samplePreviewStep'))}</p>
              <p style="font-size:14.5px;opacity:0.85;">${esc(t('landing.heroBadge'))}</p>
            </div>
          </div>
        </aside>

        <!-- Right Interactive Auth Card -->
        <section class="login-right">
          <div class="login-card card-enter stack-24">
            ${pendingApproval ? `
              <div class="banner info" role="status">
                ${iconCheck()}
                <div class="stack-8">
                  <strong>${esc(t('login.pendingBannerTitle', { ref: pendingApproval.draftRef }))}</strong>
                  <span>${esc(t('login.pendingBannerBody', {
                    teams: (pendingApproval.teams || []).map((tm) => translateTeamName(tm)).join(', '),
                    coordinator: pendingApproval.coordinator || 'Support team',
                  }))}</span>
                </div>
              </div>
            ` : ''}

            <div class="stack-8">
              <h2 class="student-heading" style="font-size:28px;line-height:36px;">${esc(t('login.title'))}</h2>
              <p class="small muted">${esc(t('login.subtitle'))}</p>
            </div>

            <!-- Tactile Role Cards -->
            <div class="option-list" role="tablist" aria-label="${esc(t('login.title'))}">
              ${roleCards.map((rc) => `
                <button type="button" role="tab" class="option-card" data-tab="${esc(rc.id)}" aria-selected="${activeTab === rc.id}" aria-pressed="${activeTab === rc.id}">
                  <span class="option-card-left">
                    <span style="color:var(--accent);display:inline-flex;">${iconForRole(rc.id)}</span>
                    <span class="stack-8" style="gap:2px;">
                      <strong style="font-size:16px;">${esc(rc.title)}</strong>
                      <span class="caption">${esc(rc.desc)}</span>
                    </span>
                  </span>
                </button>
              `).join('')}
            </div>

            ${errorMsg ? `<div class="banner error" role="alert"><span>${esc(errorMsg)}</span></div>` : ''}

            ${activeTab === 'student' ? `
              <div class="stack-16">
                <p class="small muted">${esc(t('login.studentDesc'))}</p>
                <button type="button" class="btn-primary btn-full" id="btn-stu-sso">${esc(t('login.ssoBtn'))}</button>
                <hr class="divider">
                <p class="small muted" style="text-align:center;">${esc(t('login.orText'))}</p>
                <div class="field">
                  <label for="stu-contact">${esc(t('login.contactLabel'))}</label>
                  <input id="stu-contact" class="input" type="text" value="${esc(contactValue)}" placeholder="${esc(t('login.contactPlaceholder'))}">
                </div>
                ${!otpSent ? `
                  <button type="button" class="btn-secondary btn-full" id="btn-send-otp">${esc(t('login.sendOtp'))}</button>
                ` : `
                  <div class="field">
                    <label for="stu-otp">${esc(t('login.otpLabel'))}</label>
                    <input id="stu-otp" class="input mono" type="text" inputmode="numeric" maxlength="6" value="123456">
                    <span class="helper">${esc(t('login.otpHint'))}</span>
                  </div>
                  <button type="button" class="btn-primary btn-full" id="btn-verify-otp">${esc(t('login.verifyBtn'))}</button>
                `}
              </div>
            ` : ''}

            ${activeTab === 'staff' ? `
              <div class="stack-16">
                <p class="small muted">${esc(t('login.staffDesc'))}</p>
                <div class="field">
                  <label for="staff-team">${esc(t('login.staffTeamLabel'))}</label>
                  <select id="staff-team" class="select">
                    ${SERVICE_DIRECTORY.map((d) => `<option value="${esc(d.name)}">${esc(translateTeamName(d.name))} (${esc(d.lead)})</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="staff-mfa">${esc(t('login.mfaLabel'))}</label>
                  <input id="staff-mfa" class="input mono" type="text" inputmode="numeric" maxlength="6" value="654321">
                  <span class="helper">${esc(t('login.mfaHint'))}</span>
                </div>
                <button type="button" class="btn-primary btn-full" id="btn-staff-signin">${esc(t('login.staffSignInBtn'))}</button>
              </div>
            ` : ''}

            ${activeTab === 'lead' ? `
              <div class="stack-16">
                <p class="small muted">${esc(t('login.leadDesc'))}</p>
                <div class="field">
                  <label for="lead-role">${esc(t('login.leadRoleLabel'))}</label>
                  <select id="lead-role" class="select">
                    <option value="lead">${esc(t('login.leadRoleLead'))}</option>
                    <option value="admin">${esc(t('login.leadRoleAdmin'))}</option>
                  </select>
                </div>
                <div class="field">
                  <label for="lead-mfa">${esc(t('login.mfaLabel'))}</label>
                  <input id="lead-mfa" class="input mono" type="text" inputmode="numeric" maxlength="6" value="654321">
                  <span class="helper">${esc(t('login.mfaHint'))}</span>
                </div>
                <button type="button" class="btn-primary btn-full" id="btn-lead-signin">${esc(t('login.leadSignInBtn'))}</button>
              </div>
            ` : ''}

            <!-- Presentation-only Demo Quick Chips -->
            <div class="stack-8" style="padding-top:12px;border-top:1px solid var(--border);">
              <span class="caption">${esc(t('login.demoChipsLabel'))}</span>
              <div class="row-wrap">
                <button type="button" class="btn-quiet" style="min-height:38px;border:1px solid var(--border);" data-quick-demo="student">${esc(t('roles.student'))} (Aarav)</button>
                <button type="button" class="btn-quiet" style="min-height:38px;border:1px solid var(--border);" data-quick-demo="staff_finance">${esc(translateTeamName('Student Finance'))}</button>
                <button type="button" class="btn-quiet" style="min-height:38px;border:1px solid var(--border);" data-quick-demo="staff_counselling">${esc(translateTeamName('Counselling'))}</button>
                <button type="button" class="btn-quiet" style="min-height:38px;border:1px solid var(--border);" data-quick-demo="lead">${esc(t('roles.lead'))}</button>
                <button type="button" class="btn-quiet" style="min-height:38px;border:1px solid var(--border);" data-quick-demo="admin">${esc(t('roles.admin'))}</button>
              </div>
            </div>

            ${!pendingApprove ? `
              <button type="button" class="btn-text btn-full" id="login-start-checkin">${esc(t('login.startCheckinInstead'))}</button>
            ` : `
              <button type="button" class="btn-quiet btn-full" id="login-back-summary">${esc(t('nav.back'))}</button>
            `}
          </div>
        </section>
      </div>
    `;

    container.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.tab;
        errorMsg = '';
        draw();
      });
    });

    container.querySelector('#btn-stu-sso')?.addEventListener('click', () => {
      signInStudentSSO();
      onAuthSuccess?.();
      if (pendingApprove) resumePendingApproval();
      else navigate('/case');
    });

    container.querySelector('#btn-send-otp')?.addEventListener('click', () => {
      contactValue = container.querySelector('#stu-contact')?.value.trim() || 'aarav.sharma@uni.edu';
      otpSent = true;
      errorMsg = '';
      showToast(t('login.otpSentToast'));
      draw();
    });

    container.querySelector('#btn-verify-otp')?.addEventListener('click', () => {
      const code = container.querySelector('#stu-otp')?.value.trim();
      const res = verifyStudentIdentity(contactValue, code);
      if (!res.ok) {
        errorMsg = t('login.otpError');
        draw();
        return;
      }
      onAuthSuccess?.();
      if (pendingApprove) resumePendingApproval();
      else navigate('/case');
    });

    container.querySelector('#btn-staff-signin')?.addEventListener('click', () => {
      const team = container.querySelector('#staff-team')?.value;
      const mfaCode = container.querySelector('#staff-mfa')?.value.trim();
      const res = signInStaff({ team, mfaCode });
      if (!res.ok) {
        errorMsg = t('login.mfaError');
        draw();
        return;
      }
      onAuthSuccess?.();
      navigate('/staff/queue');
    });

    container.querySelector('#btn-lead-signin')?.addEventListener('click', () => {
      const role = container.querySelector('#lead-role')?.value;
      const mfaCode = container.querySelector('#lead-mfa')?.value.trim();
      const res = signInLeadOrAdmin({ role, mfaCode });
      if (!res.ok) {
        errorMsg = t('login.mfaError');
        draw();
        return;
      }
      onAuthSuccess?.();
      navigate(role === 'admin' ? '/staff/settings' : '/staff/queue');
    });

    container.querySelectorAll('[data-quick-demo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = DEMO_USERS[btn.dataset.quickDemo];
        if (!picked) return;
        setSession({ ...picked });
        onAuthSuccess?.();
        if (picked.role === 'student') {
          if (pendingApprove) resumePendingApproval();
          else navigate('/case');
        } else if (picked.role === 'admin') {
          navigate('/staff/settings');
        } else {
          navigate('/staff/queue');
        }
      });
    });

    container.querySelector('#login-start-checkin')?.addEventListener('click', () => navigate('/checkin', { fresh: true }));
    container.querySelector('#login-back-summary')?.addEventListener('click', () => navigate('/summary'));
  }

  draw();
}
