// Pure deterministic rule engine (Zero AI — plain written rules from rules.config.js)
import {
  APP_META,
  PRIORITIES,
  TARGET_HOURS,
  ESCALATION_THRESHOLDS,
  PRACTICAL_TEAM_MAP,
  CORE_TEAMS,
  SERVICE_DIRECTORY,
} from '../config/rules.config.js';

const raisePriority = (current, floor) =>
  PRIORITIES[Math.max(PRIORITIES.indexOf(current), PRIORITIES.indexOf(floor))];

const bumpPriority = (current, maxCap = '2-High') => {
  const nextIdx = Math.min(PRIORITIES.indexOf(current) + 1, PRIORITIES.indexOf(maxCap));
  return PRIORITIES[nextIdx];
};

export function phqLevel(items) {
  if (items == null) return 'skipped';
  if (!Array.isArray(items) || items.length !== 4 || !items.every((n) => Number.isInteger(n) && n >= 0 && n <= 3)) {
    throw new Error('PHQ-4 requires four integer answers between 0 and 3');
  }
  const total = items.reduce((sum, n) => sum + n, 0);
  if (total <= 2) return 'none';
  if (total <= 5) return 'mild';
  if (total <= 8) return 'moderate';
  return 'severe';
}

export function evaluateRules(a, ruleVersion = APP_META.ruleMatrixVersion) {
  const safety = a.safety || 'unknown';

  if (safety !== 'Yes') {
    return {
      ruleId: 'R1-SAFETY',
      ruleVersion,
      services: [CORE_TEAMS.duty],
      priority: '1-Critical',
      concernLevel: 'Safety flag',
      leavingFlag: false,
      primaryCategory: (a.needs && a.needs[0]) || 'Health',
    };
  }

  if (a.practicalUrgency === 'no') {
    const pickedPractical = (a.needs || [])
      .filter((n) => n !== 'Not sure')
      .map((n) => PRACTICAL_TEAM_MAP[n])
      .filter(Boolean);
    const services = [...new Set(['Housing Office', 'Student Finance', ...pickedPractical])];
    const leavingFlag = Boolean(a.leavingCourse) || Object.values(a.followUps || {}).some((f) => f.leaving === true);
    return {
      ruleId: 'R2-PRACTICAL-TONIGHT',
      ruleVersion,
      services,
      priority: '2-High',
      concernLevel: 'Practical urgency',
      leavingFlag,
      primaryCategory: (a.needs && a.needs[0]) || 'Housing',
    };
  }

  if (a.quickStart) {
    return {
      ruleId: 'R3-QUICK-TALK',
      ruleVersion,
      services: [CORE_TEAMS.adviser],
      priority: '3-Moderate',
      concernLevel: 'Moderate concern',
      leavingFlag: false,
      primaryCategory: 'Wellbeing',
    };
  }

  const needs = (a.needs || []).filter((n) => n !== 'Not sure');
  const practical = needs.map((n) => PRACTICAL_TEAM_MAP[n]).filter(Boolean);
  const followUps = Object.values(a.followUps || {});
  const level = phqLevel(a.phq);
  const heavyImpact = a.impact === 'Most days' || a.impact === 'Every day';
  const veryStressed = followUps.some((f) => f.stress === 'Very');
  const missedBill = followUps.some((f) => f.missedBill === true);

  let ruleId;
  let services;
  let priority;
  let concernLevel;

  if (level === 'severe') {
    ruleId = 'R4-HIGH-DISTRESS';
    services = [CORE_TEAMS.counselling, ...practical];
    priority = '2-High';
    concernLevel = 'High concern';
  } else if (level === 'moderate' || heavyImpact || (level === 'skipped' && veryStressed) || missedBill) {
    ruleId = 'R5-MODERATE';
    services = [CORE_TEAMS.adviser, ...practical];
    priority = '3-Moderate';
    concernLevel = level === 'moderate' ? 'Moderate concern' : 'Elevated practical/impact';
  } else if (practical.length > 0) {
    ruleId = 'R6-PRACTICAL';
    services = [...practical];
    priority = '4-Low';
    concernLevel = 'Low concern';
  } else {
    ruleId = 'R7-DEFAULT';
    services = [CORE_TEAMS.adviser];
    priority = '4-Low';
    concernLevel = 'Low concern';
  }

  if (needs.includes('Loneliness')) {
    services.push(CORE_TEAMS.adviser);
  }

  const leavingFlag = Boolean(a.leavingCourse) || followUps.some((f) => f.leaving === true);
  if (leavingFlag) {
    services.push(CORE_TEAMS.adviser);
    priority = raisePriority(priority, '3-Moderate');
  }

  if (a.deadline === 'week' || a.consequence === 'housing') {
    priority = bumpPriority(priority, '2-High');
  }

  const primaryCategory = needs[0] || (a.needs && a.needs[0]) || 'General';

  return {
    ruleId,
    ruleVersion,
    services: [...new Set(services)],
    priority,
    concernLevel,
    leavingFlag,
    primaryCategory,
  };
}

