// Staff / Team Lead / Admin Workspace (Shared brand identity, 4 KPI cards, slide-over drawer preserving scroll,
// mobile cards <720px, 12-team capacity bars, grouped directory, transparent rules + auto-scroll dry-run, Break-Glass)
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
  mergeDuplicateCasesByStaff,
  addCaseMessage,
  getSettings,
  updateSettings,
  getAuditLog,
  logBreakGlassAccess,
  resetDemoData,
} from '../core/caseService.js';
import { getSession, canAccessCase } from '../core/identityService.js';
import {
  closeAnimatedOverlay,
  esc,
  priorityPill,
  statusPill,
  teamBadge,
  initSegmentedControls,
  lineIcon,
  iconAlert,
  iconClock,
  iconCheck,
  showToast,
} from '../ui/components.js';

const PRIORITY_RANK = { '1-Critical': 0, '2-High': 1, '3-Moderate': 2, '4-Low': 3 };

function prioBorderClass(priority) {
  if (priority === '1-Critical') return 'prio-border-1';
  if (priority === '2-High') return 'prio-border-2';
  if (priority === '3-Moderate') return 'prio-border-3';
  return 'prio-border-4';
}

function formatAge(createdAt) {
  const hrs = (Date.now() - createdAt) / 3600e3;
  if (hrs < 1) return `${Math.max(1, Math.round(hrs * 60))}m`;
  if (hrs < 24) return `${hrs.toFixed(1)}h`;
  return `${Math.round(hrs / 24)}d`;
}

const DIRECTORY_GROUPS = [
  {
    title: 'Wellbeing & Crisis Support',
    teams: ['Duty Crisis Team', 'Counselling', 'Wellbeing Advisers', 'Campus Health Centre'],
  },
  {
    title: 'Financial & Practical Support',
    teams: ['Student Finance', 'Scholarships & Aid', 'Housing Office', 'International Student Desk'],
  },
  {
    title: 'Academic, Access & Peer Support',
    teams: ['Academic Advising', 'Disability & Access', 'Peer Support', 'Careers & Internships'],
  },
];

