// Staff / Team Lead / Admin Desktop Workspace
import {
  PRIORITIES,
  RULE_MATRIX,
  SERVICE_DIRECTORY,
  SERVICE_DIRECTORY_OWNER,
} from '../config/rules.config.js';
import { clockState, timeRemainingText, evaluateRules } from '../core/ruleEngine.js';
import { getCapacityMap, updateTeamCapacity, resetCapacity } from '../core/capacityService.js';
import {
  listAllCases,
  getCaseById,
  acceptCase,
  updateCaseStatus,
  reassignCase,
  addCaseMessage,
  getSettings,
  updateSettings,
  getAuditLog,
  logBreakGlassAccess,
  resetDemoData,
} from '../core/caseService.js';
import { getSession, canAccessCase } from '../core/identityService.js';
import {
  esc,
  priorityPill,
  statusPill,
  iconAlert,
  iconClock,
  iconCheck,
  showToast,
} from '../ui/components.js';

const PRIORITY_RANK = { '1-Critical': 0, '2-High': 1, '3-Moderate': 2, '4-Low': 3 };

function formatAge(createdAt) {
  const hrs = (Date.now() - createdAt) / 3600e3;
  if (hrs < 1) return `${Math.max(1, Math.round(hrs * 60))}m`;
  if (hrs < 24) return `${hrs.toFixed(1)}h`;
  return `${Math.round(hrs / 24)}d`;
}

