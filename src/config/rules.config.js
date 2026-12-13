// One Door — Configuration (Rules, Priorities, Targets, Limits, 12-Department Directory)
// Rules, thresholds, target times, departments, and languages belong in config, not hard-coded logic.

export const APP_META = {
  version: 'v1.3-demo',
  ruleMatrixVersion: 'RM-2026.12-draft',
  clinicianSignOff: 'Pending clinician review (prototype defaults)',
  retentionDays: 90,
  academicRecordConfirmed: false,
  crisisLineSample: '1800-599-0019',
  crisisSmsSample: '99990-00112',
  emergencyNumber: '112',
};

export const PRIORITIES = ['4-Low', '3-Moderate', '2-High', '1-Critical'];

export const TARGET_HOURS = {
  '1-Critical': 1,
  '2-High': 8,
  '3-Moderate': 48,
  '4-Low': 120,
};

export const ESCALATION_THRESHOLDS = {
  amberRatio: 0.75,
  breachRatio: 1.0,
};

export const MISUSE_LIMITS = {
  maxOpenPerCategory: 1,
  dailyCaseCap: 3,
};

export const SURGE_CONFIG = {
  activeQueueThreshold: 10,
};

export const PRACTICAL_TEAM_MAP = {
  Money: 'Student Finance',
  Housing: 'Housing Office',
  Studies: 'Academic Advising',
  Health: 'Campus Health Centre',
};

export const CORE_TEAMS = {
  adviser: 'Wellbeing Advisers',
  counselling: 'Counselling',
  duty: 'Duty Crisis Team',
};

// University holidays (MM-DD) skipped when proposing realistic working-day slots
export const HOLIDAYS_MMDD = new Set(['01-01', '01-26', '08-15', '10-02', '12-25', '12-26']);

// Compute a realistic working date (Mon-Fri, skipping holidays) N working days ahead
export function addWorkingDays(startDate, workingDaysToAdd) {
  const d = new Date(startDate.getTime());
  const isNonWorking = (dt) => {
    const day = dt.getDay();
    if (day === 0 || day === 6) return true;
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return HOLIDAYS_MMDD.has(`${mm}-${dd}`);
  };
  if (workingDaysToAdd <= 0) {
    while (isNonWorking(d)) d.setDate(d.getDate() + 1);
    return d;
  }
  let remaining = workingDaysToAdd;
  while (remaining > 0) {
    d.setDate(d.getDate() + 1);
    if (!isNonWorking(d)) remaining -= 1;
  }
  return d;
}