export function getTargetHours(priority, customTargets = TARGET_HOURS) {
  return customTargets[priority] ?? 48;
}

export function clockState(createdAt, priority, now = Date.now(), customTargets = TARGET_HOURS) {
  if (priority === '1-Critical') return 'red';
  const hrs = getTargetHours(priority, customTargets);
  const usedRatio = (now - createdAt) / (hrs * 3600e3);
  if (usedRatio > ESCALATION_THRESHOLDS.breachRatio) return 'red';
  if (usedRatio >= ESCALATION_THRESHOLDS.amberRatio) return 'amber';
  return 'ok';
}

export function timeRemainingText(targetAt, now = Date.now()) {
  const diffMs = targetAt - now;
  const absHrs = Math.abs(diffMs) / 3600e3;
  if (diffMs < 0) {
    return absHrs < 1 ? `Missed ${Math.round(absHrs * 60)}m ago` : `Missed ${absHrs.toFixed(1)}h ago`;
  }
  if (absHrs < 1) return `${Math.max(1, Math.round(absHrs * 60))}m left`;
  return `${absHrs.toFixed(1)}h left`;
}

export function pickSlotOptions(serviceName, priority, capacityMap) {
  const cap = capacityMap[serviceName];
  if (!cap) {
    return [{ kind: 'slot', team: serviceName, inDays: 2, time: '10:00', interimAction: '' }];
  }
  if (cap.state !== 'Full') {
    return [{ kind: 'slot', team: serviceName, inDays: cap.nextSlotInDays, time: cap.time, interimAction: cap.interimAction || '' }];
  }
  if (priority === '2-High' && cap.heldForHigh > 0) {
    return [{ kind: 'slot', team: serviceName, inDays: cap.heldSlotInDays ?? 0, time: cap.time, heldSlot: true, interimAction: cap.interimAction || '' }];
  }

  const options = [{ kind: 'slot', team: serviceName, inDays: cap.nextSlotInDays, time: cap.time, interimAction: cap.interimAction || '' }];
  if (cap.equivalent && capacityMap[cap.equivalent] && capacityMap[cap.equivalent].state !== 'Full') {
    const eq = capacityMap[cap.equivalent];
    options.push({ kind: 'equivalent', team: cap.equivalent, inDays: eq.nextSlotInDays, time: eq.time });
  }
  options.push({ kind: 'self-help', team: 'Guided self-help or drop-in' });
  options.push({ kind: 'helpline', team: 'Tele-support helpline' });
  return options;
}

// Plain-language reasons for WHY each team was matched (array of crisp items for tick bullets)
export function explainMatchReason(serviceName, a) {
  const needs = a.needs || [];
  const f = a.followUps || {};
  if (serviceName === 'Duty Crisis Team') {
    return 'Matched immediately because you indicated you may not feel safe right now.';
  }
  if (serviceName === 'Student Finance') {
    const parts = [];
    if (needs.includes('Money')) parts.push(`money stress (${(f.Money?.stress || 'reported').toLowerCase()})`);
    if (f.Money?.missedBill) parts.push('a missed rent or bill');
    if (a.practicalUrgency === 'no') parts.push('urgent food or shelter tonight');
    if (a.deadline === 'week') parts.push('a deadline within a week');
    if (a.consequence === 'penalty') parts.push('risk of late fee or academic penalty');
    return parts.length
      ? `Because you told us about ${parts.join(', ')}.`
      : 'Matched for financial support and fee or bill options.';
  }
  if (serviceName === 'Housing Office') {
    if (a.practicalUrgency === 'no') return 'Because you need a safe place to stay and food tonight.';
    if (a.consequence === 'housing') return 'Because missing your upcoming deadline risks losing housing or utilities.';
    return 'Because you selected housing support.';
  }
  if (serviceName === 'Academic Advising') {
    if (a.deadline === 'week' && a.consequence === 'penalty') {
      return 'Because you have a studies deadline within a week with risk of academic penalty or missed exam.';
    }
    return a.deadline === 'week'
      ? 'Because you asked about studies and have a deadline within a week.'
      : 'Because you asked for support with your studies.';
  }
  if (serviceName === 'Campus Health Centre') {
    return 'Because you asked for support with your physical health.';
  }
  if (serviceName === 'Counselling') {
    return 'Because your feelings check showed high distress over the past two weeks.';
  }
  if (serviceName === 'Wellbeing Advisers') {
    if (a.quickStart) return 'Because you asked to talk to someone directly.';
    const reasons = [];
    if (needs.includes('Loneliness')) reasons.push('feeling lonely');
    if (a.leavingCourse) reasons.push('thinking about leaving your course');
    if (a.impact === 'Most days' || a.impact === 'Every day') reasons.push('how much this affects your days');
    if (f.Money?.missedBill || Object.values(f).some((x) => x.stress === 'Very')) reasons.push('high day-to-day stress');
    return reasons.length
      ? `Because you shared ${reasons.join(' and ')}.`
      : 'Matched for supportive one-to-one guidance and coordination.';
  }
  return 'Matched based on your check-in answers.';
}

