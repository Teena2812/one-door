// Split-Screen Auth (100vh desktop fit, architectural doorway motif, varied 4-stage preview, crisp role cards, zero demo-chip clutter)
import { t } from '../locales/index.js';
import { SERVICE_DIRECTORY } from '../config/rules.config.js';
import { loadDraft } from '../core/caseService.js';
import {
  verifyStudentIdentity,
  signInStudentSSO,
  signInStaff,
  signInLeadOrAdmin,
} from '../core/identityService.js';
import {
  archDoorIllustration,
  esc,
  iconCheck,
  lineIcon,
  showToast,
  statusPill,
  translateTeamName,
} from '../ui/components.js';

export function renderLogin(container, { navigate, routeState = {}, onAuthSuccess }) {
  let activeTab = routeState.tab || 'student';
  let otpSent = false;
  let errorMsg = '';
  let contactValue = '';

  const draft = loadDraft();
  const pendingApproval = routeState.pendingApproval || draft?.pendingApproval || null;
  const pendingApprove = Boolean(routeState.returnToApprove || pendingApproval);
  const roleCards = t('login.roleCards') || [];
  const miniStages = t('login.previewMiniStages') || [];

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
    if (id === 'staff') return lineIcon('folder', 19);
    if (id === 'lead') return lineIcon('shield', 19);
    return lineIcon('user', 19);
  }

  function draw() {
    container.innerHTML = `
      <div class="login-split">
        <!-- Left Panel: Architectural Door Motif + Promise + One Varied Live Preview -->
        <aside class="login-left">
          ${archDoorIllustration('login-arch-bg')}
          <div style="position:relative;z-index:1;max-width:440px;margin:0 auto;width:100%;" class="stack-16">
            <div class="stack-8">
              <p class="eyebrow" style="color:var(--accent-tint);">${esc(t('login.leftEyebrow'))}</p>
              <h1 class="student-heading" style="font-size:clamp(28px,3vw,36px);line-height:1.14;" tabindex="-1">${esc(t('login.leftTitle'))}</h1>
              <p style="font-size:16px;line-height:24px;opacity:0.94;">${esc(t('login.leftPromise'))}</p>
            </div>

            <div style="background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.24);border-radius:16px;padding:16px 18px;" class="stack-12">
              <div class="row-between">
                <span style="font-size:14.5px;font-weight:600;">${esc(t('login.previewMiniTitle'))}</span>
                ${statusPill('In touch', t('tracker.stages.In touch'))}
              </div>
              <div class="timeline" style="gap:0;">
                ${miniStages.map((st) => `
                  <div class="tl-item ${st.state === 'done' ? 'done' : st.state === 'current' ? 'current' : ''}" style="padding-bottom:10px;">
                    <div class="tl-rail"><span class="tl-dot"></span><span class="tl-line"></span></div>
                    <div>
                      <div class="tl-title" style="font-size:15px;">${esc(st.title)}</div>
                      <div class="tl-meta" style="font-size:13.5px;opacity:0.86;">${esc(st.meta)}</div>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </aside>

        <!-- Right Auth Card: Compact, Clear Type Hierarchy, No Demo Button Clutter -->
        <section class="login-right">
          <div class="login-card card-enter stack-16">
            ${pendingApproval ? `
              <div class="banner info" role="status">
                ${iconCheck()}
                <div class="stack-8" style="gap:2px;">
                  <strong>${esc(t('login.pendingBannerTitle', { ref: pendingApproval.draftRef }))}</strong>
                  <span>${esc(t('login.pendingBannerBody', {
                    teams: (pendingApproval.teams || []).map((tm) => translateTeamName(tm)).join(', '),
                    coordinator: pendingApproval.coordinator || 'Support team',
                  }))}</span>
                </div>
              </div>
            ` : ''}

            <div class="stack-8" style="gap:4px;">
              <h2 class="student-heading" style="font-size:26px;line-height:32px;">${esc(t('login.title'))}</h2>
              <p class="small muted">${esc(t('login.subtitle'))}</p>
            </div>

            <!-- 3 Tactile Role Cards (semibold role name + regular description) -->
            <div class="option-list" style="gap:8px;" role="tablist" aria-label="${esc(t('login.title'))}">
              ${roleCards.map((rc) => `
                <button type="button" role="tab" class="option-card" style="min-height:46px;padding:10px 14px;" data-tab="${esc(rc.id)}" aria-selected="${activeTab === rc.id}" aria-pressed="${activeTab === rc.id}">
                  <span class="option-card-left">
                    <span style="color:var(--accent);display:inline-flex;">${iconForRole(rc.id)}</span>
                    <span class="stack-8" style="gap:1px;">
                      <span style="font-weight:600;font-size:15.5px;">${esc(rc.title)}</span>
                      <span class="caption" style="font-weight:400;">${esc(rc.desc)}</span>
                    </span>
                  </span>
                </button>
              `).join('')}
            </div>

            ${errorMsg ? `<div class="banner error" role="alert"><span>${esc(errorMsg)}</span></div>` : ''}

            ${activeTab === 'student' ? `
              <div class="stack-12 login-pane-fade">
                <p class="small muted">${esc(t('login.studentDesc'))}</p>
                <button type="button" class="btn-primary btn-full" id="btn-stu-sso">${esc(t('login.ssoBtn'))}</button>
                <p class="caption" style="text-align:center;">${esc(t('login.orText'))}</p>
                <div class="field">
                  <label for="stu-contact">${esc(t('login.contactLabel'))}</label>
                  <input id="stu-contact" class="input" style="min-height:46px;" type="text" value="${esc(contactValue)}" placeholder="${esc(t('login.contactPlaceholder'))}">
                </div>
                ${!otpSent ? `
                  <button type="button" class="btn-secondary btn-full" style="min-height:46px;" id="btn-send-otp">${esc(t('login.sendOtp'))}</button>
                ` : `
                  <div class="field">
                    <label for="stu-otp">${esc(t('login.otpLabel'))}</label>
                    <input id="stu-otp" class="input mono" style="min-height:46px;" type="text" inputmode="numeric" maxlength="6" value="123456">
                    <span class="helper">${esc(t('login.otpHint'))}</span>
                  </div>
                  <button type="button" class="btn-primary btn-full" style="min-height:46px;" id="btn-verify-otp">${esc(t('login.verifyBtn'))}</button>
                `}
              </div>
            ` : ''}

            ${activeTab === 'staff' ? `
              <div class="stack-12 login-pane-fade">
                <p class="small muted">${esc(t('login.staffDesc'))}</p>
                <div class="field">
                  <label for="staff-team">${esc(t('login.staffTeamLabel'))}</label>
                  <select id="staff-team" class="select" style="min-height:46px;">
                    ${SERVICE_DIRECTORY.map((d) => `<option value="${esc(d.name)}">${esc(translateTeamName(d.name))} (${esc(d.lead)})</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="staff-mfa">${esc(t('login.mfaLabel'))}</label>
                  <input id="staff-mfa" class="input mono" style="min-height:46px;" type="text" inputmode="numeric" maxlength="6" value="654321">
                  <span class="helper">${esc(t('login.mfaHint'))}</span>
                </div>
                <button type="button" class="btn-primary btn-full" id="btn-staff-signin">${esc(t('login.staffSignInBtn'))}</button>
              </div>
            ` : ''}

            ${activeTab === 'lead' ? `
              <div class="stack-12 login-pane-fade">
                <p class="small muted">${esc(t('login.leadDesc'))}</p>
                <div class="field">
                  <label for="lead-role">${esc(t('login.leadRoleLabel'))}</label>
                  <select id="lead-role" class="select" style="min-height:46px;">
                    <option value="lead">${esc(t('login.leadRoleLead'))}</option>
                    <option value="admin">${esc(t('login.leadRoleAdmin'))}</option>
                  </select>
                </div>
                <div class="field">
                  <label for="lead-mfa">${esc(t('login.mfaLabel'))}</label>
                  <input id="lead-mfa" class="input mono" style="min-height:46px;" type="text" inputmode="numeric" maxlength="6" value="654321">
                  <span class="helper">${esc(t('login.mfaHint'))}</span>
                </div>
                <button type="button" class="btn-primary btn-full" id="btn-lead-signin">${esc(t('login.leadSignInBtn'))}</button>
              </div>
            ` : ''}

            ${!pendingApprove ? `
              <button type="button" class="btn-text btn-full" style="min-height:40px;font-size:15px;" id="login-start-checkin">${esc(t('login.startCheckinInstead'))}</button>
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

    container.querySelector('#login-start-checkin')?.addEventListener('click', () => navigate('/guide'));
    container.querySelector('#login-back-summary')?.addEventListener('click', () => navigate('/summary'));
  }

  draw();
}