export const RULE_MATRIX = [
  {
    id: 'R1-SAFETY',
    condition: 'Safety = "No", "Not sure", or skipped ("unknown")',
    route: 'Duty Crisis Team (Urgent path)',
    priority: '1-Critical',
    targetHours: 1,
    fallback: 'Direct 24/7 crisis call / text / emergency 112 (never blocked)',
    clinicianReview: 'Required before pilot',
  },
  {
    id: 'R2-PRACTICAL-TONIGHT',
    condition: 'Safe place to stay & food tonight = "No" (even if non-clinical)',
    route: 'Housing Office + Student Finance (same-day fast route)',
    priority: '2-High',
    targetHours: 8,
    fallback: 'Duty emergency accommodation & meal voucher desk',
    clinicianReview: 'Required before pilot',
  },
  {
    id: 'R3-QUICK-TALK',
    condition: 'Quick start: "I just need to talk to someone" (and safe = Yes)',
    route: 'Wellbeing Advisers',
    priority: '3-Moderate',
    targetHours: 48,
    fallback: 'Peer Support / Guided drop-in',
    clinicianReview: 'Required before pilot',
  },
  {
    id: 'R4-HIGH-DISTRESS',
    condition: 'PHQ-4 level >= 9 (or severe distress indicator)',
    route: 'Counselling + any picked practical teams',
    priority: '2-High',
    targetHours: 8,
    fallback: 'Held High-priority slot -> Wellbeing Advisers -> Tele-support',
    clinicianReview: 'Required before pilot',
  },
  {
    id: 'R5-MODERATE',
    condition: 'PHQ-4 6–8, or daily impact Most/Every day, or PHQ skipped + Very stressed',
    route: 'Wellbeing Advisers + any picked practical teams',
    priority: '3-Moderate',
    targetHours: 48,
    fallback: 'Peer Support -> Guided self-help -> Tele-support',
    clinicianReview: 'Required before pilot',
  },
  {
    id: 'R6-PRACTICAL',
    condition: 'Practical need (Money / Housing / Studies / Health) without high distress',
    route: 'Matching practical team(s)',
    priority: '4-Low',
    targetHours: 120,
    fallback: 'Domain-matched alternate office + concrete interim checklist',
    clinicianReview: 'Operational rule',
  },
  {
    id: 'R7-DEFAULT',
    condition: 'Loneliness or "Not sure" alone',
    route: 'Wellbeing Advisers',
    priority: '4-Low',
    targetHours: 120,
    fallback: 'Peer Support / Student society check-in',
    clinicianReview: 'Operational rule',
  },
  {
    id: 'MOD-LEAVING-DEADLINE',
    condition: 'Modifiers: Leaving course = Yes -> floor 3-Moderate + Wellbeing Advisers; Deadline within 1 week -> +1 priority level (max 2-High)',
    route: 'Adds Wellbeing Advisers sub-task if leaving flag set',
    priority: 'Bumps up to 2-High max',
    targetHours: 8,
    fallback: 'Same team fallback ladder',
    clinicianReview: 'Required before pilot',
  },
];

export const SERVICE_DIRECTORY_OWNER = 'Kavita Nair (Student Services Lead — Sample)';