export function buildProvisionalPlan(answers, capacityMap, excludedTeams = []) {
  const routed = evaluateRules(answers);
  const activeServices = routed.services.filter((s) => !excludedTeams.includes(s));
  const cards = activeServices.map((service) => {
    const dir = SERVICE_DIRECTORY.find((d) => d.name === service);
    const options = pickSlotOptions(service, routed.priority, capacityMap).map((opt) => {
      const optDir = SERVICE_DIRECTORY.find((d) => d.name === opt.team);
      return {
        ...opt,
        person: optDir ? optDir.staff[0] : 'Duty Adviser',
      };
    });
    return {
      service,
      lead: dir ? dir.lead : 'Student Services Lead',
      person: dir ? dir.staff[0] : 'Support Adviser',
      reason: explainMatchReason(service, answers),
      full: options.length > 1,
      options,
    };
  });
  return {
    ...routed,
    cards,
    coordinator: cards[0]?.person || 'Riya Menon',
    coordinatorTeam: cards[0]?.service || 'Wellbeing Advisers',
  };
}

const NEED_PHRASE = {
  Money: 'money',
  Housing: 'housing',
  Studies: 'my studies',
  Health: 'my health',
  Loneliness: 'feeling lonely',
};
const IMPACT_PHRASE = {
  'Not much': 'It does not get in the way of my day much.',
  'Some days': 'It gets in the way of my day on some days.',
  'Most days': 'It gets in the way of my day most days.',
  'Every day': 'It gets in the way of my day every day.',
};
const BARRIER_PHRASE = {
  'who-sees': 'I am worried about who will see this.',
  understand: 'I worry that no one will understand.',
  text: 'I would rather text than talk.',
  control: 'Please ask me before taking any step.',
};
const CONSEQUENCE_PHRASE = {
  penalty: 'If this date passes, I face a late fee, academic penalty, or missed exam.',
  housing: 'If this date passes, I risk losing housing or essential utilities.',
  unsure: 'I am not sure yet what happens if the deadline passes.',
};

// Reflects ALL important facts the student gave
export function buildTemplateSummary(a) {
  const needs = (a.needs || []).filter((n) => NEED_PHRASE[n]).map((n) => NEED_PHRASE[n]);
  const followUps = a.followUps || {};
  const stressDetails = Object.entries(followUps)
    .map(([k, v]) => (v.stress ? `${NEED_PHRASE[k] || k}: ${v.stress.toLowerCase()} stress` : null))
    .filter(Boolean);

  let line1 = a.quickStart
    ? 'I asked to talk directly with someone.'
    : needs.length > 0
      ? `I would like help with ${needs.length === 1 ? needs[0] : `${needs.slice(0, -1).join(', ')} and ${needs[needs.length - 1]}`}.`
      : 'I am not sure what I need yet.';

  if (stressDetails.length > 0) line1 += ` (${stressDetails.join('; ')}).`;
  if (followUps.Money?.missedBill) line1 += ' I recently missed a rent or bill payment.';
  if (a.deadline === 'week') line1 += ' I have a deadline within a week.';
  else if (a.deadline === 'month') line1 += ' I have a deadline within a month.';
  if (CONSEQUENCE_PHRASE[a.consequence]) line1 += ` ${CONSEQUENCE_PHRASE[a.consequence]}`;
  if (a.leavingCourse) line1 += ' I have seriously thought about leaving my course.';

  const phqText = a.phq != null
    ? 'I completed the 2-week feelings check (staff see concern level only, never raw item answers).'
    : a.phqAnsweredCount > 0
      ? 'I answered part of the feelings check and skipped the rest.'
      : 'I skipped the feelings check.';
  const tonightText = a.practicalUrgency === 'no'
    ? 'I do not have a safe place to stay and food tonight.'
    : 'I confirmed I have a safe place to stay and food tonight.';
  const safetyText = a.safety === 'Yes'
    ? 'I confirmed I feel safe right now.'
    : `Safety check response: ${a.safety || 'unknown'}.`;

  const line2 = `${a.quickStart ? '' : `${IMPACT_PHRASE[a.impact] || ''} `}${tonightText} ${safetyText} ${a.quickStart ? '' : phqText}`.trim();

  const barriersStr = (a.barriers || []).map((b) => BARRIER_PHRASE[b]).filter(Boolean).join(' ');
  const contactStr = a.contactMethod
    ? `Preferred contact: ${a.contactMethod}${a.contactDetail ? ` (${a.contactDetail})` : ''}${a.timing ? ` · ${a.timing}` : ''}.`
    : (a.contactDetail ? `Contact detail shared: ${a.contactDetail}.` : 'No specific contact method selected.');
  const extraStr = a.extraNote ? `In my words: "${a.extraNote}"` : '';
  const line3 = [barriersStr, contactStr, extraStr].filter(Boolean).join(' ');

  return [line1, line2, line3];
}
