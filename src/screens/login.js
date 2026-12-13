// Unified Login & Verification Screen (Persistent Plan Context Banner + Honest Demo-Code Labels)
import { t } from '../locales/index.js';
import { SERVICE_DIRECTORY } from '../config/rules.config.js';
import { loadDraft } from '../core/caseService.js';
import {
  verifyStudentIdentity,
  signInStudentSSO,
  signInStaff,
  signInLeadOrAdmin,
} from '../core/identityService.js';
import { esc, iconCheck, showToast } from '../ui/components.js';

export function renderLogin(container, { navigate, routeState = {}, onAuthSuccess }) {
  let activeTab = routeState.tab || 'student';
  let otpSent = false;
  let errorMsg = '';
  let contactValue = '';

  const draft = loadDraft();
  const pendingApproval = routeState.pendingApproval || draft?.pendingApproval || null;
  const pendingApprove = Boolean(routeState.returnToApprove || pendingApproval);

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

  function draw() {
    container.innerHTML = `
      <div class="checkin-shell screen-enter" style="max-width:540px;padding-top:28px;">
        <div class="card-raised stack-24" style="padding:28px;">
          ${pendingApproval ? `
            <div class="banner info" role="status">
              ${iconCheck()}
              <div class="stack-8">
                <strong>${esc(t('login.pendingBannerTitle', { ref: pendingApproval.draftRef }))}</strong>
                <span>${esc(t('login.pendingBannerBody', {
                  teams: (pendingApproval.teams || []).join(', '),
                  coordinator: pendingApproval.coordinator || 'Support team',
                }))}</span>
              </div>
            </div>
          ` : ''}

          <div class="stack-8">
            <h1 class="student-heading" style="font-size:28px;line-height:36px;" tabindex="-1">${esc(t('login.title'))}</h1>
            <p class="small muted">${esc(t('login.subtitle'))}</p>
          </div>

          <div class="segmented-row" role="tablist" aria-label="Sign in role">
            <button type="button" role="tab" class="choice-chip seg-rect" style="justify-content:center;" data-tab="student" aria-selected="${activeTab === 'student'}" aria-pressed="${activeTab === 'student'}">${esc(t('login.roleStudent'))}</button>
            <button type="button" role="tab" class="choice-chip seg-rect" style="justify-content:center;" data-tab="staff" aria-selected="${activeTab === 'staff'}" aria-pressed="${activeTab === 'staff'}">${esc(t('login.roleStaff'))}</button>
            <button type="button" role="tab" class="choice-chip seg-rect" style="justify-content:center;" data-tab="lead" aria-selected="${activeTab === 'lead'}" aria-pressed="${activeTab === 'lead'}">${esc(t('login.roleLead'))}</button>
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
                  ${SERVICE_DIRECTORY.slice(0, 8).map((d) => `<option value="${esc(d.name)}">${esc(d.name)} (${esc(d.lead)})</option>`).join('')}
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

          ${!pendingApprove ? `
            <button type="button" class="btn-text btn-full" id="login-start-checkin">${esc(t('login.startCheckinInstead'))}</button>
          ` : `
            <button type="button" class="btn-quiet btn-full" id="login-back-summary">${esc(t('nav.back'))}</button>
          `}
        </div>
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

    container.querySelector('#login-start-checkin')?.addEventListener('click', () => navigate('/checkin', { fresh: true }));
    container.querySelector('#login-back-summary')?.addEventListener('click', () => navigate('/summary'));
  }

  draw();
}