// Each of the 12 teams carries one muted colour + one line icon reused everywhere
export const SERVICE_DIRECTORY = [
  { id: 'finance',       name: 'Student Finance',            lead: 'Asha Rao',           staff: ['Asha Rao', 'Tom Price'],             hours: 'Mon–Fri, 09:00–17:00', location: 'Student Hub, Ground Floor (Room G-12)', contact: 'finance-support@uni.example · Ext 4102', handles: 'Fee extensions, hardship funds, rent arrears', color: '#0E5A58', bg: '#E3F0EE', icon: 'wallet' },
  { id: 'housing',       name: 'Housing Office',             lead: 'Neha Kapoor',        staff: ['Neha Kapoor', 'Sam Okafor'],         hours: 'Mon–Fri, 09:00–18:00', location: 'Residential Life Wing, Block B',        contact: 'housing-desk@uni.example · Ext 4108',    handles: 'Hostel issues, urgent overnight stay, off-campus disputes', color: '#8C5828', bg: '#F7EDE1', icon: 'home' },
  { id: 'advising',      name: 'Academic Advising',          lead: 'Dr Meera Iyer',      staff: ['Dr Meera Iyer', 'Dr Ben Hart'],      hours: 'Mon–Fri, 09:30–16:30', location: 'Registry & Academic Block, Room 204',   contact: 'advising@uni.example · Ext 4115',        handles: 'Deadlines, course load, mitigating circumstances', color: '#2F5548', bg: '#E5EFEA', icon: 'book' },
  { id: 'health',        name: 'Campus Health Centre',       lead: 'Nurse Priya Shah',   staff: ['Nurse Priya Shah', 'Dr Kabir Sen'],  hours: 'Mon–Sat, 08:30–18:00', location: 'Medical Annex, East Gate',              contact: 'health-clinic@uni.example · Ext 4120',   handles: 'Physical health, medical notes, referrals', color: '#2A6354', bg: '#E4F1EC', icon: 'heart' },
  { id: 'wellbeing',     name: 'Wellbeing Advisers',         lead: 'Riya Menon',         staff: ['Riya Menon', 'Jordan Lee', 'Kabir Singh'], hours: 'Mon–Fri, 09:00–18:00', location: 'Student Support Mezzanine, M-03',  contact: 'wellbeing@uni.example · Ext 4130',       handles: 'First-line support, stress, loneliness, unsure where to start', color: '#1F5E46', bg: '#E3F0EA', icon: 'compass' },
  { id: 'counselling',   name: 'Counselling',                lead: 'Dr Anita Desai',     staff: ['Dr Anita Desai', 'Mark Ellis'],      hours: 'Mon–Fri, 09:00–17:30', location: 'Quiet Courtyard Suite, West Wing',      contact: 'counselling@uni.example · Ext 4140',     handles: 'Clinical counselling & ongoing mental health support', color: '#4E5D52', bg: '#E9EFEA', icon: 'shield' },
  { id: 'duty',          name: 'Duty Crisis Team',           lead: 'Vikram Rao (On-Duty)', staff: ['Vikram Rao (On-Duty)', 'Dr Anita Desai'], hours: '24/7 Duty Roster', location: '24/7 Campus Duty & Tele-Response', contact: 'duty-alert@uni.example · Ext 4911',    handles: 'Immediate safety concerns & after-hours escalation', color: '#7D3B2E', bg: '#F6E8E5', icon: 'phone' },
  { id: 'peer',          name: 'Peer Support',               lead: 'Ananya Bose',        staff: ['Ananya Bose (Peer Lead)', 'Rohan Das (Peer)'], hours: 'Mon–Sat, 11:00–19:00', location: 'Student Commons Lounge, Room 108', contact: 'peer-support@uni.example · Ext 4155', handles: 'Trained student peers, settling in, loneliness', color: '#5A6648', bg: '#ECEFE6', icon: 'users' },
  { id: 'disability',    name: 'Disability & Access',        lead: 'Sonal Kulkarni',     staff: ['Sonal Kulkarni'],                    hours: 'Mon–Fri, 09:30–17:00', location: 'Library Learning Commons, Room L-14',   contact: 'access-office@uni.example · Ext 4162',   handles: 'Exam adjustments, accessibility support', color: '#395A5E', bg: '#E6EFF0', icon: 'key' },
  { id: 'international', name: 'International Student Desk', lead: 'Farah Siddiqui',     staff: ['Farah Siddiqui'],                    hours: 'Mon–Fri, 09:30–17:00', location: 'Global Engagement Office, Room 112',    contact: 'intl-desk@uni.example · Ext 4170',       handles: 'Visas, arrival, cultural transition', color: '#5B5942', bg: '#EFEFE6', icon: 'globe' },
  { id: 'careers',       name: 'Careers & Internships',      lead: 'Arjun Mehta',        staff: ['Arjun Mehta'],                       hours: 'Mon–Fri, 10:00–17:00', location: 'Placement Cell, Block C-102',           contact: 'careers@uni.example · Ext 4180',         handles: 'Part-time work, placement stress', color: '#6E5A38', bg: '#F3EEE4', icon: 'briefcase' },
  { id: 'scholarship',   name: 'Scholarships & Aid',         lead: 'Deepak Verma',       staff: ['Deepak Verma'],                      hours: 'Mon–Fri, 09:30–16:30', location: 'Student Hub, Counter 4',                contact: 'scholarships@uni.example · Ext 4190',    handles: 'Merit/need aid queries, stipend delays', color: '#4B5A55', bg: '#EAECEB', icon: 'award' },
];

