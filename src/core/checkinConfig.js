// Check-in step configuration & answer normalizer
// Leaving question is asked ONCE on its own general step (never repeated per need).
// Contact preference and timing are NEVER preselected.

export const NEED_KEYS = ['Money', 'Housing', 'Studies', 'Health', 'Loneliness', 'Not sure'];
export const FOLLOW_UP_NEEDS = ['Money', 'Housing', 'Studies', 'Loneliness'];

// PHQ-4 validated English items (Kroenke et al. 2009) — kept in exact English per workflow rule
export const PHQ4_ITEMS = [
  'Feeling nervous, anxious or on edge',
  'Not being able to stop or control worrying',
  'Little interest or pleasure in doing things',
  'Feeling down, depressed or hopeless',
];

export const BARRIER_KEYS = ['who-sees', 'understand', 'text', 'control'];
export const CONTACT_METHODS = ['text', 'call', 'in-person', 'email'];
export const TIMING_PREFS = ['morning', 'afternoon', 'anytime'];

export const STEPS = [
  { id: 'needs', show: (a) => !a.quickStart },
  { id: 'money', need: 'Money', show: (a) => !a.quickStart && (a.needs || []).includes('Money') },
  { id: 'housing', need: 'Housing', show: (a) => !a.quickStart && (a.needs || []).includes('Housing') },
  { id: 'studies', need: 'Studies', show: (a) => !a.quickStart && (a.needs || []).includes('Studies') },
  { id: 'loneliness', need: 'Loneliness', show: (a) => !a.quickStart && (a.needs || []).includes('Loneliness') },
  { id: 'courseDeadline', skippable: true, show: (a) => !a.quickStart },
  { id: 'phq0', phqIndex: 0, skippable: true, show: (a) => !a.quickStart && !a.phqSkipped },
  { id: 'phq1', phqIndex: 1, skippable: true, show: (a) => !a.quickStart && !a.phqSkipped },
  { id: 'phq2', phqIndex: 2, skippable: true, show: (a) => !a.quickStart && !a.phqSkipped },
  { id: 'phq3', phqIndex: 3, skippable: true, show: (a) => !a.quickStart && !a.phqSkipped },
  { id: 'impactSafety', show: () => true },
  { id: 'reachingOut', optional: true, show: () => true },
];

export function getVisibleSteps(a) {
  return STEPS.filter((s) => s.show(a));
}

export function isStepComplete(step, a) {
  if (step.optional || step.skippable) return true;
  if (step.id === 'needs') return Array.isArray(a.needs) && a.needs.length > 0;
  if (step.id === 'money') {
    return a['Money.stress'] != null && a['Money.missedBill'] != null;
  }
  if (step.need) {
    return a[`${step.need}.stress`] != null;
  }
  if (step.id === 'impactSafety') {
    if (a.quickStart) return a.safety != null;
    return a.impact != null && a.practicalUrgency != null && a.safety != null;
  }
  return true;
}

export function toRuleAnswers(a) {
  const needs = a.needs || [];
  const followUps = {};
  for (const n of FOLLOW_UP_NEEDS.filter((k) => needs.includes(k))) {
    followUps[n] = {
      stress: a[`${n}.stress`],
      ...(n === 'Money' && { missedBill: a['Money.missedBill'] === 'yes' }),
    };
  }
  const phqComplete = !a.quickStart && !a.phqSkipped && [0, 1, 2, 3].every((i) => a[`phq${i}`] != null);
  const barriers = a.barriers || [];
  return {
    quickStart: !!a.quickStart,
    needs,
    followUps,
    leavingCourse: a.leavingCourse === 'yes',
    deadline: a.deadline || 'no',
    phq: phqComplete ? [0, 1, 2, 3].map((i) => Number(a[`phq${i}`])) : null,
    phqAnsweredCount: a.phqSkipped ? 0 : [0, 1, 2, 3].filter((i) => a[`phq${i}`] != null).length,
    impact: a.impact || 'Not much',
    practicalUrgency: a.practicalUrgency || 'yes',
    safety: a.safety || 'unknown',
    contactMethod: a.contactMethod || null,
    timing: a.timing || null,
    barriers,
    extraNote: (a.extraNote || '').trim(),
  };
}
