// Case service: drafts (autosave + expiry), idempotent creation, duplicate merge,
// parent/sub-task coordination, append-only status history, escalation, and audit log.
import {
  APP_META,
  MISUSE_LIMITS,
  TARGET_HOURS,
  SERVICE_DIRECTORY,
  createSampleCases,
} from '../config/rules.config.js';
import { evaluateRules, clockState, getTargetHours } from './ruleEngine.js';
import { sendNeutralNotification } from './notificationService.js';
import { getItem, setItem, removeItem } from './storage.js';

const CASES_KEY = 'onedoor_cases_v2';
const DRAFT_KEY = 'onedoor_draft_v2';
const AUDIT_KEY = 'onedoor_audit_v2';
const SETTINGS_KEY = 'onedoor_settings_v2';
const DRAFT_EXPIRY_MS = 4 * 3600e3; // 4h auto-expiry for shared phone safety

function readJSON(key, fallback) {
  return getItem(key, fallback);
}

function writeJSON(key, value) {
  setItem(key, value);
}

// Non-guessable Case ID (Workflow §3: random suffix, never purely sequential)
export function generateCaseId(existingIds = []) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let suffix = '';
    for (let i = 0; i < 4; i += 1) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    const candidate = `OD-${year}-${suffix}`;
    if (!existingIds.includes(candidate)) return candidate;
  }
  return `OD-${year}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

export function getSettings() {
  const stored = readJSON(SETTINGS_KEY, null);
  if (stored) return stored;
  const initial = {
    ruleVersion: APP_META.ruleMatrixVersion,
    clinicianApproved: false,
    targetHours: { ...TARGET_HOURS },
    retentionDays: APP_META.retentionDays,
    maxOpenPerCategory: MISUSE_LIMITS.maxOpenPerCategory,
    dailyCaseCap: MISUSE_LIMITS.dailyCaseCap,
    neutralNotifText: 'One Door: You have an update on your request.',
  };
  writeJSON(SETTINGS_KEY, initial);
  return initial;
}

export function updateSettings(patch, actor = 'System Admin') {
  const next = { ...getSettings(), ...patch };
  writeJSON(SETTINGS_KEY, next);
  appendAudit({ actor, action: 'settings_updated', target: 'rule_config', detail: JSON.stringify(patch) });
  return next;
}

export function getAuditLog() {
  return readJSON(AUDIT_KEY, []);
}

export function appendAudit({ actor, action, target, detail = '' }) {
  const log = getAuditLog();
  log.unshift({
    id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    at: Date.now(),
    actor,
    action,
    target,
    detail,
  });
  writeJSON(AUDIT_KEY, log.slice(0, 100));
}

// Drafts with auto-expiry and offline queue flag
export function saveDraft(draft) {
  writeJSON(DRAFT_KEY, {
    ...draft,
    savedAt: Date.now(),
    expiresAt: Date.now() + DRAFT_EXPIRY_MS,
  });
}

export function loadDraft() {
  const d = readJSON(DRAFT_KEY, null);
  if (!d) return null;
  if (d.expiresAt && Date.now() > d.expiresAt) {
    deleteDraft();
    return null;
  }
  return d;
}

export function deleteDraft() {
  removeItem(DRAFT_KEY);
}

export function listAllCases() {
  let cases = readJSON(CASES_KEY, null);
  if (!cases) {
    cases = createSampleCases(Date.now());
    writeJSON(CASES_KEY, cases);
  }
  return evaluateEscalations(cases);
}

function saveAllCases(cases) {
  writeJSON(CASES_KEY, cases);
}

export function resetDemoData() {
  const fresh = createSampleCases(Date.now());
  writeJSON(CASES_KEY, fresh);
  deleteDraft();
  writeJSON(AUDIT_KEY, [
    { id: 'AUD-INIT', at: Date.now(), actor: 'System', action: 'demo_reset', target: 'all', detail: 'Sample cases & capacity restored.' },
  ]);
  return fresh;
}

// Auto-escalate cases that missed target time (Workflow §4)
export function evaluateEscalations(cases, now = Date.now()) {
  const settings = getSettings();
  let changed = false;
  const updated = cases.map((c) => {
    if (c.status === 'Closed' || c.status === 'Resolved') return c;
    const state = clockState(c.createdAt, c.priority, now, settings.targetHours);
    if (state === 'red' && !c.escalated && c.priority !== '1-Critical') {
      changed = true;
      return {
        ...c,
        escalated: true,
        nextStep: 'Escalated to Team Lead: target response time missed',
        history: [
          ...c.history,
          {
            status: 'Escalated',
            by: 'System (Auto-escalation)',
            note: 'Target response time missed; alerted Team Lead.',
            at: now,
          },
        ],
      };
    }
    return c;
  });
  if (changed) saveAllCases(updated);
  return updated;
}

export function findOpenCaseByCategory(studentId, category) {
  const cases = listAllCases();
  return cases.find(
    (c) => c.studentId === studentId && c.status !== 'Closed' && c.primaryCategory === category
  ) || null;
}

export function countStudentCasesToday(studentId, now = Date.now()) {
  const dayAgo = now - 24 * 3600e3;
  return listAllCases().filter((c) => c.studentId === studentId && c.createdAt >= dayAgo).length;
}

// Idempotent case creation (double Approve click produces only 1 case)
export function createApprovedCase({
  studentId,
  studentName,
  answers,
  summaryLines,
  approvedTeams,
  idempotencyKey,
  slotDateText = 'Tomorrow, 10:00',
}) {
  const cases = listAllCases();
  if (idempotencyKey) {
    const existing = cases.find((c) => c.idempotencyKey === idempotencyKey);
    if (existing) return { caseRecord: existing, duplicateIdempotent: true };
  }

  const settings = getSettings();
  const routed = evaluateRules(answers, settings.ruleVersion);
  const teams = approvedTeams && approvedTeams.length > 0 ? approvedTeams : routed.services;
  const now = Date.now();
  const targetHrs = getTargetHours(routed.priority, settings.targetHours);
  const targetAt = now + targetHrs * 3600e3;

  const subTasks = teams.map((teamName) => {
    const dir = SERVICE_DIRECTORY.find((d) => d.name === teamName);
    const owner = dir ? dir.staff[0] : 'Support Adviser';
    return {
      team: teamName,
      owner,
      status: 'Received',
      nextStep: `Initial ${teamName} outreach`,
      targetAt,
    };
  });

  const coordinator = subTasks[0]?.owner || 'Riya Menon';
  const id = generateCaseId(cases.map((c) => c.id));

  const newCase = {
    id,
    idempotencyKey: idempotencyKey || null,
    sample: false,
    studentId,
    studentName,
    needs: answers.needs && answers.needs.length ? answers.needs : ['General'],
    primaryCategory: routed.primaryCategory,
    teams,
    subTasks,
    coordinator,
    assignedTo: coordinator,
    priority: routed.priority,
    ruleId: routed.ruleId,
    ruleVersion: routed.ruleVersion,
    concernLevel: routed.concernLevel, // Staff only; never raw PHQ-4 items
    status: 'Received',
    nextStep: `${coordinator} to reach out via ${answers.contactMethod || 'text'}`,
    nextDateText: slotDateText,
    createdAt: now,
    targetAt,
    escalated: false,
    contactPreference: answers.contactMethod || 'text',
    timingPreference: answers.timing || 'anytime',
    barriers: answers.barriers || [],
    deadline: answers.deadline || 'no',
    leavingFlag: routed.leavingFlag,
    summary: summaryLines,
    approvedServices: teams,
    consentRecord: {
      approvedAt: now,
      approvedTeams: teams,
      retentionDays: settings.retentionDays,
    },
    messages: [],
    history: [
      {
        status: 'Received',
        by: 'Student approved',
        note: `Consent given for: ${teams.join(', ')}. Routed by ${routed.ruleId} (${routed.ruleVersion}).`,
        at: now,
      },
    ],
    day2: { contactAnswered: null, outcomeAnswered: null },
    disposition: null,
  };

  cases.unshift(newCase);
  saveAllCases(cases);
  deleteDraft();
  sendNeutralNotification({ recipientId: studentId, caseId: id });
  appendAudit({ actor: studentId, action: 'case_created', target: id, detail: `Rule ${routed.ruleId}` });
  return { caseRecord: newCase, duplicateIdempotent: false };
}

// Merge duplicate check-in into existing open case (Demo Moment #1)
export function mergeIntoExistingCase(existingCaseId, { summaryLines, extraNotes = '', actor = 'Student' }) {
  const cases = listAllCases();
  const idx = cases.findIndex((c) => c.id === existingCaseId);
  if (idx === -1) return null;
  const target = cases[idx];
  const now = Date.now();
  const mergedLines = [...target.summary];
  if (summaryLines && summaryLines[0] && !mergedLines.includes(summaryLines[0])) {
    mergedLines.push(`Update (${new Date(now).toLocaleDateString()}): ${summaryLines[0]}`);
  }
  const updated = {
    ...target,
    summary: mergedLines,
    history: [
      ...target.history,
      {
        status: target.status,
        by: actor,
        note: extraNotes || 'Duplicate check-in merged into existing open case so student story stays in one place.',
        at: now,
      },
    ],
    messages: [
      ...target.messages,
      {
        id: `m-${now}`,
        from: 'student',
        author: 'Student update',
        text: summaryLines?.[0] || 'Added an update to this open case.',
        at: now,
      },
    ],
  };
  cases[idx] = updated;
  saveAllCases(cases);
  deleteDraft();
  appendAudit({ actor, action: 'duplicate_merged', target: existingCaseId, detail: 'Merged into existing open case' });
  return updated;
}

export function getCaseById(caseId) {
  return listAllCases().find((c) => c.id === caseId) || null;
}

export function getStudentCases(studentId) {
  return listAllCases().filter((c) => c.studentId === studentId);
}

export function updateCaseStatus(caseId, { status, actor, note, disposition = null }) {
  const cases = listAllCases();
  const idx = cases.findIndex((c) => c.id === caseId);
  if (idx === -1) return null;
  const c = cases[idx];
  const now = Date.now();
  const nextStep = status === 'Resolved'
    ? 'Awaiting student confirmation'
    : status === 'Closed'
      ? 'Closed after confirmation'
      : status === 'In touch'
        ? 'Ongoing contact with support person'
        : c.nextStep;
  const updated = {
    ...c,
    status,
    nextStep,
    disposition: disposition ?? c.disposition,
    history: [
      ...c.history,
      { status, by: actor, note: note || `Status changed to ${status}`, at: now },
    ],
  };
  cases[idx] = updated;
  saveAllCases(cases);
  sendNeutralNotification({ recipientId: c.studentId, caseId });
  appendAudit({ actor, action: 'status_update', target: caseId, detail: `${status}${disposition ? ` (${disposition})` : ''}` });
  return updated;
}

export function acceptCase(caseId, staffName) {
  const cases = listAllCases();
  const idx = cases.findIndex((c) => c.id === caseId);
  if (idx === -1) return null;
  const c = cases[idx];
  const now = Date.now();
  const updated = {
    ...c,
    assignedTo: staffName,
    coordinator: c.coordinator || staffName,
    status: c.status === 'Received' ? 'Assigned' : c.status,
    nextStep: `${staffName} accepted case and will make contact`,
    history: [
      ...c.history,
      { status: 'Assigned', by: staffName, note: 'Accepted from team queue.', at: now },
    ],
  };
  cases[idx] = updated;
  saveAllCases(cases);
  sendNeutralNotification({ recipientId: c.studentId, caseId });
  appendAudit({ actor: staffName, action: 'case_accepted', target: caseId });
  return updated;
}

export function reassignCase(caseId, { newOwner, newTeam, handoverNote, actor }) {
  if (!handoverNote || !handoverNote.trim()) {
    throw new Error('Handover note is required when reassigning a case');
  }
  const cases = listAllCases();
  const idx = cases.findIndex((c) => c.id === caseId);
  if (idx === -1) return null;
  const c = cases[idx];
  const now = Date.now();
  const teams = newTeam && !c.teams.includes(newTeam) ? [...c.teams, newTeam] : c.teams;
  const updated = {
    ...c,
    assignedTo: newOwner,
    coordinator: newOwner,
    teams,
    nextStep: `${newOwner} reviewing handover note`,
    history: [
      ...c.history,
      { status: c.status, by: actor, note: `Reassigned to ${newOwner}. Handover: ${handoverNote.trim()}`, at: now },
    ],
  };
  cases[idx] = updated;
  saveAllCases(cases);
  sendNeutralNotification({ recipientId: c.studentId, caseId });
  appendAudit({ actor, action: 'case_reassigned', target: caseId, detail: `To ${newOwner}` });
  return updated;
}

export function addCaseMessage(caseId, { from, author, text }) {
  const cases = listAllCases();
  const idx = cases.findIndex((c) => c.id === caseId);
  if (idx === -1) return null;
  const c = cases[idx];
  const now = Date.now();
  const updated = {
    ...c,
    messages: [...c.messages, { id: `m-${now}`, from, author, text, at: now }],
  };
  cases[idx] = updated;
  saveAllCases(cases);
  if (from === 'staff') {
    sendNeutralNotification({ recipientId: c.studentId, caseId });
  }
  return updated;
}

export function recordDay2Response(caseId, { type, answer, actor = 'Student' }) {
  const cases = listAllCases();
  const idx = cases.findIndex((c) => c.id === caseId);
  if (idx === -1) return null;
  const c = cases[idx];
  const now = Date.now();
  let updated = { ...c, day2: { ...c.day2 } };

  if (type === 'contact') {
    updated.day2.contactAnswered = answer;
    if (answer === 'no') {
      updated.escalated = true;
      updated.nextStep = 'Day-2 check-in: no contact yet — escalated to Team Lead';
      updated.history = [
        ...c.history,
        { status: 'Escalated', by: actor, note: 'Student reported no contact on Day 2. Escalated to Team Lead.', at: now },
      ];
    } else if (answer === 'not-helped') {
      return reopenCase(caseId, 'Student reported "It did not help" on Day-2 check-in.');
    } else {
      updated.history = [
        ...c.history,
        { status: c.status, by: actor, note: 'Day-2 contact check: student confirmed someone reached out.', at: now },
      ];
    }
  } else if (type === 'outcome') {
    updated.day2.outcomeAnswered = answer;
    if (answer === 'no') {
      return reopenCase(caseId, 'Student reported conversation did not resolve their need.');
    }
    updated.history = [
      ...c.history,
      { status: c.status, by: actor, note: 'Outcome check: student confirmed support was helpful.', at: now },
    ];
  }

  cases[idx] = updated;
  saveAllCases(cases);
  return updated;
}

export function reopenCase(caseId, reason = 'Student pressed "This did not help"') {
  const cases = listAllCases();
  const idx = cases.findIndex((c) => c.id === caseId);
  if (idx === -1) return null;
  const c = cases[idx];
  const now = Date.now();
  const updated = {
    ...c,
    status: 'Received',
    escalated: true,
    nextStep: 'Reopened by student — Team Lead reviewing',
    history: [
      ...c.history,
      { status: 'Reopened', by: 'Student', note: reason, at: now },
    ],
  };
  cases[idx] = updated;
  saveAllCases(cases);
  appendAudit({ actor: c.studentId, action: 'case_reopened', target: caseId, detail: reason });
  return updated;
}

export function closeCaseByStudent(caseId) {
  return updateCaseStatus(caseId, {
    status: 'Closed',
    actor: 'Student confirmation',
    note: 'Closed loop: student confirmed help reached them.',
    disposition: 'Resolved',
  });
}

// Break-glass access log (Workflow §3)
export function logBreakGlassAccess(caseId, staffName, reason) {
  appendAudit({
    actor: staffName,
    action: 'break_glass_view',
    target: caseId,
    detail: `Outside-team case viewed. Lead alerted. Reason: ${reason}`,
  });
}