export function renderStaffWorkspace(container, { section = 'queue', navigate, refresh }) {
  const session = getSession();

  // Redirect to login if somehow accessed as student
  if (session.role === 'student') {
    navigate('/login', { tab: 'staff' });
    return;
  }

  let activeSection = section;
  if (session.role === 'admin' && section === 'queue') activeSection = 'settings';

  let queueTab = session.role === 'lead' ? 'team' : 'mine';
  let filterPriority = 'ALL';
  let filterStatus = 'OPEN';
  let searchQuery = '';
  let onDuty = true;
  let selectedCaseId = null;
  let breakGlassIds = new Set();
  let dryRunResults = null;
  let showTour = localStorage.getItem('onedoor_staff_tour_done') !== '1';

  function getFilteredCases() {
    const settings = getSettings();
    let list = listAllCases();

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((c) =>
        c.id.toLowerCase().includes(q) ||
        c.studentName.toLowerCase().includes(q) ||
        c.teams.some((t) => t.toLowerCase().includes(q))
      );
    }

    if (filterStatus === 'OPEN') {
      list = list.filter((c) => c.status !== 'Closed' && c.status !== 'Resolved');
    } else if (filterStatus !== 'ALL') {
      list = list.filter((c) => c.status === filterStatus);
    }

    if (filterPriority !== 'ALL') {
      list = list.filter((c) => c.priority === filterPriority);
    }

    if (queueTab === 'mine') {
      list = list.filter((c) => c.assignedTo === session.name || c.coordinator === session.name);
    } else if (queueTab === 'team') {
      if (session.role === 'staff') {
        list = list.filter((c) => (c.teams || []).includes(session.team));
      }
    } else if (queueTab === 'unassigned') {
      list = list.filter((c) => !c.assignedTo);
      if (session.role === 'staff') {
        list = list.filter((c) => (c.teams || []).includes(session.team));
      }
    }

    // Sort: priority (1-Critical first), then earliest createdAt / time-to-target (fairness)
    list.sort((a, b) => {
      const pa = PRIORITY_RANK[a.priority] ?? 9;
      const pb = PRIORITY_RANK[b.priority] ?? 9;
      if (pa !== pb) return pa - pb;
      return a.targetAt - b.targetAt || a.createdAt - b.createdAt;
    });

    return { list, settings };
  }

  function openCaseWithGuard(c) {
    if (session.role === 'admin') {
      showToast('Admin role cannot open student case content by default.');
      return;
    }
    const allowed = canAccessCase(session, c, { breakGlassApproved: breakGlassIds.has(c.id) });
    if (!allowed) {
      const reason = window.prompt(`Break-glass access: ${c.id} belongs to ${c.teams.join(', ')}. Enter a clinical/operational reason (Team Lead will be alerted):`);
      if (!reason || !reason.trim()) return;
      breakGlassIds.add(c.id);
      logBreakGlassAccess(c.id, session.name, reason.trim());
      showToast(`Break-glass logged for ${c.id}. Team Lead alerted.`);
    }
    selectedCaseId = c.id;
    draw();
  }

  function draw() {
    const allCases = listAllCases();
    const openCritical = allCases.filter((c) => c.priority === '1-Critical' && c.status !== 'Closed' && c.status !== 'Resolved');
    const settings = getSettings();
    const capMap = getCapacityMap();

    let mainHtml = '';

    if (activeSection === 'queue') {
      const { list } = getFilteredCases();
      const selectedCase = selectedCaseId ? getCaseById(selectedCaseId) : null;
      const canShowDrawer = selectedCase && canAccessCase(session, selectedCase, { breakGlassApproved: breakGlassIds.has(selectedCase.id) });

      mainHtml = `
        <div class="stack-16">
          <div class="row-between">
            <div>
              <h1 style="font-size:24px;line-height:32px;" tabindex="-1">Priority Queue</h1>
              <p class="small muted">Signed in as <strong>${esc(session.name)}</strong> (${esc(session.team)}) · Sorted by ServiceNow priority, then time to target</p>
            </div>
            <div class="row-wrap">
              <input id="staff-search" class="input" style="min-height:40px;width:220px;" type="search" placeholder="Search case ID or team" value="${esc(searchQuery)}">
              <button type="button" class="choice-chip${onDuty ? ' selected' : ''}" style="min-height:40px;" id="toggle-duty" aria-pressed="${onDuty}">
                ${onDuty ? 'On duty' : 'Off duty'}
              </button>
              <button type="button" class="btn-quiet" style="min-height:40px;" id="staff-reset-demo">Reset demo</button>
            </div>
          </div>

          ${showTour ? `
            <div class="banner info">
              ${iconCheck()}
              <div class="row-between" style="flex:1;">
                <span><strong>Staff quick guide:</strong> Use <span class="mono">j/k</span> to move, <span class="mono">a</span> to accept, <span class="mono">r</span> to resolve. Amber = 75% of target used; Red = target missed &amp; escalated.</span>
                <button type="button" class="btn-text" style="min-height:32px;" id="dismiss-tour">Got it</button>
              </div>
            </div>
          ` : ''}

          ${openCritical.length > 0 && session.role !== 'admin' ? `
            <div class="banner error">
              ${iconAlert()}
              <div class="row-between" style="flex:1;">
                <span><strong>${openCritical.length} Critical safety alert(s) waiting</strong> — ${esc(openCritical[0].id)} (${esc(openCritical[0].studentName)})</span>
                <button type="button" class="btn-primary" style="min-height:38px;padding:4px 12px;font-size:13px;" id="open-critical-now">Open now</button>
              </div>
            </div>
          ` : ''}

          <div class="row-between">
            <div class="row-wrap">
              ${session.role !== 'admin' ? `
                <button type="button" class="choice-chip${queueTab === 'mine' ? ' selected' : ''}" style="min-height:40px;" data-qtab="mine">Mine</button>
                <button type="button" class="choice-chip${queueTab === 'team' ? ' selected' : ''}" style="min-height:40px;" data-qtab="team">My Team</button>
                <button type="button" class="choice-chip${queueTab === 'unassigned' ? ' selected' : ''}" style="min-height:40px;" data-qtab="unassigned">Unassigned</button>
                <button type="button" class="choice-chip${queueTab === 'all' ? ' selected' : ''}" style="min-height:40px;" data-qtab="all">All Teams (Break-glass)</button>
              ` : ''}
            </div>
            <div class="row-wrap">
              <select id="filter-prio" class="demo-select" aria-label="Filter priority">
                <option value="ALL">All priorities</option>
                ${[...PRIORITIES].reverse().map((p) => `<option value="${esc(p)}"${filterPriority === p ? ' selected' : ''}>${esc(p)}</option>`).join('')}
              </select>
              <select id="filter-status" class="demo-select" aria-label="Filter status">
                <option value="OPEN"${filterStatus === 'OPEN' ? ' selected' : ''}>Active cases</option>
                <option value="ALL"${filterStatus === 'ALL' ? ' selected' : ''}>All statuses</option>
                <option value="Resolved"${filterStatus === 'Resolved' ? ' selected' : ''}>Resolved</option>
                <option value="Closed"${filterStatus === 'Closed' ? ' selected' : ''}>Closed</option>
              </select>
            </div>
          </div>

          <div class="staff-content-grid ${canShowDrawer ? 'with-drawer' : ''}">
            <div class="queue-table-wrap">
              ${session.role === 'admin' ? `
                <div style="padding:28px;text-align:center;" class="muted">
                  Admin accounts manage rules, targets, and audit logs. Student case content is hidden by default.
                </div>
              ` : list.length === 0 ? `
                <div style="padding:36px;text-align:center;" class="stack-8">
                  <strong>All caught up. Nothing waiting for your team.</strong>
                  <span class="small muted">Switch to "All Teams" or change filters to inspect other sample cases.</span>
                </div>
              ` : `
                <table class="queue-table">
                  <thead>
                    <tr>
                      <th>Priority</th>
                      <th>Case ID</th>
                      <th>Needs</th>
                      <th>Status</th>
                      <th>Age</th>
                      <th>Time to target</th>
                      <th>Assigned to</th>
                      <th>Contact</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    ${list.map((c) => {
                      const clk = clockState(c.createdAt, c.priority, Date.now(), settings.targetHours);
                      const clkClass = clk === 'red' ? 'pill-error' : clk === 'amber' ? 'pill-warning' : 'pill-neutral';
                      const isSel = selectedCaseId === c.id;
                      return `
                        <tr class="queue-row${isSel ? ' selected' : ''}" data-case-id="${esc(c.id)}">
                          <td>${priorityPill(c.priority)}</td>
                          <td class="mono" style="font-weight:600;">${esc(c.id)}${c.sample ? ' <span class="caption">(Sample)</span>' : ''}</td>
                          <td>${c.needs.map((n) => `<span class="pill pill-neutral" style="margin:1px;">${esc(n)}</span>`).join('')}</td>
                          <td>${statusPill(c.status)}</td>
                          <td class="tabular">${esc(formatAge(c.createdAt))}</td>
                          <td><span class="pill ${clkClass} tabular">${iconClock()}<span>${esc(timeRemainingText(c.targetAt))}</span></span></td>
                          <td class="small">${esc(c.assignedTo || 'Unassigned')}</td>
                          <td class="small muted">${esc(c.contactPreference || 'text')}</td>
                          <td>
                            ${!c.assignedTo || c.status === 'Received' ? `<button type="button" class="row-accept-btn" data-quick-accept="${esc(c.id)}">Accept</button>` : ''}
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              `}
            </div>

            ${canShowDrawer ? renderCaseDrawerHtml(selectedCase) : ''}
          </div>
        </div>
      `;
    } else if (activeSection === 'capacity') {
      mainHtml = `
        <div class="stack-24">
          <div class="row-between">
            <div>
              <h1 style="font-size:24px;line-height:32px;" tabindex="-1">Team Capacity &amp; Fallback Ladder</h1>
              <p class="small muted">Editing open slots or state immediately updates the student-facing earliest date and fallback options.</p>
            </div>
            <button type="button" class="btn-secondary" style="min-height:42px;padding:6px 14px;font-size:14px;" id="cap-reset-btn">Reset sample capacity</button>
          </div>

          <div class="grid-2">
            ${Object.entries(capMap).map(([teamName, cap]) => {
              const badgeCls = cap.state === 'Full' ? 'pill-error' : cap.state === 'Limited' ? 'pill-warning' : 'pill-success';
              return `
                <article class="card stack-12">
                  <div class="row-between">
                    <strong>${esc(teamName)}</strong>
                    <span class="pill ${badgeCls}">${esc(cap.state)}</span>
                  </div>
                  <div class="caption">Last updated: ${new Date(cap.lastUpdated || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Held for 2-High: ${cap.heldForHigh}</div>

                  <div class="grid-2" style="gap:10px;">
                    <div class="field">
                      <label>Open slots</label>
                      <input type="number" min="0" max="20" class="input" style="min-height:42px;" data-cap-slots="${esc(teamName)}" value="${cap.openSlots}">
                    </div>
                    <div class="field">
                      <label>Earliest slot (days)</label>
                      <input type="number" min="0" max="30" class="input" style="min-height:42px;" data-cap-days="${esc(teamName)}" value="${cap.nextSlotInDays}">
                    </div>
                  </div>

                  <div class="row-between">
                    <span class="caption">Fallback: ${esc(cap.equivalent || 'Guided self-help & Tele-support')}</span>
                    <div class="row-wrap">
                      <button type="button" class="row-accept-btn" data-cap-state="${esc(teamName)}" data-state="Open">Set Open</button>
                      <button type="button" class="row-accept-btn" data-cap-state="${esc(teamName)}" data-state="Full">Set Full</button>
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else if (activeSection === 'directory') {
      mainHtml = `
        <div class="stack-16">
          <div>
            <h1 style="font-size:24px;line-height:32px;" tabindex="-1">12-Department Service Directory</h1>
            <p class="small muted">Maintained by: <strong>${esc(SERVICE_DIRECTORY_OWNER)}</strong></p>
          </div>
          <div class="grid-2">
            ${SERVICE_DIRECTORY.map((d) => `
              <article class="card stack-8">
                <div class="row-between">
                  <strong>${esc(d.name)}</strong>
                  <span class="caption">${esc(d.hours)}</span>
                </div>
                <p class="small muted">${esc(d.handles)}</p>
                <p class="caption">Lead: ${esc(d.lead)} · Contact: ${esc(d.contact)}</p>
              </article>
            `).join('')}
          </div>
        </div>
      `;
    } else if (activeSection === 'settings') {
      const audit = getAuditLog();
      mainHtml = `
        <div class="stack-24">
          <div>
            <h1 style="font-size:24px;line-height:32px;" tabindex="-1">Settings, Rule Matrix &amp; Audit Log</h1>
            <p class="small muted">Rule version: <span class="mono">${esc(settings.ruleVersion)}</span> · Clinician sign-off: <strong>${settings.clinicianApproved ? 'Approved' : 'Pending clinician review'}</strong></p>
          </div>

          <div class="card stack-16">
            <div class="row-between">
              <strong>Response Target Hours &amp; Retention Policy</strong>
              <button type="button" class="btn-secondary" style="min-height:40px;padding:4px 12px;font-size:13px;" id="toggle-clinician-signoff">
                ${settings.clinicianApproved ? 'Mark sign-off pending' : 'Record clinician sign-off (Demo)'}
              </button>
            </div>
            <div class="grid-3">
              <div class="field">
                <label>2-High target (hours)</label>
                <input id="set-high-hrs" type="number" class="input" style="min-height:42px;" value="${settings.targetHours['2-High']}">
              </div>
              <div class="field">
                <label>3-Moderate target (hours)</label>
                <input id="set-mod-hrs" type="number" class="input" style="min-height:42px;" value="${settings.targetHours['3-Moderate']}">
              </div>
              <div class="field">
                <label>Retention window (days)</label>
                <input id="set-ret-days" type="number" class="input" style="min-height:42px;" value="${settings.retentionDays}">
              </div>
            </div>
            <div class="row-between">
              <span class="caption">Students see neutral lock-screen text: "${esc(settings.neutralNotifText)}"</span>
              <button type="button" class="btn-primary" style="min-height:44px;" id="save-admin-settings">Save settings</button>
            </div>
          </div>

          <div class="card stack-12">
            <div class="row-between">
              <strong>Written Rule Matrix (No AI decisions)</strong>
              <button type="button" class="btn-secondary" style="min-height:40px;padding:4px 12px;font-size:13px;" id="run-dry-test">Dry-run against 4 sample personas</button>
            </div>
            <div class="queue-table-wrap">
              <table class="queue-table">
                <thead>
                  <tr><th>Rule ID</th><th>Condition</th><th>Route</th><th>Priority</th><th>Review</th></tr>
                </thead>
                <tbody>
                  ${RULE_MATRIX.map((r) => `
                    <tr>
                      <td class="mono"><strong>${esc(r.id)}</strong></td>
                      <td class="small">${esc(r.condition)}</td>
                      <td class="small">${esc(r.route)}</td>
                      <td>${r.priority.startsWith('1-') || r.priority.startsWith('2-') || r.priority.startsWith('3-') || r.priority.startsWith('4-') ? priorityPill(r.priority) : esc(r.priority)}</td>
                      <td class="caption">${esc(r.clinicianReview)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            ${dryRunResults ? `
              <div class="card-subtle stack-8">
                <strong class="small">Dry-run simulation output:</strong>
                ${dryRunResults.map((d) => `
                  <div class="row-between small">
                    <span>${esc(d.label)}</span>
                    <span>${priorityPill(d.out.priority)} · <span class="mono">${esc(d.out.ruleId)}</span> -> ${esc(d.out.services.join(', '))}</span>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>

          <div class="card stack-12">
            <strong>Audit Log (recent actions)</strong>
            <div class="stack-8" style="max-height:240px;overflow-y:auto;">
              ${audit.length === 0 ? '<p class="small muted">No audit entries yet.</p>' : audit.map((a) => `
                <div class="row-between small" style="border-bottom:1px solid var(--border);padding-bottom:6px;">
                  <span><strong class="mono">${esc(a.action)}</strong> · ${esc(a.actor)} -> ${esc(a.target)} ${a.detail ? `(${esc(a.detail)})` : ''}</span>
                  <span class="caption">${new Date(a.at).toLocaleTimeString()}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="staff-layout screen-enter">
        <aside class="staff-sidebar" aria-label="Staff navigation">
          <button type="button" class="side-nav-btn" data-staff-nav="queue" aria-current="${activeSection === 'queue' ? 'page' : 'false'}">
            <span>Queue</span><span class="pill pill-neutral">${allCases.filter((c) => c.status !== 'Closed').length}</span>
          </button>
          <button type="button" class="side-nav-btn" data-staff-nav="capacity" aria-current="${activeSection === 'capacity' ? 'page' : 'false'}">
            <span>Capacity</span>
          </button>
          <button type="button" class="side-nav-btn" data-staff-nav="directory" aria-current="${activeSection === 'directory' ? 'page' : 'false'}">
            <span>12 Teams</span>
          </button>
          <button type="button" class="side-nav-btn" data-staff-nav="settings" aria-current="${activeSection === 'settings' ? 'page' : 'false'}">
            <span>Rules &amp; Audit</span>
          </button>
        </aside>

        <div class="staff-main">${mainHtml}</div>
      </div>
    `;

    bindEvents();
  }

  function renderCaseDrawerHtml(c) {
    return `
      <aside class="case-drawer" aria-label="Case detail">
        <div class="row-between">
          <div>
            <span class="mono" style="font-weight:600;font-size:17px;">${esc(c.id)}</span>
            <div class="caption">${esc(c.studentName)} · Rule ${esc(c.ruleId)} (${esc(c.ruleVersion)})</div>
          </div>
          <button type="button" class="btn-quiet" style="min-height:36px;" id="close-drawer">Close</button>
        </div>

        <div class="row-between">
          ${priorityPill(c.priority)}
          <span class="pill pill-neutral">Concern: ${esc(c.concernLevel || 'Standard')}</span>
        </div>

        <div class="card-subtle stack-8">
          <strong class="caption">Approved summary (PHQ-4 item answers hidden)</strong>
          ${c.summary.map((line) => `<p class="small">${esc(line)}</p>`).join('')}
        </div>

        <div class="stack-8 small">
          <div><strong>How they want to be reached:</strong> ${esc(c.contactPreference || 'text')} (${esc(c.timingPreference || 'anytime')})</div>
          ${c.barriers?.length ? `<div class="row-wrap">${c.barriers.map((b) => `<span class="pill pill-neutral">${esc(b)}</span>`).join('')}</div>` : ''}
          <div><strong>Deadline:</strong> ${esc(c.deadline || 'none')} · <strong>Owner:</strong> ${esc(c.assignedTo || 'Unassigned')}</div>
          ${c.subTasks && c.subTasks.length > 1 ? `
            <div class="card-subtle" style="padding:10px 12px;">
              <strong class="caption">Parent case sub-tasks (${c.subTasks.length} teams)</strong>
              ${c.subTasks.map((st) => `<div class="caption" style="margin-top:4px;">${esc(st.team)} — ${esc(st.owner)} (${esc(st.status)})</div>`).join('')}
            </div>
          ` : ''}
        </div>

        <div class="row-wrap">
          <button type="button" class="btn-primary" style="min-height:42px;padding:6px 14px;font-size:14px;" id="drawer-accept">Accept</button>
          <select id="drawer-status-sel" class="demo-select" style="min-height:42px;">
            ${['Received', 'Assigned', 'In touch', 'In progress', 'Resolved', 'Closed']
              .filter((s) => ['Received', 'Assigned', 'In touch', 'In progress'].includes(s) || c.status === s)
              .map((s) => `<option value="${esc(s)}"${c.status === s ? ' selected' : ''}>${esc(s)}</option>`)
              .join('')}
          </select>
          <button type="button" class="btn-secondary" style="min-height:42px;padding:6px 12px;font-size:14px;" id="drawer-status-save">Update status</button>
        </div>

        <!-- Reassign with required handover note -->
        <div class="card stack-8" style="padding:12px;">
          <strong class="caption">Reassign (handover note required)</strong>
          <div class="row-wrap">
            <select id="reassign-team" class="demo-select" style="flex:1;">
              ${SERVICE_DIRECTORY.map((d) => `<option value="${esc(d.name)}|${esc(d.staff[0])}">${esc(d.name)} — ${esc(d.staff[0])}</option>`).join('')}
            </select>
          </div>
          <input id="reassign-note" class="input" style="min-height:40px;" type="text" placeholder="Handover note so student never repeats story...">
          <button type="button" class="btn-secondary" style="min-height:40px;font-size:13px;" id="drawer-reassign-btn">Reassign with note</button>
        </div>

        <!-- Resolve with neutral disposition -->
        <div class="card stack-8" style="padding:12px;">
          <strong class="caption">Resolve with neutral disposition</strong>
          <div class="row-wrap">
            <select id="resolve-disp" class="demo-select" style="flex:1;">
              <option value="Resolved">Resolved (help reached student)</option>
              <option value="Duplicate">Duplicate (merged / covered)</option>
              <option value="Test / not genuine">Test / not genuine</option>
              <option value="Unreachable">Unreachable (neutral no-response)</option>
            </select>
            <button type="button" class="btn-primary" style="min-height:40px;padding:6px 14px;font-size:13px;" id="drawer-resolve-btn">Resolve</button>
          </div>
        </div>

        <!-- In-app message -->
        <div class="stack-8">
          <strong class="caption">In-app messages</strong>
          <div class="msg-list" style="max-height:140px;">
            ${c.messages.length === 0 ? '<p class="caption">No messages yet.</p>' : c.messages.map((m) => `
              <div class="msg-bubble ${m.from === 'staff' ? 'mine' : ''}">
                <div class="caption">${esc(m.author)}</div>
                <div>${esc(m.text)}</div>
              </div>
            `).join('')}
          </div>
          <form id="staff-msg-form" style="display:flex;gap:8px;">
            <input id="staff-msg-input" class="input" style="min-height:40px;" type="text" placeholder="Message student in app...">
            <button type="submit" class="btn-secondary" style="min-height:40px;padding:6px 12px;">Send</button>
          </form>
        </div>

        <!-- Append-only history -->
        <div class="stack-8">
          <strong class="caption">Append-only status history</strong>
          <div class="stack-8" style="max-height:140px;overflow-y:auto;">
            ${[...c.history].reverse().map((h) => `
              <div class="caption" style="border-left:2px solid var(--border);padding-left:8px;">
                <strong>${esc(h.status)}</strong> by ${esc(h.by)} · ${new Date(h.at).toLocaleTimeString()}<br>
                ${esc(h.note)}
              </div>
            `).join('')}
          </div>
        </div>
      </aside>
    `;
  }

  function bindEvents() {
    container.querySelectorAll('[data-staff-nav]').forEach((b) => {
      b.addEventListener('click', () => {
        activeSection = b.dataset.staffNav;
        draw();
      });
    });

    container.querySelector('#staff-search')?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      const pos = e.target.selectionStart ?? searchQuery.length;
      draw();
      const restored = container.querySelector('#staff-search');
      if (restored) {
        restored.focus();
        try { restored.setSelectionRange(pos, pos); } catch { /* ignore */ }
      }
    });
    container.querySelector('#toggle-duty')?.addEventListener('click', () => {
      onDuty = !onDuty;
      draw();
    });
    container.querySelector('#dismiss-tour')?.addEventListener('click', () => {
      localStorage.setItem('onedoor_staff_tour_done', '1');
      showTour = false;
      draw();
    });
    container.querySelector('#open-critical-now')?.addEventListener('click', () => {
      const crit = listAllCases().find((c) => c.priority === '1-Critical' && c.status !== 'Closed');
      if (crit) openCaseWithGuard(crit);
    });
    container.querySelector('#staff-reset-demo')?.addEventListener('click', () => {
      resetDemoData();
      resetCapacity();
      selectedCaseId = null;
      showToast('Sample cases and capacity reset.');
      draw();
    });

    container.querySelectorAll('[data-qtab]').forEach((b) => {
      b.addEventListener('click', () => {
        queueTab = b.dataset.qtab;
        draw();
      });
    });
    container.querySelector('#filter-prio')?.addEventListener('change', (e) => {
      filterPriority = e.target.value;
      draw();
    });
    container.querySelector('#filter-status')?.addEventListener('change', (e) => {
      filterStatus = e.target.value;
      draw();
    });

    container.querySelectorAll('.queue-row').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-quick-accept]')) return;
        const c = getCaseById(row.dataset.caseId);
        if (c) openCaseWithGuard(c);
      });
    });

    container.querySelectorAll('[data-quick-accept]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        acceptCase(btn.dataset.quickAccept, session.name);
        selectedCaseId = btn.dataset.quickAccept;
        showToast(`Accepted ${btn.dataset.quickAccept}`);
        draw();
      });
    });

    // Drawer actions
    container.querySelector('#close-drawer')?.addEventListener('click', () => {
      selectedCaseId = null;
      draw();
    });
    container.querySelector('#drawer-accept')?.addEventListener('click', () => {
      if (!selectedCaseId) return;
      acceptCase(selectedCaseId, session.name);
      showToast(`Accepted ${selectedCaseId}`);
      draw();
    });
    container.querySelector('#drawer-status-save')?.addEventListener('click', () => {
      const st = container.querySelector('#drawer-status-sel')?.value;
      if (!selectedCaseId || !st) return;
      updateCaseStatus(selectedCaseId, { status: st, actor: session.name });
      showToast(`Status updated to ${st}`);
      draw();
    });
    container.querySelector('#drawer-reassign-btn')?.addEventListener('click', () => {
      const val = container.querySelector('#reassign-team')?.value || '';
      const [newTeam, newOwner] = val.split('|');
      const handoverNote = container.querySelector('#reassign-note')?.value.trim();
      if (!handoverNote) {
        showToast('Please enter a handover note first.');
        return;
      }
      reassignCase(selectedCaseId, { newOwner, newTeam, handoverNote, actor: session.name });
      showToast(`Reassigned to ${newOwner}`);
      draw();
    });
    container.querySelector('#drawer-resolve-btn')?.addEventListener('click', () => {
      const disp = container.querySelector('#resolve-disp')?.value || 'Resolved';
      const prevStatus = getCaseById(selectedCaseId)?.status || 'In progress';
      updateCaseStatus(selectedCaseId, {
        status: 'Resolved',
        actor: session.name,
        note: `Marked ${disp} — awaiting student confirmation.`,
        disposition: disp,
      });
      const idCopy = selectedCaseId;
      showToast(`Marked ${idCopy} as Resolved (${disp}).`, {
        undoLabel: 'Undo',
        onUndo: () => {
          updateCaseStatus(idCopy, { status: prevStatus, actor: session.name, note: 'Undo resolve action.' });
          draw();
        },
      });
      draw();
    });
    container.querySelector('#staff-msg-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = container.querySelector('#staff-msg-input');
      const txt = inp?.value.trim();
      if (!txt || !selectedCaseId) return;
      addCaseMessage(selectedCaseId, { from: 'staff', author: session.name, text: txt });
      draw();
    });

    // Capacity actions
    container.querySelectorAll('[data-cap-slots]').forEach((inp) => {
      inp.addEventListener('change', () => {
        updateTeamCapacity(inp.dataset.capSlots, { openSlots: Number(inp.value) });
        showToast(`Updated ${inp.dataset.capSlots} capacity`);
        draw();
      });
    });
    container.querySelectorAll('[data-cap-days]').forEach((inp) => {
      inp.addEventListener('change', () => {
        updateTeamCapacity(inp.dataset.capDays, { nextSlotInDays: Number(inp.value) });
        showToast(`Updated earliest slot for ${inp.dataset.capDays}`);
        draw();
      });
    });
    container.querySelectorAll('[data-cap-state]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const team = btn.dataset.capState;
        const st = btn.dataset.state;
        updateTeamCapacity(team, {
          state: st,
          openSlots: st === 'Full' ? 0 : 6,
          nextSlotInDays: st === 'Full' ? 12 : 1,
        });
        showToast(`${team} set to ${st} — student Plan screen updated live.`);
        draw();
      });
    });
    container.querySelector('#cap-reset-btn')?.addEventListener('click', () => {
      resetCapacity();
      showToast('Capacity reset to sample defaults.');
      draw();
    });

    // Admin settings actions
    container.querySelector('#toggle-clinician-signoff')?.addEventListener('click', () => {
      const s = getSettings();
      updateSettings({ clinicianApproved: !s.clinicianApproved }, session.name);
      draw();
    });
    container.querySelector('#save-admin-settings')?.addEventListener('click', () => {
      const h = Number(container.querySelector('#set-high-hrs')?.value || 8);
      const m = Number(container.querySelector('#set-mod-hrs')?.value || 48);
      const r = Number(container.querySelector('#set-ret-days')?.value || 90);
      const curr = getSettings();
      updateSettings({
        targetHours: { ...curr.targetHours, '2-High': h, '3-Moderate': m },
        retentionDays: r,
      }, session.name);
      showToast('Settings saved & recorded in audit log.');
      draw();
    });
    container.querySelector('#run-dry-test')?.addEventListener('click', () => {
      dryRunResults = [
        { label: 'Safety = Not sure', out: evaluateRules({ safety: 'Not sure' }) },
        { label: 'No shelter/food tonight', out: evaluateRules({ safety: 'Yes', practicalUrgency: 'no', needs: ['Housing'] }) },
        { label: 'PHQ-4 severe + Studies', out: evaluateRules({ safety: 'Yes', needs: ['Studies'], phq: [3, 3, 2, 2], impact: 'Most days' }) },
        { label: 'Money + Week deadline', out: evaluateRules({ safety: 'Yes', needs: ['Money'], phq: null, deadline: 'week', impact: 'Some days' }) },
      ];
      draw();
    });
  }

  // Keyboard shortcuts (j, k, a, r)
  function onKeyDown(e) {
    if (activeSection !== 'queue') return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const { list } = getFilteredCases();
    if (!list.length) return;
    const idx = list.findIndex((c) => c.id === selectedCaseId);
    if (e.key === 'j') {
      const next = list[Math.min(list.length - 1, idx + 1)];
      if (next) openCaseWithGuard(next);
    } else if (e.key === 'k') {
      const prev = list[Math.max(0, idx - 1)];
      if (prev) openCaseWithGuard(prev);
    } else if (e.key === 'a' && selectedCaseId) {
      acceptCase(selectedCaseId, session.name);
      draw();
    } else if (e.key === 'r' && selectedCaseId) {
      updateCaseStatus(selectedCaseId, { status: 'Resolved', actor: session.name, disposition: 'Resolved' });
      draw();
    }
  }

  document.removeEventListener('keydown', window.__odStaffKeyHandler);
  window.__odStaffKeyHandler = onKeyDown;
  document.addEventListener('keydown', onKeyDown);

  draw();
}
