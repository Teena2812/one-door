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

// PHQ-4 total (0-12). null = skipped. Staff see only concernLevel, never raw items.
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

// Evaluate plain routing rules.
// Input shape from toRuleAnswers().
// Returns { ruleId, ruleVersion, services[], priority, concernLevel, leavingFlag, primaryCategory }
export function evaluateRules(a, ruleVersion = APP_META.ruleMatrixVersion) {
  const safety = a.safety || 'unknown';

  // Rule 1: Safety "No", "Not sure", or skipped ("unknown") -> never assumed safe -> 1-Critical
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

  // Rule 2: Practical urgency tonight ("Do you have a safe place to stay and food tonight?" = No)
  if (a.practicalUrgency === 'no') {
    const pickedPractical = (a.needs || [])
      .filter((n) => n !== 'Not sure')
      .map((n) => PRACTICAL_TEAM_MAP[n])
      .filter(Boolean);
    const services = [...new Set(['Housing Office', 'Student Finance', ...pickedPractical])];
    return {
      ruleId: 'R2-PRACTICAL-TONIGHT',
      ruleVersion,
      services,
      priority: '2-High',
      concernLevel: 'Practical urgency',
      leavingFlag: Object.values(a.followUps || {}).some((f) => f.leaving === true),
      primaryCategory: (a.needs && a.needs[0]) || 'Housing',
    };
  }

  // Rule 3: Quick start ("I just need to talk to someone")
  if (a.quickStart) {
    return {
      ruleId: 'R3-QUICK-TALK',
      ruleVersion,
      services: [CORE_TEAMS.adviser],
      priority: '3-Moderate',
      concernLevel: 'Moderate concern',
      leavingFlag: false,
      primaryCategory: 'Loneliness',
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

  const leavingFlag = followUps.some((f) => f.leaving === true);
  if (leavingFlag) {
    services.push(CORE_TEAMS.adviser);
    priority = raisePriority(priority, '3-Moderate');
  }

  if (a.deadline === 'week') {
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

// Returns 'ok', 'amber' (at >=75% of target), or 'red' (target missed)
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

// Capacity & fallback ladder (Workflow §4 & Blueprint §4.2)
export function pickSlotOptions(serviceName, priority, capacityMap) {
  const cap = capacityMap[serviceName];
  if (!cap) {
    return [{ kind: 'slot', team: serviceName, inDays: 2, time: '10:00' }];
  }
  if (cap.state !== 'Full') {
    return [{ kind: 'slot', team: serviceName, inDays: cap.nextSlotInDays, time: cap.time }];
  }
  if (priority === '2-High' && cap.heldForHigh > 0) {
    return [{ kind: 'slot', team: serviceName, inDays: cap.heldSlotInDays ?? 0, time: cap.time, heldSlot: true }];
  }

  // Service is Full -> honest earliest date + real fallbacks (never fake "same day")
  const options = [{ kind: 'slot', team: serviceName, inDays: cap.nextSlotInDays, time: cap.time }];
  if (cap.equivalent && capacityMap[cap.equivalent] && capacityMap[cap.equivalent].state !== 'Full') {
    const eq = capacityMap[cap.equivalent];
    options.push({ kind: 'equivalent', team: cap.equivalent, inDays: eq.nextSlotInDays, time: eq.time });
  }
  options.push({ kind: 'self-help', team: 'Guided self-help or drop-in' });
  options.push({ kind: 'helpline', team: 'Tele-support helpline' });
  return options;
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
      full: options.length > 1,
      options,
    };
  });
  return {
    ...routed,
    cards,
    coordinator: cards[0]?.person || 'Riya Menon',
  };
}

// 3 plain summary lines generated strictly from written templates (zero AI)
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

export function buildTemplateSummary(a) {
  const needs = (a.needs || []).filter((n) => NEED_PHRASE[n]).map((n) => NEED_PHRASE[n]);
  const leaving = Object.values(a.followUps || {}).some((f) => f.leaving === true);
  let line1 = a.quickStart
    ? 'I would like to talk to someone.'
    : needs.length > 0
      ? `I would like help with ${needs.length === 1 ? needs[0] : `${needs.slice(0, -1).join(', ')} and ${needs[needs.length - 1]}`}.`
      : 'I am not sure what I need yet.';
  if (a.practicalUrgency === 'no') {
    line1 += ' I do not have a safe place to stay and food tonight.';
  }
  if (a.deadline === 'week') line1 += ' I have a deadline within a week.';
  else if (a.deadline === 'month') line1 += ' I have a deadline within a month.';
  if (leaving) line1 += ' I have seriously thought about leaving my course.';

  const line2 = a.quickStart ? 'I asked for a quick connection to a person.' : (IMPACT_PHRASE[a.impact] || '');
  const line3 = (a.barriers || []).map((b) => BARRIER_PHRASE[b]).filter(Boolean).join(' ')
    || `Preferred contact: ${a.contactMethod || 'text'}.`;
  return [line1, line2, line3];
}
