import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateRules, phqLevel, pickSlotOptions, clockState, buildTemplateSummary, explainMatchReason } from '../src/core/ruleEngine.js';
import { DEFAULT_CAPACITY, addWorkingDays } from '../src/config/rules.config.js';
import { getVisibleSteps, toRuleAnswers } from '../src/core/checkinConfig.js';
import { createApprovedCase, findOpenCaseByCategory, mergeIntoExistingCase, mergeDuplicateCasesByStaff, resetDemoData } from '../src/core/caseService.js';

test('Rule 1: Safety No, Not sure, or skipped/unknown routes to 1-Critical Duty Crisis Team', () => {
  for (const safety of ['No', 'Not sure', 'unknown', undefined]) {
    const out = evaluateRules({ safety, needs: ['Money'] });
    assert.equal(out.priority, '1-Critical');
    assert.equal(out.ruleId, 'R1-SAFETY');
    assert.deepEqual(out.services, ['Duty Crisis Team']);
  }
});

test('Rule 2: No safe place to stay and food tonight fast-routes at 2-High even without clinical distress', () => {
  const out = evaluateRules({
    safety: 'Yes',
    practicalUrgency: 'no',
    needs: ['Money'],
    phq: null,
    impact: 'Not much',
  });
  assert.equal(out.priority, '2-High');
  assert.equal(out.ruleId, 'R2-PRACTICAL-TONIGHT');
  assert.ok(out.services.includes('Housing Office'));
  assert.ok(out.services.includes('Student Finance'));
});

test('PHQ-4 skipped still routes using need, impact, and deadline', () => {
  assert.equal(phqLevel(null), 'skipped');
  const out = evaluateRules({
    safety: 'Yes',
    practicalUrgency: 'yes',
    needs: ['Money'],
    followUps: { Money: { stress: 'Very', leaving: false, missedBill: false } },
    phq: null,
    impact: 'Some days',
    deadline: 'week',
  });
  assert.equal(out.priority, '2-High'); // Moderate + week deadline -> 2-High
  assert.ok(out.services.includes('Student Finance'));
});

test('ServiceNow priority labels only (no Medium)', () => {
  const out = evaluateRules({
    safety: 'Yes',
    quickStart: true,
  });
  assert.equal(out.priority, '3-Moderate');
});

test('Full service returns honest earliest slot plus domain-matched fallback options', () => {
  const opts = pickSlotOptions('Academic Advising', '4-Low', DEFAULT_CAPACITY);
  assert.equal(opts[0].team, 'Academic Advising');
  assert.equal(opts[0].inDays, 8);
  assert.ok(opts.some((o) => o.kind === 'equivalent' && o.team === 'Disability & Access'));
  assert.ok(opts.some((o) => o.kind === 'self-help'));
});

test('Working days skip weekends and Christmas Day (25 Dec)', () => {
  const dec24 = new Date(2026, 11, 24); // Thu 24 Dec 2026
  const next = addWorkingDays(dec24, 1);
  // Fri 25 Dec (holiday), Sat 26, Sun 27 -> Mon 28 Dec 2026
  assert.equal(next.getDate(), 28);
});

test('Summary includes missed bill, stress, feelings check, safety, and custom words', () => {
  const lines = buildTemplateSummary({
    needs: ['Money'],
    followUps: { Money: { stress: 'Very', missedBill: true } },
    leavingCourse: true,
    deadline: 'week',
    phq: [2, 2, 1, 1],
    phqAnsweredCount: 4,
    impact: 'Most days',
    practicalUrgency: 'yes',
    safety: 'Yes',
    contactMethod: 'text',
    timing: 'morning',
    barriers: [],
    extraNote: 'Exams start Monday.',
  });
  const joined = lines.join(' ');
  assert.ok(joined.includes('very stress'));
  assert.ok(joined.includes('missed a rent or bill'));
  assert.ok(joined.includes('leaving my course'));
  assert.ok(joined.includes('feelings check'));
  assert.ok(joined.includes('feel safe right now'));
  assert.ok(joined.includes('Exams start Monday.'));
});

test('Escalation clock turns amber at 75% and red after 100%', () => {
  const now = Date.now();
  assert.equal(clockState(now - 6 * 3600e3, '2-High', now), 'amber'); // 6/8 = 0.75
  assert.equal(clockState(now - 9 * 3600e3, '2-High', now), 'red');   // 9/8 > 1
});

test('Idempotent approve & duplicate category merge', () => {
  resetDemoData();
  const base = {
    studentId: 'stu-test-1',
    studentName: 'Test Student',
    answers: { safety: 'Yes', practicalUrgency: 'yes', needs: ['Money'], followUps: {}, deadline: 'no', phq: null, impact: 'Not much', contactMethod: 'text', barriers: [] },
    summaryLines: ['Need help with money.'],
    approvedTeams: ['Student Finance'],
    idempotencyKey: 'idem-unit-1',
  };
  const first = createApprovedCase(base);
  const second = createApprovedCase(base);
  assert.equal(first.caseRecord.id, second.caseRecord.id);
  assert.equal(second.duplicateIdempotent, true);

  const open = findOpenCaseByCategory('stu-test-1', 'Money');
  assert.ok(open);
  const merged = mergeIntoExistingCase(open.id, { summaryLines: ['Second money update.'] });
  assert.ok(merged.summary.some((l) => l.includes('Second money update.')));

  const secondCase = createApprovedCase({
    ...base,
    idempotencyKey: 'idem-unit-2',
  });
  const closedDup = mergeDuplicateCasesByStaff({
    duplicateCaseId: secondCase.caseRecord.id,
    survivingCaseId: open.id,
    actor: 'Asha Rao',
  });
  assert.equal(closedDup.status, 'Closed');
  assert.equal(closedDup.disposition, 'Duplicate');
  assert.equal(closedDup.mergedInto, open.id);
});

test('Single-screen PHQ-4 step, deadline consequence, and contactDetail normalization', () => {
  const steps = getVisibleSteps({ quickStart: false, needs: ['Studies'], phqSkipped: false });
  assert.ok(steps.some((s) => s.id === 'phq'));
  assert.ok(!steps.some((s) => s.id === 'phq0'));

  const ruleAns = toRuleAnswers({
    needs: ['Studies'],
    'Studies.stress': 'Quite',
    deadline: 'week',
    consequence: 'penalty',
    contactMethod: 'email',
    contactDetail: 'aarav@uni.edu',
    impact: 'Some days',
    practicalUrgency: 'yes',
    safety: 'Yes',
  });
  assert.equal(ruleAns.consequence, 'penalty');
  assert.equal(ruleAns.contactDetail, 'aarav@uni.edu');
  assert.ok(explainMatchReason('Academic Advising', ruleAns).includes('academic penalty'));
  assert.ok(buildTemplateSummary(ruleAns).join(' ').includes('aarav@uni.edu'));

  const housingRisk = evaluateRules({ safety: 'Yes', practicalUrgency: 'yes', needs: ['Housing'], deadline: 'month', consequence: 'housing', phq: null });
  assert.equal(housingRisk.priority, '3-Moderate');
});
