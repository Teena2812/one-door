# One Door — Student Triage & Routing Prototype

**Tell your story once. Never wait in silence.**

One Door is a single unified student-first front door to university support, built for **ServiceNow Co-Innovation Day (Track 01: Student Triage and Routing)**.

> **Prototype notice:** Not clinically reviewed. Staff names, capacity slots, crisis helpline numbers, SSO/OTP, and lock-screen notifications are simulated sample data.

---

## Run locally

Zero dependencies and no build step required. From `c:\Users\Tina\Downloads\Workj`:

```powershell
npx serve .
# or:
python -m http.server 8080
```

Then open `http://localhost:8080` in your browser. (Using HTTP/localhost enables the Service Worker for offline urgent-screen support.)

To run the unit tests (Node 18+):

```powershell
npm test
```

---

## Project structure

- `index.html`, `manifest.webmanifest`, `sw.js`, `offline-urgent.html` — Single-entry PWA shell and offline-cached urgent page
- `css/tokens.css`, `css/app.css` — Exact UI/UX Blueprint colour tokens (light & dark), typography (`Fraunces`, `Inter`, `Noto Sans Devanagari`), 48px+ touch targets
- `src/config/rules.config.js` — Written Rule Matrix (`RM-2026.12-draft`), ServiceNow priorities (`1-Critical`, `2-High`, `3-Moderate`, `4-Low`), 12-department Service Directory, and seeded sample cases
- `src/locales/` — Modular `en.js`, `hi.js` (Devanagari), and `hinglish.js` (Roman) translations (with PHQ-4 kept in validated English + clinical-validation notice)
- `src/core/` — Modular `checkinConfig.js`, `ruleEngine.js`, `capacityService.js`, `caseService.js`, `identityService.js`, `notificationService.js`, `storage.js`
- `src/screens/` — Separate screens for Landing (`landing.js`), Stage 0 Guide (`guide.js`), Unified Login (`login.js`), Focus Check-in (`checkin.js`), Provisional Plan (`plan.js`), Editable Summary (`summary.js`), Confirmation (`confirm.js`), Student Tracker/Support/You (`studentWorkspace.js`), Calm Urgent Sheet (`urgentSheet.js`), and Staff/Lead/Admin Workspace (`staffWorkspace.js`)
- `test/rules.test.js` — Automated tests for routing rules, safety unknown/skip, practical urgency, ServiceNow priority names, capacity fallback, idempotent approve, and duplicate merge

---

## 3 Demo Moments (10-Minute Pitch)

1. **Duplicate case merge:** Complete a check-in for **Money**, approve & verify (demo OTP `123456`), then start a second **Money** check-in -> One Door detects the open case and offers **"Add to existing case"** instead of splitting your story.
2. **Full service + honest fallback:** Pick **Studies** (`Academic Advising` starts **Full**, earliest slot in 12 days) -> Plan shows the real earliest date plus real fallback options (`Wellbeing Advisers`, `Guided self-help`, `Tele-support`). Switch to Staff -> Capacity, edit slots for `Academic Advising`, and see the student Plan update live.
3. **Offline urgent path:** Click **"Need help now?"** (or answer **No / Not sure** on safety) -> Calm non-red urgent screen works without login and stays cached offline via `sw.js` and `offline-urgent.html`.