export function renderStaffWorkspace(container, { section = 'queue', navigate }) {
  const session = getSession();

  if (session.role === 'student') {
    navigate('/login', { tab: 'staff' });
    return;
  }

  let activeSection = section;
  if (session.role === 'admin' && section === 'queue') activeSection = 'settings';

  let queueTab = 'team';
  let filterPriority = 'ALL';
  let filterStatus = 'OPEN';
  let searchQuery = '';
  let onDuty = true;
  let selectedCaseId = null;
  let breakGlassIds = new Set();
  let breakGlassCandidate = null;
  let breakGlassError = '';
  let dryRunResults = null;
  let resolveDispChoice = null;
  let showTour = localStorage.getItem('onedoor_staff_tour_done') !== '1';

  function baseFiltered(list) {
    let out = [...list];
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      out = out.filter((c) =>
        c.id.toLowerCase().includes(q) ||
        c.studentName.toLowerCase().includes(q) ||
        c.teams.some((t) => t.toLowerCase().includes(q)) ||
        c.needs.some((n) => n.toLowerCase().includes(q))
      );
    }
    if (filterStatus === 'OPEN') {
      out = out.filter((c) => c.status !== 'Closed' && c.status !== 'Resolved');
    } else if (filterStatus !== 'ALL') {
      out = out.filter((c) => c.status === filterStatus);
    }
    if (filterPriority !== 'ALL') {
      out = out.filter((c) => c.priority === filterPriority);
    }
    return out;
  }

  function applyTabScope(list, tab) {
    if (tab === 'mine') {
      return list.filter((c) => c.assignedTo === session.name || c.coordinator === session.name);
    }
    if (tab === 'team') {
      return session.role === 'staff' ? list.filter((c) => (c.teams || []).includes(session.team)) : list;
    }
    if (tab === 'unassigned') {
      const un = list.filter((c) => !c.assignedTo);
      return session.role === 'staff' ? un.filter((c) => (c.teams || []).includes(session.team)) : un;
    }
    return list; // 'all' (Break-glass)
  }

  function getFilteredCases() {
    const settings = getSettings();
    const all = listAllCases();
    const filtered = baseFiltered(all);
    const scoped = applyTabScope(filtered, queueTab);

    scoped.sort((a, b) => {
      const pa = PRIORITY_RANK[a.priority] ?? 9;
      const pb = PRIORITY_RANK[b.priority] ?? 9;
      if (pa !== pb) return pa - pb;
      return a.targetAt - b.targetAt || a.createdAt - b.createdAt;
    });

    const tabCounts = {
      mine: applyTabScope(filtered, 'mine').length,
      team: applyTabScope(filtered, 'team').length,
      unassigned: applyTabScope(filtered, 'unassigned').length,
      all: filtered.length,
    };

    const sidebarActiveCount = session.role === 'admin'
      ? 0
      : applyTabScope(all.filter((c) => c.status !== 'Closed' && c.status !== 'Resolved'), 'team').length;

    return { list: scoped, all, settings, tabCounts, sidebarActiveCount };
  }

  function openCaseWithGuard(c) {
    if (session.role === 'admin') {
      showToast('Admin accounts cannot view student case content by default.');
      return;
    }
    const allowed = canAccessCase(session, c, { breakGlassApproved: breakGlassIds.has(c.id) });
    if (!allowed) {
      breakGlassCandidate = c;
      breakGlassError = '';
      draw();
      container.querySelector('#bg-reason-input')?.focus();
      return;
    }
    selectedCaseId = c.id;
    resolveDispChoice = c.disposition || 'Resolved';
    draw();
  }

  function draw(scrollTargetId = null) {
    const allCases = listAllCases();
    const openCritical = allCases.filter((c) => c.priority === '1-Critical' && c.status !== 'Closed' && c.status !== 'Resolved');
    const settings = getSettings();
    const capMap = getCapacityMap();
    const isLeadOrAdmin = session.role === 'lead' || session.role === 'admin';
    const { list, tabCounts, sidebarActiveCount } = getFilteredCases();
    const isFiltered = Boolean(searchQuery.trim()) || filterPriority !== 'ALL' || filterStatus !== 'OPEN';

    // KPI counts based on visible team/lead scope of open cases
    const openScope = applyTabScope(allCases.filter((c) => c.status !== 'Closed' && c.status !== 'Resolved'), 'team');
    const now = Date.now();
    const waitingCount = openScope.filter((c) => c.status === 'Received' || !c.assignedTo).length;
    const dueTodayCount = openScope.filter((c) => c.targetAt >= now && (c.targetAt - now) <= 24 * 3600e3).length;
    const overdueCount = openScope.filter((c) => c.targetAt < now || c.priority === '1-Critical').length;
    const capacityLeft = session.role === 'staff'
      ? (capMap[session.team]?.openSlots ?? 0)
      : Object.values(capMap).reduce((sum, item) => sum + (item.openSlots || 0), 0);

    let mainHtml = '';

    if (activeSection === 'queue') {
      const selectedCase = selectedCaseId ? getCaseById(selectedCaseId) : null;
      const canShowDrawer = selectedCase && canAccessCase(session, selectedCase, { breakGlassApproved: breakGlassIds.has(selectedCase.id) });

      mainHtml = `
        <div class="stack-16">
          <div class="row-between">
            <div>
              <h1 class="student-heading" style="font-size:28px;line-height:36px;" tabindex="-1">Priority Queue</h1>
              <p class="small muted">Signed in as <strong>${esc(session.name)}</strong> (${esc(session.team)}) · Sorted by ServiceNow priority, then time to target</p>
            </div>
            <div class="row-wrap">
              <label class="sr-only" for="staff-search">Search case ID, team, or need</label>
              <input id="staff-search" class="input" style="min-height:42px;width:230px;" type="search" placeholder="Search case ID or team" value="${esc(searchQuery)}">
              <button type="button" class="choice-chip${onDuty ? ' selected' : ''}" style="min-height:42px;" id="toggle-duty" aria-pressed="${onDuty}">
                ${onDuty ? '<span class="pulse-dot" aria-hidden="true"></span>' : ''}<span>${onDuty ? 'On duty' : 'Off duty'}</span>
              </button>
              <button type="button" class="btn-quiet" style="min-height:42px;" id="staff-reset-demo">Reset demo</button>
            </div>
          </div>

          <!-- 4 KPI Cards -->
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="caption">Waiting</div>
              <div class="kpi-val">${waitingCount}</div>
            </div>
            <div class="kpi-card">
              <div class="caption">Due today</div>
              <div class="kpi-val">${dueTodayCount}</div>
            </div>
            <div class="kpi-card">
              <div class="caption">Overdue / Critical</div>
              <div class="kpi-val" style="color:${overdueCount > 0 ? 'var(--error)' : 'var(--text)'};">${overdueCount}</div>
            </div>
            <div class="kpi-card">
              <div class="caption">${session.role === 'staff' ? 'Team slots left' : 'Open slots (12 teams)'}</div>
              <div class="kpi-val" style="color:var(--accent);">${capacityLeft}</div>
            </div>
          </div>

          ${showTour ? `
            <div class="banner info">
              ${iconCheck()}
              <div class="row-between" style="flex:1;">
                <span><strong>Staff quick guide:</strong> Use <span class="mono">j/k</span> to move, <span class="mono">a</span> to accept, <span class="mono">r</span> to resolve, <span class="mono">Esc</span> to close drawer.</span>
                <button type="button" class="btn-text" style="min-height:32px;" id="dismiss-tour">Got it</button>
              </div>
            </div>
          ` : ''}

          ${openCritical.length > 0 && session.role !== 'admin' ? `
            <div class="banner error">
              ${iconAlert()}
              <div class="row-between" style="flex:1;">
                <span><strong>${openCritical.length} Critical safety alert(s) waiting</strong> — ${esc(openCritical[0].id)} (${esc(openCritical[0].studentName)})</span>
                <button type="button" class="btn-primary" style="min-height:38px;padding:4px 14px;font-size:14px;" id="open-critical-now">Open now</button>
              </div>
            </div>
          ` : ''}

          <div class="row-between">
            <div class="seg-group" role="tablist" aria-label="Queue scope" style="flex-wrap:wrap;">
              <span class="seg-thumb" aria-hidden="true"></span>
              <button type="button" role="tab" class="seg-btn no-thumb-fallback" data-qtab="mine" aria-pressed="${queueTab === 'mine'}">Mine (${tabCounts.mine})</button>
              <button type="button" role="tab" class="seg-btn no-thumb-fallback" data-qtab="team" aria-pressed="${queueTab === 'team'}">My Team (${tabCounts.team})</button>
              <button type="button" role="tab" class="seg-btn no-thumb-fallback" data-qtab="unassigned" aria-pressed="${queueTab === 'unassigned'}">Unassigned (${tabCounts.unassigned})</button>
              <button type="button" role="tab" class="seg-btn no-thumb-fallback" data-qtab="all" aria-pressed="${queueTab === 'all'}">All Teams (${tabCounts.all})</button>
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

          ${list.length === 0 ? `
            <div class="card" style="padding:36px;text-align:center;justify-items:center;" class="stack-12">
              <strong style="display:block;margin-bottom:8px;">${isFiltered ? 'No cases match your search or filters.' : 'All caught up. Nothing waiting for your team.'}</strong>
              ${isFiltered ? `
                <button type="button" class="btn-secondary" style="min-height:40px;padding:6px 14px;font-size:14.5px;" id="clear-queue-filters">Clear search &amp; filters</button>
              ` : `
                <span class="small muted">Switch to "All Teams" or change filters to inspect other sample cases.</span>
              `}
            </div>
          ` : `
            <!-- Desktop Queue Table -->
            <div class="queue-table-wrap">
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
                    const clk = clockState(c.createdAt, c.priority, now, settings.targetHours);
                    const clkClass = clk === 'red' ? 'pill-error' : clk === 'amber' ? 'pill-amber' : 'pill-neutral';
                    const isSel = selectedCaseId === c.id;
                    const isAccepted = c.status !== 'Received';
                    const isFresh = !c.sample && (now - c.createdAt) < 10 * 60 * 1000;
                    return `
                      <tr class="queue-row ${prioBorderClass(c.priority)}${isSel ? ' selected' : ''}${isFresh ? ' new-pulse' : ''}" data-case-id="${esc(c.id)}">
                        <td style="white-space:nowrap;">${priorityPill(c.priority)}</td>
                        <td class="mono" style="font-weight:600;white-space:nowrap;">
                          ${esc(c.id)}
                          ${isFresh ? `<span class="pill pill-info" style="min-height:22px;padding:1px 8px;font-size:12px;"><span class="pulse-dot" aria-hidden="true"></span><span>New</span></span>` : ''}
                          ${c.sample ? ' <span class="caption">(Sample)</span>' : ''}
                        </td>
                        <td>${c.needs.map((n) => `<span class="pill pill-neutral" style="margin:1px;">${esc(n)}</span>`).join('')}</td>
                        <td style="white-space:nowrap;">${statusPill(c.status)}</td>
                        <td class="tabular" style="white-space:nowrap;">${esc(formatAge(c.createdAt))}</td>
                        <td style="white-space:nowrap;"><span class="pill ${clkClass} tabular">${iconClock()}<span>${esc(timeRemainingText(c.targetAt))}</span></span></td>
                        <td class="small">${esc(c.assignedTo || 'Unassigned')}</td>
                        <td class="small muted" style="white-space:nowrap;">${esc(c.contactPreference || 'text')}</td>
                        <td style="white-space:nowrap;">
                          ${!isAccepted
                            ? `<button type="button" class="row-accept-btn" data-quick-accept="${esc(c.id)}">Accept</button>`
                            : `<span class="caption">Accepted</span>`}
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>

            <!-- Mobile Queue Cards (<720px) -->
            <div class="queue-mobile-cards">
              ${list.map((c) => {
                const clk = clockState(c.createdAt, c.priority, now, settings.targetHours);
                const clkClass = clk === 'red' ? 'pill-error' : clk === 'amber' ? 'pill-amber' : 'pill-neutral';
                const isAccepted = c.status !== 'Received';
                const isFresh = !c.sample && (now - c.createdAt) < 10 * 60 * 1000;
                return `
                  <article class="card stack-12 queue-row ${prioBorderClass(c.priority)}${selectedCaseId === c.id ? ' selected' : ''}" data-case-id="${esc(c.id)}">
                    <div class="row-between">
                      <span class="mono" style="font-weight:700;">${esc(c.id)} ${isFresh ? '<span class="pill pill-info">New</span>' : ''}</span>
                      ${priorityPill(c.priority)}
                    </div>
                    <div class="row-between">
                      ${statusPill(c.status)}
                      <span class="pill ${clkClass} tabular">${iconClock()}<span>${esc(timeRemainingText(c.targetAt))}</span></span>
                    </div>
                    <div class="small muted">${esc(c.needs.join(', '))} · ${esc(c.assignedTo || 'Unassigned')}</div>
                    <div class="row-between">
                      <span class="caption">${esc(c.studentName)}</span>
                      ${!isAccepted
                        ? `<button type="button" class="row-accept-btn" data-quick-accept="${esc(c.id)}">Accept</button>`
                        : `<span class="caption">Accepted</span>`}
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          `}

          ${canShowDrawer ? renderCaseDrawerOverlayHtml(selectedCase, allCases) : ''}
        </div>
      `;
    } else if (activeSection === 'capacity') {
      const canEditAny = isLeadOrAdmin;
      mainHtml = `
        <div class="stack-24">
          <div class="row-between">
            <div>
              <h1 class="student-heading" style="font-size:28px;line-height:36px;" tabindex="-1">12-Team Capacity &amp; Fallback Ladder</h1>
              <p class="small muted">
                ${canEditAny
                  ? 'All 12 university teams shown. Editing open slots updates the student-facing earliest working-day date live.'
                  : `Showing all 12 teams. As ${esc(session.team)}, you can edit your own team's capacity; other teams are read-only.`}
              </p>
            </div>
            ${canEditAny ? `<button type="button" class="btn-secondary" style="min-height:42px;padding:6px 14px;font-size:14.5px;" id="cap-reset-btn">Reset sample capacity</button>` : ''}
          </div>

          <div class="grid-2">
            ${Object.entries(capMap).map(([teamName, cap], idx) => {
              const canEditThisTeam = canEditAny || session.team === teamName;
              const badgeCls = cap.state === 'Full' ? 'pill-error' : cap.state === 'Limited' ? 'pill-amber' : 'pill-success';
              const maxBar = Math.max(8, cap.openSlots || 0);
              const pct = cap.state === 'Full' ? 100 : Math.min(100, Math.round(((maxBar - cap.openSlots) / maxBar) * 100));
              const delayMs = Math.min(idx * 30, 300);
              return `
                <article class="card stack-12">
                  <div class="row-between">
                    ${teamBadge(teamName)}
                    <span class="pill ${badgeCls}">${esc(cap.state)}</span>
                  </div>

                  <div class="stack-8" style="gap:4px;">
                    <div class="row-between caption">
                      <span>Load / Open slots: <strong>${cap.openSlots}</strong></span>
                      <span>Held for 2-High: ${cap.heldForHigh}</span>
                    </div>
                    <div class="cap-bar-track" aria-hidden="true">
                      <div class="cap-bar-fill${cap.state === 'Full' || cap.state === 'Limited' ? ' amber' : ''}" style="width:${pct}%;--cap-delay:${delayMs}ms;"></div>
                    </div>
                  </div>

                  <div class="grid-2" style="gap:10px;">
                    <div class="field">
                      <label>Open slots</label>
                      <input type="number" min="0" max="20" class="input" style="min-height:42px;" data-cap-slots="${esc(teamName)}" value="${cap.openSlots}" ${canEditThisTeam ? '' : 'disabled'}>
                    </div>
                    <div class="field">
                      <label>Earliest slot (working days)</label>
                      <input type="number" min="0" max="30" class="input" style="min-height:42px;" data-cap-days="${esc(teamName)}" value="${cap.nextSlotInDays}" ${canEditThisTeam ? '' : 'disabled'}>
                    </div>
                  </div>

                  <div class="stack-8" style="gap:2px;">
                    <span class="caption">Fallback ladder: <strong>${esc(cap.equivalent || 'Tele-support')}</strong></span>
                    ${cap.interimAction ? `<span class="caption">Interim action: ${esc(cap.interimAction)}</span>` : ''}
                  </div>

                  <div class="row-between">
                    <span class="caption">Updated ${new Date(cap.lastUpdated || now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    ${canEditThisTeam ? `
                      <div class="row-wrap">
                        <button type="button" class="row-accept-btn" data-cap-state="${esc(teamName)}" data-state="Open">Set Open</button>
                        <button type="button" class="row-accept-btn" data-cap-state="${esc(teamName)}" data-state="Full">Set Full</button>
                      </div>
                    ` : `<span class="caption">Read-only</span>`}
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else if (activeSection === 'directory') {
      mainHtml = `
        <div class="stack-24">
          <div>
            <h1 class="student-heading" style="font-size:28px;line-height:36px;" tabindex="-1">12-Department Service Directory</h1>
            <p class="small muted">Maintained by: <strong>${esc(SERVICE_DIRECTORY_OWNER)}</strong></p>
          </div>

          ${DIRECTORY_GROUPS.map((grp) => {
            const teams = grp.teams
              .map((name) => SERVICE_DIRECTORY.find((d) => d.name === name))
              .filter(Boolean);
            return `
              <section class="stack-12">
                <p class="eyebrow">${esc(grp.title)}</p>
                <div class="grid-2">
                  ${teams.map((d) => `
                    <article class="card stack-8">
                      <div class="row-between">
                        ${teamBadge(d.name)}
                        <span class="caption">${esc(d.hours)}</span>
                      </div>
                      <p class="small">${esc(d.handles)}</p>
                      <p class="caption"><strong>Lead:</strong> ${esc(d.lead)} · <strong>Contact:</strong> ${esc(d.contact)}</p>
                      <p class="caption"><strong>Location:</strong> ${esc(d.location || 'Student Services Hub')}</p>
                    </article>
                  `).join('')}
                </div>
              </section>
            `;
          }).join('')}
        </div>
      `;
    } else if (activeSection === 'settings') {
      const audit = getAuditLog();
      mainHtml = `
        <div class="stack-24">
          <div>
            <h1 class="student-heading" style="font-size:28px;line-height:36px;" tabindex="-1">Settings, Written Rule Matrix &amp; Audit Log</h1>
            <p class="small muted">Rule version: <span class="mono">${esc(settings.ruleVersion)}</span> · Clinician sign-off: <strong>${settings.clinicianApproved ? 'Approved' : 'Pending clinician review'}</strong></p>
          </div>

          ${!isLeadOrAdmin ? `
            <div class="banner amber">
              ${iconAlert()}
              <span>Lead or Admin role required to edit response target times, retention window, or clinician sign-off. View-only mode active for Staff.</span>
            </div>
          ` : ''}

          <div class="card stack-16">
            <div class="row-between">
              <strong>Response Target Hours &amp; Retention Policy (Lead / Admin only)</strong>
              ${isLeadOrAdmin ? `
                <button type="button" class="btn-secondary" style="min-height:40px;padding:4px 12px;font-size:14px;" id="toggle-clinician-signoff">
                  ${settings.clinicianApproved ? 'Mark sign-off pending' : 'Record clinician sign-off (Demo)'}
                </button>
              ` : ''}
            </div>
            <div class="grid-3">
              <div class="field">
                <label for="set-high-hrs">2-High target (hours)</label>
                <input id="set-high-hrs" type="number" class="input" style="min-height:42px;" value="${settings.targetHours['2-High']}" ${isLeadOrAdmin ? '' : 'disabled'}>
              </div>
              <div class="field">
                <label for="set-mod-hrs">3-Moderate target (hours)</label>
                <input id="set-mod-hrs" type="number" class="input" style="min-height:42px;" value="${settings.targetHours['3-Moderate']}" ${isLeadOrAdmin ? '' : 'disabled'}>
              </div>
              <div class="field">
                <label for="set-ret-days">Retention window (days)</label>
                <input id="set-ret-days" type="number" class="input" style="min-height:42px;" value="${settings.retentionDays}" ${isLeadOrAdmin ? '' : 'disabled'}>
              </div>
            </div>
            <div class="row-between">
              <span class="caption">Students see neutral lock-screen text: "${esc(settings.neutralNotifText)}"</span>
              ${isLeadOrAdmin ? `<button type="button" class="btn-primary" style="min-height:44px;" id="save-admin-settings">Save settings</button>` : ''}
            </div>
          </div>

          <div class="card stack-12">
            <div class="row-between">
              <div>
                <strong>Written Rule Matrix</strong>
                <p class="caption">No AI, no hidden scoring — deterministic university rules reviewable by leads.</p>
              </div>
              <button type="button" class="btn-secondary" style="min-height:40px;padding:4px 14px;font-size:14px;" id="run-dry-test">Dry-run against 4 sample personas</button>
            </div>
            ${dryRunResults ? `
              <div class="card-subtle stack-8" id="dry-run-output">
                <strong class="small">Dry-run simulation output:</strong>
                ${dryRunResults.map((d) => `
                  <div class="row-between small">
                    <span>${esc(d.label)}</span>
                    <span>${priorityPill(d.out.priority)} · <span class="mono">${esc(d.out.ruleId)}</span> → ${esc(d.out.services.join(', '))}</span>
                  </div>
                `).join('')}
              </div>
            ` : ''}
            <div class="queue-table-wrap rules-table-scroll">
              <table class="queue-table">
                <thead>
                  <tr><th>Rule ID</th><th>Condition</th><th>Route</th><th>Priority</th><th>Review</th></tr>
                </thead>
                <tbody>
                  ${RULE_MATRIX.map((r) => `
                    <tr>
                      <td class="mono" style="white-space:nowrap;"><strong>${esc(r.id)}</strong></td>
                      <td class="small">${esc(r.condition)}</td>
                      <td class="small">${esc(r.route)}</td>
                      <td style="white-space:nowrap;">${r.priority.startsWith('1-') || r.priority.startsWith('2-') || r.priority.startsWith('3-') || r.priority.startsWith('4-') ? priorityPill(r.priority) : esc(r.priority)}</td>
                      <td class="caption">${esc(r.clinicianReview)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card stack-12">
            <strong>Role Permissions Matrix (Least Privilege)</strong>
            <div class="queue-table-wrap">
              <table class="queue-table">
                <thead>
                  <tr>
                    <th>Capability</th>
                    <th>Student</th>
                    <th>Staff</th>
                    <th>Team Lead</th>
                    <th>System Admin</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td class="small">Own team queue &amp; accept/update</td><td class="caption">—</td><td class="small">Yes</td><td class="small">All 12 teams</td><td class="caption">Hidden (privacy)</td></tr>
                  <tr><td class="small">Raw PHQ-4 item answers</td><td class="caption">Private draft</td><td class="small">Hidden (level only)</td><td class="small">Hidden</td><td class="small">Hidden</td></tr>
                  <tr><td class="small">Edit team capacity</td><td class="caption">—</td><td class="small">Own team only</td><td class="small">All 12 teams</td><td class="small">All 12 teams</td></tr>
                  <tr><td class="small">Targets, retention &amp; clinician sign-off</td><td class="caption">—</td><td class="caption">View only</td><td class="small">Yes (audited)</td><td class="small">Yes (audited)</td></tr>
                  <tr><td class="small">Cross-team break-glass with reason</td><td class="caption">—</td><td class="small">Reason logged</td><td class="small">Lead alerted</td><td class="small">Audit oversight</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="card stack-12">
            <div class="stack-8" style="gap:2px;">
              <strong>Break-glass Cross-team Access &amp; Reason Log</strong>
              <p class="caption">Outside-team viewing requires a written reason recorded below with actor and timestamp.</p>
            </div>
            <div class="grid-2" style="gap:10px;align-items:end;">
              <div class="field">
                <label for="admin-bg-case">Select active case</label>
                <select id="admin-bg-case" class="demo-select">
                  ${allCases.filter((c) => c.status !== 'Closed').map((c) => `<option value="${esc(c.id)}">${esc(c.id)} · ${esc(c.teams.join(', '))}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="admin-bg-reason">Justification reason (required)</label>
                <input id="admin-bg-reason" class="input" style="min-height:42px;" type="text" placeholder="e.g. Duty safety audit / Lead escalation verification">
              </div>
            </div>
            <div class="row-wrap">
              <button type="button" class="btn-secondary" style="min-height:42px;font-size:14.5px;" id="admin-bg-submit">
                ${session.role === 'admin' ? 'Log break-glass audit entry' : 'Confirm break-glass &amp; open case'}
              </button>
            </div>
          </div>

          <div class="card stack-12">
            <strong>Audit Log (actor, action, target, timestamp)</strong>
            <div class="stack-8" style="max-height:260px;overflow-y:auto;">
              ${audit.length === 0 ? '<p class="small muted">No audit entries yet.</p>' : audit.map((a) => `
                <div class="row-between small" style="border-bottom:1px solid var(--border);padding-bottom:6px;">
                  <span><strong class="mono">${esc(a.action)}</strong> · ${esc(a.actor)} → ${esc(a.target)} ${a.detail ? `(${esc(a.detail)})` : ''}</span>
                  <span class="caption">${new Date(a.at).toLocaleTimeString()}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="staff-layout">
        <aside class="staff-sidebar" aria-label="Staff navigation">
          ${session.role !== 'admin' ? `
            <button type="button" class="side-nav-btn" data-staff-nav="queue" aria-current="${activeSection === 'queue' ? 'page' : 'false'}">
              <span class="side-nav-btn-left">${lineIcon('folder', 17)}<span>Queue</span></span>
              <span class="pill pill-neutral">${sidebarActiveCount}</span>
            </button>
          ` : ''}
          <button type="button" class="side-nav-btn" data-staff-nav="capacity" aria-current="${activeSection === 'capacity' ? 'page' : 'false'}">
            <span class="side-nav-btn-left">${lineIcon('compass', 17)}<span>Capacity (12)</span></span>
          </button>
          <button type="button" class="side-nav-btn" data-staff-nav="directory" aria-current="${activeSection === 'directory' ? 'page' : 'false'}">
            <span class="side-nav-btn-left">${lineIcon('users', 17)}<span>12 Teams</span></span>
          </button>
          <button type="button" class="side-nav-btn" data-staff-nav="settings" aria-current="${activeSection === 'settings' ? 'page' : 'false'}">
            <span class="side-nav-btn-left">${lineIcon('settings', 17)}<span>Rules &amp; Audit</span></span>
          </button>
        </aside>

        <div class="staff-main card-enter">${mainHtml}</div>
      </div>

      ${breakGlassCandidate ? `
        <div class="sheet-backdrop open" id="bg-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="bg-modal-title">
          <div class="sheet-panel stack-16">
            <div class="row-between">
              <h2 id="bg-modal-title" class="student-heading" style="font-size:22px;">Break-glass access required</h2>
              <button type="button" class="btn-quiet" style="min-height:36px;" id="bg-cancel-x" aria-label="Close">×</button>
            </div>
            <p class="small muted">
              Case <strong class="mono">${esc(breakGlassCandidate.id)}</strong> belongs to <strong>${esc(breakGlassCandidate.teams.join(', '))}</strong>.
              Viewing outside your team (${esc(session.team)}) logs your name (${esc(session.name)}), timestamp, and reason to the audit log and alerts the Team Lead.
            </p>
            <div class="field">
              <label for="bg-reason-input">Reason for break-glass access</label>
              <input id="bg-reason-input" class="input" type="text" placeholder="e.g. Urgent student cross-team check">
              ${breakGlassError ? `<span class="field-error">${esc(breakGlassError)}</span>` : ''}
            </div>
            <div class="row-wrap">
              <button type="button" class="btn-primary" id="bg-confirm-btn">Confirm break-glass &amp; open case</button>
              <button type="button" class="btn-secondary" id="bg-cancel-btn">Cancel</button>
            </div>
          </div>
        </div>
      ` : ''}
    `;

    bindEvents();
    if (scrollTargetId) {
      container.querySelector(`#${scrollTargetId}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function renderCaseDrawerOverlayHtml(c, allCases) {
    const isAccepted = c.status !== 'Received';
    const currentDisp = resolveDispChoice ?? (c.disposition || 'Resolved');
    const survivingCandidates = allCases.filter((other) => other.id !== c.id && other.status !== 'Closed');
    const currentTeam = c.coordinatorTeam || c.teams[0] || '';
    const currentOwnerKey = `${currentTeam}|${c.assignedTo || c.coordinator}`;

    return `
      <div class="drawer-overlay-backdrop" id="drawer-backdrop">
        <aside class="drawer-overlay-panel" id="staff-case-drawer" role="dialog" aria-modal="true" aria-label="Case detail ${esc(c.id)}">
          <div class="row-between">
            <div>
              <span class="mono" style="font-weight:700;font-size:18px;">${esc(c.id)}</span>
              <div class="caption">${esc(c.studentName)} · Rule ${esc(c.ruleId)} (${esc(c.ruleVersion)})</div>
            </div>
            <button type="button" class="btn-quiet" style="min-height:36px;" id="close-drawer">Close ×</button>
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
            <div><strong>Next step time:</strong> ${esc(c.nextDateText)}</div>
            <div><strong>How they want to be reached:</strong> ${esc(c.contactPreference || 'text')}${c.contactDetail ? ` (${esc(c.contactDetail)})` : ''} · ${esc(c.timingPreference || 'anytime')}</div>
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
            ${!isAccepted
              ? `<button type="button" class="btn-primary" style="min-height:42px;padding:6px 14px;font-size:14.5px;" id="drawer-accept">Accept</button>`
              : `<span class="pill pill-success">${iconCheck()}<span>Accepted</span></span>`}
            <select id="drawer-status-sel" class="demo-select" style="min-height:42px;">
              ${['Received', 'Assigned', 'In touch', 'In progress', 'Resolved', 'Closed']
                .filter((s) => ['Received', 'Assigned', 'In touch', 'In progress'].includes(s) || c.status === s)
                .map((s) => `<option value="${esc(s)}"${c.status === s ? ' selected' : ''}>${esc(s)}</option>`)
                .join('')}
            </select>
            <button type="button" class="btn-secondary" style="min-height:42px;padding:6px 12px;font-size:14.5px;" id="drawer-status-save">Update status</button>
          </div>

          <div class="card stack-8" style="padding:14px;">
            <strong class="caption">Reassign (handover note required)</strong>
            <select id="reassign-team" class="demo-select">
              <option value="">Current: ${esc(c.assignedTo || 'Unassigned')} — choose new owner</option>
              ${SERVICE_DIRECTORY.map((d) => {
                const val = `${d.name}|${d.staff[0]}`;
                return `<option value="${esc(val)}"${val === currentOwnerKey ? ' selected' : ''}>${esc(d.name)} — ${esc(d.staff[0])}</option>`;
              }).join('')}
            </select>
            <input id="reassign-note" class="input" style="min-height:42px;" type="text" placeholder="Handover note so student never repeats story...">
            <button type="button" class="btn-secondary" style="min-height:42px;font-size:14.5px;" id="drawer-reassign-btn">Reassign with note</button>
          </div>

          <div class="card stack-8" style="padding:14px;">
            <strong class="caption">Resolve / Disposition</strong>
            <div class="row-wrap">
              <select id="resolve-disp" class="demo-select" style="flex:1;">
                <option value="Resolved"${currentDisp === 'Resolved' ? ' selected' : ''}>Resolved (help reached student)</option>
                <option value="Duplicate"${currentDisp === 'Duplicate' ? ' selected' : ''}>Duplicate (merge into surviving case)</option>
                <option value="Test / not genuine"${currentDisp === 'Test / not genuine' ? ' selected' : ''}>Test / not genuine</option>
                <option value="Unreachable"${currentDisp === 'Unreachable' ? ' selected' : ''}>Unreachable (neutral no-response)</option>
              </select>
              <button type="button" class="btn-primary" style="min-height:42px;padding:6px 14px;font-size:14.5px;" id="drawer-resolve-btn">Apply</button>
            </div>
            ${currentDisp === 'Duplicate' && survivingCandidates.length > 0 ? `
              <div class="stack-8" style="margin-top:4px;">
                <label class="caption" for="merge-surviving-id">Surviving case to keep &amp; notify student:</label>
                <select id="merge-surviving-id" class="demo-select">
                  ${survivingCandidates.map((sc) => `<option value="${esc(sc.id)}">${esc(sc.id)} · ${esc(sc.studentName)} (${esc(sc.teams[0])})</option>`).join('')}
                </select>
              </div>
            ` : ''}
          </div>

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
              <input id="staff-msg-input" class="input" style="min-height:42px;" type="text" placeholder="Message student in app...">
              <button type="submit" class="btn-secondary" style="min-height:42px;padding:6px 12px;">Send</button>
            </form>
          </div>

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
      </div>
    `;
  }

  function closeDrawerAnimated() {
    const bd = container.querySelector('#drawer-backdrop');
    if (bd && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      bd.classList.add('is-closing');
      setTimeout(() => {
        selectedCaseId = null;
        resolveDispChoice = null;
        draw();
      }, 210);
    } else {
      selectedCaseId = null;
      resolveDispChoice = null;
      draw();
    }
  }

  function closeBgModalAnimated() {
    const bd = container.querySelector('#bg-modal-backdrop');
    closeAnimatedOverlay(bd, () => {
      breakGlassCandidate = null;
      draw();
    });
  }

  function bindEvents() {
    initSegmentedControls(container);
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

    container.querySelector('#clear-queue-filters')?.addEventListener('click', () => {
      searchQuery = '';
      filterPriority = 'ALL';
      filterStatus = 'OPEN';
      draw();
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
      const crit = listAllCases().find((c) => c.priority === '1-Critical' && c.status !== 'Closed' && c.status !== 'Resolved');
      if (crit) openCaseWithGuard(crit);
    });
    container.querySelector('#staff-reset-demo')?.addEventListener('click', () => {
      resetDemoData();
      resetCapacity();
      selectedCaseId = null;
      resolveDispChoice = null;
      showToast('Sample cases and capacity reset.');
      draw();
    });

    // Break-glass modal events
    container.querySelector('#bg-cancel-btn')?.addEventListener('click', closeBgModalAnimated);
    container.querySelector('#bg-cancel-x')?.addEventListener('click', closeBgModalAnimated);
    container.querySelector('#bg-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'bg-modal-backdrop') closeBgModalAnimated();
    });
    container.querySelector('#bg-confirm-btn')?.addEventListener('click', () => {
      const reason = container.querySelector('#bg-reason-input')?.value.trim();
      if (!reason) {
        breakGlassError = 'Please enter a reason to record in the audit log.';
        draw();
        return;
      }
      const targetCase = breakGlassCandidate;
      breakGlassIds.add(targetCase.id);
      logBreakGlassAccess(targetCase.id, session.name, reason);
      breakGlassCandidate = null;
      breakGlassError = '';
      selectedCaseId = targetCase.id;
      resolveDispChoice = targetCase.disposition || 'Resolved';
      showToast(`Break-glass logged for ${targetCase.id}. Team Lead alerted.`);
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

    // Slide-over drawer actions
    container.querySelector('#drawer-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'drawer-backdrop') closeDrawerAnimated();
    });
    container.querySelector('#close-drawer')?.addEventListener('click', closeDrawerAnimated);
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
      if (!val) {
        showToast('Choose a new team/owner first.');
        return;
      }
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
    container.querySelector('#resolve-disp')?.addEventListener('change', (e) => {
      resolveDispChoice = e.target.value;
      draw();
    });
    container.querySelector('#drawer-resolve-btn')?.addEventListener('click', () => {
      const disp = container.querySelector('#resolve-disp')?.value || 'Resolved';
      resolveDispChoice = disp;

      if (disp === 'Duplicate') {
        const survivingId = container.querySelector('#merge-surviving-id')?.value;
        if (survivingId) {
          mergeDuplicateCasesByStaff({
            duplicateCaseId: selectedCaseId,
            survivingCaseId: survivingId,
            actor: session.name,
          });
          showToast(`Merged ${selectedCaseId} into surviving case ${survivingId}.`);
          draw();
          return;
        }
      }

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
          nextSlotInDays: st === 'Full' ? 8 : 1,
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

    // Admin settings actions (Lead / Admin only)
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
    container.querySelector('#admin-bg-submit')?.addEventListener('click', () => {
      const targetId = container.querySelector('#admin-bg-case')?.value;
      const reason = container.querySelector('#admin-bg-reason')?.value.trim();
      if (!reason) {
        showToast('Enter a justification reason first.');
        container.querySelector('#admin-bg-reason')?.focus();
        return;
      }
      if (!targetId) return;
      logBreakGlassAccess(targetId, `${session.name} (${session.role})`, reason);
      if (session.role !== 'admin') {
        breakGlassIds.add(targetId);
        selectedCaseId = targetId;
        activeSection = 'queue';
      }
      showToast(`Break-glass reason logged in audit trail for ${targetId}.`);
      draw();
    });
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      if (breakGlassCandidate) {
        closeBgModalAnimated();
        return;
      }
      if (selectedCaseId) {
        closeDrawerAnimated();
        return;
      }
    }
    if (activeSection !== 'queue') return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const { list: qList } = getFilteredCases();
    if (!qList.length) return;
    const idx = qList.findIndex((c) => c.id === selectedCaseId);
    if (e.key === 'j') {
      const next = qList[Math.min(qList.length - 1, idx + 1)];
      if (next) openCaseWithGuard(next);
    } else if (e.key === 'k') {
      const prev = qList[Math.max(0, idx - 1)];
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
