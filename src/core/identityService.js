// Identity adapter & role-based access control (Prototype simulation)
// Enforces server-style permission check on every case access + Break-Glass audit logging.

const SESSION_KEY = 'onedoor_session_v1';

export const DEMO_USERS = {
  student: {
    id: 'stu-demo',
    role: 'student',
    name: 'Aarav Sharma (Sample Student)',
    email: 'aarav.sharma@uni.edu',
    verified: false,
    team: null,
  },
  staff_finance: {
    id: 'staff-asha',
    role: 'staff',
    name: 'Asha Rao',
    team: 'Student Finance',
    verified: true,
    mfa: true,
  },
  staff_counselling: {
    id: 'staff-anita',
    role: 'staff',
    name: 'Dr Anita Desai',
    team: 'Counselling',
    verified: true,
    mfa: true,
  },
  staff_advising: {
    id: 'staff-meera',
    role: 'staff',
    name: 'Dr Meera Iyer',
    team: 'Academic Advising',
    verified: true,
    mfa: true,
  },
  lead: {
    id: 'lead-kavita',
    role: 'lead',
    name: 'Kavita Nair',
    team: 'All Teams (Lead)',
    verified: true,
    mfa: true,
  },
  admin: {
    id: 'admin-sys',
    role: 'admin',
    name: 'System Admin',
    team: 'Settings & Audit',
    verified: true,
    mfa: true,
  },
};

export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.role) return parsed;
    }
  } catch {
    // ignore
  }
  return { ...DEMO_USERS.student };
}

export function setSession(user) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  } catch {
    // ignore
  }
  return user;
}

export function verifyStudentIdentity(contactValue, otpCode) {
  if (otpCode !== '123456') {
    return { ok: false, error: 'otp_mismatch' };
  }
  const current = getSession();
  const next = {
    ...DEMO_USERS.student,
    verified: true,
    email: contactValue || current.email || 'aarav.sharma@uni.edu',
  };
  setSession(next);
  return { ok: true, session: next };
}

export function signInStudentSSO() {
  const next = { ...DEMO_USERS.student, verified: true };
  setSession(next);
  return { ok: true, session: next };
}

export function signInStaff({ team, mfaCode }) {
  if (mfaCode !== '654321') return { ok: false, error: 'mfa_mismatch' };
  const map = {
    'Student Finance': DEMO_USERS.staff_finance,
    'Counselling': DEMO_USERS.staff_counselling,
    'Academic Advising': DEMO_USERS.staff_advising,
  };
  const chosen = map[team] || {
    id: `staff-${team.toLowerCase().replace(/\s+/g, '-')}`,
    role: 'staff',
    name: `${team} Responder`,
    team,
    verified: true,
    mfa: true,
  };
  setSession(chosen);
  return { ok: true, session: chosen };
}

export function signInLeadOrAdmin({ role, mfaCode }) {
  if (mfaCode !== '654321') return { ok: false, error: 'mfa_mismatch' };
  const chosen = role === 'admin' ? DEMO_USERS.admin : DEMO_USERS.lead;
  setSession(chosen);
  return { ok: true, session: chosen };
}

export function signOut() {
  const next = { ...DEMO_USERS.student, verified: false };
  setSession(next);
  return next;
}

// Per-request access control check (Workflow §3 & §10)
export function canAccessCase(session, c, { breakGlassApproved = false } = {}) {
  if (!session || !c) return false;
  if (session.role === 'student') {
    return c.studentId === session.id;
  }
  if (session.role === 'admin') {
    return false; // Admin does NOT read case content by default
  }
  if (session.role === 'lead') {
    return true;
  }
  if (session.role === 'staff') {
    const inTeam = (c.teams || []).includes(session.team);
    return inTeam || breakGlassApproved;
  }
  return false;
}