// Capacity for ALL 12 teams with domain-specific fallback ladders (never routing everyone to Wellbeing)
export const DEFAULT_CAPACITY = {
  'Student Finance': {
    state: 'Open',
    openSlots: 6,
    nextSlotInDays: 1,
    time: '10:00',
    heldForHigh: 1,
    heldSlotInDays: 0,
    equivalent: 'Scholarships & Aid',
    interimAction: 'List your due bills and fee deadlines on one sheet so Student Finance can review extensions on the first call.',
    lastUpdated: new Date(Date.now() - 25 * 60e3).toISOString(),
  },
  'Housing Office': {
    state: 'Limited',
    openSlots: 2,
    nextSlotInDays: 3,
    time: '14:00',
    heldForHigh: 1,
    heldSlotInDays: 0,
    equivalent: 'Student Finance',
    interimAction: 'Keep hostel notices or landlord messages in one folder and request a temporary deposit/rent note if due soon.',
    lastUpdated: new Date(Date.now() - 40 * 60e3).toISOString(),
  },
  'Academic Advising': {
    state: 'Full', // Full so Demo Moment #2 shows honest working-day date + domain fallback + check-back date
    openSlots: 0,
    nextSlotInDays: 8, // 8 working days ahead
    time: '11:00',
    heldForHigh: 0,
    heldSlotInDays: 8,
    equivalent: 'Disability & Access',
    interimAction: 'Submit the 1-page mitigating-circumstances deadline list today so your faculty tutor can pause late penalties while you wait.',
    lastUpdated: new Date(Date.now() - 15 * 60e3).toISOString(),
  },
  'Campus Health Centre': {
    state: 'Limited',
    openSlots: 3,
    nextSlotInDays: 3,
    time: '09:30',
    heldForHigh: 1,
    heldSlotInDays: 0,
    equivalent: 'Disability & Access',
    interimAction: 'Note when symptoms started and bring any recent prescriptions; use campus nurse triage walk-in (09:00–11:00) if urgent.',
    lastUpdated: new Date(Date.now() - 60 * 60e3).toISOString(),
  },
  'Wellbeing Advisers': {
    state: 'Open',
    openSlots: 7,
    nextSlotInDays: 1,
    time: '15:30',
    heldForHigh: 2,
    heldSlotInDays: 0,
    equivalent: 'Peer Support',
    interimAction: 'Write two points you want covered first so the conversation moves at your pace.',
    lastUpdated: new Date(Date.now() - 10 * 60e3).toISOString(),
  },
  'Counselling': {
    state: 'Full',
    openSlots: 0,
    nextSlotInDays: 10,
    time: '13:00',
    heldForHigh: 2,
    heldSlotInDays: 1,
    equivalent: 'Wellbeing Advisers',
    interimAction: 'Book an interim Wellbeing Adviser check-in within 1 working day and use the campus tele-support line if distress spikes.',
    lastUpdated: new Date(Date.now() - 35 * 60e3).toISOString(),
  },
  'Duty Crisis Team': {
    state: 'Open',
    openSlots: 4,
    nextSlotInDays: 0,
    time: 'Immediate',
    heldForHigh: 4,
    heldSlotInDays: 0,
    equivalent: null,
    interimAction: 'Direct 24/7 crisis line and text duty desk are open immediately.',
    lastUpdated: new Date(Date.now() - 5 * 60e3).toISOString(),
  },
  'Peer Support': {
    state: 'Open',
    openSlots: 9,
    nextSlotInDays: 1,
    time: '17:00',
    heldForHigh: 0,
    heldSlotInDays: 1,
    equivalent: 'Wellbeing Advisers',
    interimAction: 'Choose whether you prefer a 1-to-1 chat or a quiet campus tea drop-in.',
    lastUpdated: new Date(Date.now() - 18 * 60e3).toISOString(),
  },
  'Disability & Access': {
    state: 'Open',
    openSlots: 5,
    nextSlotInDays: 2,
    time: '11:30',
    heldForHigh: 1,
    heldSlotInDays: 0,
    equivalent: 'Academic Advising',
    interimAction: 'Gather any existing accommodation letter or exam timetable so adjustments can be drafted right away.',
    lastUpdated: new Date(Date.now() - 22 * 60e3).toISOString(),
  },
  'International Student Desk': {
    state: 'Open',
    openSlots: 4,
    nextSlotInDays: 1,
    time: '12:00',
    heldForHigh: 1,
    heldSlotInDays: 0,
    equivalent: 'Peer Support',
    interimAction: 'Keep your student ID and visa/BRP reference handy if your query involves travel or registration.',
    lastUpdated: new Date(Date.now() - 30 * 60e3).toISOString(),
  },
  'Careers & Internships': {
    state: 'Open',
    openSlots: 6,
    nextSlotInDays: 2,
    time: '14:30',
    heldForHigh: 0,
    heldSlotInDays: 2,
    equivalent: 'Academic Advising',
    interimAction: 'Bring your current placement/exam dates so workload options can be mapped.',
    lastUpdated: new Date(Date.now() - 45 * 60e3).toISOString(),
  },
  'Scholarships & Aid': {
    state: 'Open',
    openSlots: 5,
    nextSlotInDays: 1,
    time: '10:30',
    heldForHigh: 1,
    heldSlotInDays: 0,
    equivalent: 'Student Finance',
    interimAction: 'Keep your scholarship award ID or bank disbursement date ready for faster verification.',
    lastUpdated: new Date(Date.now() - 28 * 60e3).toISOString(),
  },
};

export const TIPS = {
  Money: 'Write your upcoming bills and due dates on one page so they are ready for your Student Finance conversation.',
  Housing: 'Keep any hostel notices or landlord messages together in one place before your appointment.',
  Studies: 'List the 2 or 3 deadlines worrying you most right now. Your adviser can discuss extensions and options.',
  Health: 'Jot down when symptoms started and what helps or worsens them, so you do not have to remember on the spot.',
  Loneliness: 'Pick one low-pressure campus event or society drop-in this week—no obligation to stay long.',
  default: 'Do one small steady thing tonight—a short walk, drinking water, or messaging someone you trust.',
};

export function createSampleCases(now = Date.now()) {
  const hr = 3600e3;
  return [
    {
      id: 'OD-2026-9X4K',
      sample: true,
      studentId: 'stu-sample-1',
      studentName: 'Rohan Verma (Sample)',
      needs: ['Health', 'Studies'],
      primaryCategory: 'Health',
      teams: ['Duty Crisis Team'],
      subTasks: [
        { team: 'Duty Crisis Team', owner: 'Vikram Rao (On-Duty)', status: 'Received', nextStep: 'Immediate duty outreach by text/call', targetAt: now + 0.5 * hr },
      ],
      coordinator: 'Vikram Rao (On-Duty)',
      assignedTo: 'Vikram Rao (On-Duty)',
      priority: '1-Critical',
      ruleId: 'R1-SAFETY',
      ruleVersion: APP_META.ruleMatrixVersion,
      concernLevel: 'Safety flag',
      status: 'Received',
      nextStep: 'Duty person to contact student immediately',
      nextDateText: 'Today, within 1 hour',
      createdAt: now - 0.3 * hr,
      targetAt: now + 0.7 * hr,
      escalated: false,
      escalationReason: null,
      contactPreference: 'text',
      timingPreference: 'anytime',
      barriers: ['I would rather text than talk'],
      deadline: 'week',
      leavingFlag: false,
      summary: [
        'Safety question answered "Not sure" during check-in.',
        'Shared only with the on-duty crisis responder as stated in the privacy promise.',
        'Student prefers text contact first.',
      ],
      approvedServices: ['Duty Crisis Team'],
      messages: [
        { id: 'm1', from: 'system', author: 'One Door', text: 'Duty alert sent to Vikram Rao (On-Duty).', at: now - 0.3 * hr },
      ],
      history: [
        { status: 'Received', by: 'System (R1-SAFETY)', note: 'Safety response triggered immediate duty routing.', at: now - 0.3 * hr },
      ],
      day2: { contactAnswered: null, outcomeAnswered: null },
      disposition: null,
    },
    {
      id: 'OD-2026-7M2P',
      sample: true,
      studentId: 'stu-sample-2',
      studentName: 'Meera Krishnan (Sample)',
      needs: ['Money', 'Housing'],
      primaryCategory: 'Money',
      teams: ['Housing Office', 'Student Finance'],
      subTasks: [
        { team: 'Housing Office', owner: 'Neha Kapoor', status: 'In touch', nextStep: 'Confirm emergency hostel extension', targetAt: now + 1.5 * hr },
        { team: 'Student Finance', owner: 'Asha Rao', status: 'Assigned', nextStep: 'Review short-term rent voucher', targetAt: now + 1.5 * hr },
      ],
      coordinator: 'Neha Kapoor',
      assignedTo: 'Asha Rao',
      priority: '2-High',
      ruleId: 'R2-PRACTICAL-TONIGHT',
      ruleVersion: APP_META.ruleMatrixVersion,
      concernLevel: 'Practical urgency',
      status: 'Assigned',
      nextStep: 'Same-day check on tonight shelter & food voucher',
      nextDateText: 'Today, 16:00',
      createdAt: now - 6.5 * hr,
      targetAt: now + 1.5 * hr,
      escalated: false,
      escalationReason: null,
      contactPreference: 'call',
      timingPreference: 'afternoon',
      barriers: ['I am worried about who will see this'],
      deadline: 'week',
      leavingFlag: false,
      summary: [
        'I need help with housing and money. I do not have a secure place to stay and food tonight.',
        'It gets in the way of my day every day.',
        'I am worried about who will see this.',
      ],
      approvedServices: ['Housing Office', 'Student Finance'],
      messages: [
        { id: 'm2', from: 'staff', author: 'Neha Kapoor', text: 'Hi Meera, I am looking at emergency hostel options for tonight and will call you shortly.', at: now - 1 * hr },
      ],
      history: [
        { status: 'Received', by: 'Student approved', note: 'Approved summary for Housing Office & Student Finance.', at: now - 6.5 * hr },
        { status: 'Assigned', by: 'System (R2-PRACTICAL-TONIGHT)', note: 'Coordinator Neha Kapoor assigned.', at: now - 6.4 * hr },
      ],
      day2: { contactAnswered: null, outcomeAnswered: null },
      disposition: null,
    },
    {
      id: 'OD-2026-3C8N',
      sample: true,
      studentId: 'stu-sample-3',
      studentName: 'Kabir Malhotra (Sample)',
      needs: ['Studies', 'Loneliness', 'Wellbeing'],
      primaryCategory: 'Studies',
      teams: ['Counselling', 'Academic Advising'],
      subTasks: [
        { team: 'Counselling', owner: 'Dr Anita Desai', status: 'Received', nextStep: 'Triage clinical intake slot', targetAt: now - 2 * hr },
        { team: 'Academic Advising', owner: 'Dr Meera Iyer', status: 'Assigned', nextStep: 'Review exam deferral', targetAt: now - 2 * hr },
      ],
      coordinator: 'Dr Anita Desai',
      assignedTo: 'Dr Anita Desai',
      priority: '2-High',
      ruleId: 'R4-HIGH-DISTRESS',
      ruleVersion: APP_META.ruleMatrixVersion,
      concernLevel: 'High concern',
      status: 'Received',
      nextStep: 'Escalated to Team Lead: target missed',
      nextDateText: 'Escalated — Lead reviewing today',
      createdAt: now - 10 * hr,
      targetAt: now - 2 * hr,
      escalated: true,
      escalationReason: 'target_missed',
      contactPreference: 'in-person',
      timingPreference: 'morning',
      barriers: ['Please ask me before taking any step'],
      deadline: 'week',
      leavingFlag: true,
      summary: [
        'I would like help with my studies and feeling lonely. I have a deadline within a week and have thought about leaving my course.',
        'It gets in the way of my day most days.',
        'Please ask me before taking any step.',
      ],
      approvedServices: ['Counselling', 'Academic Advising'],
      messages: [],
      history: [
        { status: 'Received', by: 'Student approved', note: 'Parent case created with 2 sub-tasks.', at: now - 10 * hr },
        { status: 'Escalated', by: 'System (Auto-escalation)', note: 'Target response time missed; alerted Team Lead.', at: now - 1.9 * hr },
      ],
      day2: { contactAnswered: null, outcomeAnswered: null },
      disposition: null,
    },
    {
      id: 'OD-2026-5F1R',
      sample: true,
      studentId: 'stu-sample-4',
      studentName: 'Sana Sheikh (Sample)',
      needs: ['Money'],
      primaryCategory: 'Money',
      teams: ['Student Finance'],
      subTasks: [
        { team: 'Student Finance', owner: 'Asha Rao', status: 'In progress', nextStep: 'Hardship grant calculation', targetAt: now + 26 * hr },
      ],
      coordinator: 'Asha Rao',
      assignedTo: 'Asha Rao',
      priority: '3-Moderate',
      ruleId: 'R5-MODERATE',
      ruleVersion: APP_META.ruleMatrixVersion,
      concernLevel: 'Moderate concern',
      status: 'In progress',
      nextStep: 'Fee instalment plan review',
      nextDateText: 'Next working day, 10:00',
      createdAt: now - 52 * hr, // >48h old so Day-2 check-in genuinely applies
      targetAt: now + 26 * hr,
      escalated: false,
      escalationReason: null,
      contactPreference: 'text',
      timingPreference: 'morning',
      barriers: ['I would rather text than talk'],
      deadline: 'month',
      leavingFlag: false,
      summary: [
        'I would like help with money. I have a deadline within a month.',
        'It gets in the way of my day on some days.',
        'I would rather text than talk.',
      ],
      approvedServices: ['Student Finance'],
      messages: [
        { id: 'm3', from: 'staff', author: 'Asha Rao', text: 'Hi Sana, I have reviewed your fee deadline and prepared two instalment options for our 10:00 slot.', at: now - 4 * hr },
      ],
      history: [
        { status: 'Received', by: 'Student approved', note: 'Routed to Student Finance.', at: now - 52 * hr },
        { status: 'Assigned', by: 'Asha Rao', note: 'Accepted from team queue.', at: now - 48 * hr },
        { status: 'In progress', by: 'Asha Rao', note: 'Prepared instalment options.', at: now - 4 * hr },
      ],
      day2: { contactAnswered: 'yes', outcomeAnswered: null },
      disposition: null,
    },
    {
      id: 'OD-2026-2L6T',
      sample: true,
      studentId: 'stu-sample-5',
      studentName: 'Devika Patel (Sample)',
      needs: ['Loneliness', 'Wellbeing'],
      primaryCategory: 'Loneliness',
      teams: ['Wellbeing Advisers'],
      subTasks: [
        { team: 'Wellbeing Advisers', owner: 'Unassigned (Team Lead: Riya Menon)', status: 'Received', nextStep: 'Assign adviser for introductory chat', targetAt: now + 114 * hr },
      ],
      coordinator: 'Riya Menon',
      assignedTo: null,
      priority: '4-Low',
      ruleId: 'R7-DEFAULT',
      ruleVersion: APP_META.ruleMatrixVersion,
      concernLevel: 'Low concern',
      status: 'Received',
      nextStep: 'Team queue assignment',
      nextDateText: 'Within 2 working days',
      createdAt: now - 6 * hr,
      targetAt: now + 114 * hr,
      escalated: false,
      escalationReason: null,
      contactPreference: 'email',
      timingPreference: 'anytime',
      barriers: ['I worry that no one will understand'],
      deadline: 'no',
      leavingFlag: false,
      summary: [
        'I would like help with feeling lonely.',
        'It does not get in the way of my day much.',
        'I worry that no one will understand.',
      ],
      approvedServices: ['Wellbeing Advisers'],
      messages: [],
      history: [
        { status: 'Received', by: 'Student approved', note: 'Entered Wellbeing Advisers queue.', at: now - 6 * hr },
      ],
      day2: { contactAnswered: null, outcomeAnswered: null },
      disposition: null,
    },
  ];
}
