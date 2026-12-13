"""
One Door — Ready-to-run verification & E2E test suite.
Run:
    python test_e2e.py
"""
from pathlib import Path
import re
import shutil
import subprocess
import sys
import threading
import urllib.request

from run import start_server

ROOT = Path(__file__).resolve().parent


def check_required_files():
    required = [
        "index.html",
        "offline-urgent.html",
        "manifest.webmanifest",
        "sw.js",
        "run.py",
        "package.json",
        "css/tokens.css",
        "css/app.css",
        "assets/door-icon.svg",
        "src/app.js",
        "src/config/rules.config.js",
        "src/locales/index.js",
        "src/locales/en.js",
        "src/locales/hi.js",
        "src/locales/hinglish.js",
        "src/core/checkinConfig.js",
        "src/core/ruleEngine.js",
        "src/core/capacityService.js",
        "src/core/caseService.js",
        "src/core/identityService.js",
        "src/core/notificationService.js",
        "src/core/storage.js",
        "src/ui/components.js",
        "src/screens/landing.js",
        "src/screens/guide.js",
        "src/screens/login.js",
        "src/screens/checkin.js",
        "src/screens/plan.js",
        "src/screens/summary.js",
        "src/screens/confirm.js",
        "src/screens/studentWorkspace.js",
        "src/screens/urgentSheet.js",
        "src/screens/staffWorkspace.js",
        "test/rules.test.js",
    ]
    missing = [r for r in required if not (ROOT / r).exists()]
    assert not missing, f"Missing required files: {missing}"
    print(f"[PASS] All {len(required)} required project files exist.")


def check_es_module_imports():
    js_files = list((ROOT / "src").rglob("*.js")) + [ROOT / "test/rules.test.js"]
    import_re = re.compile(r"""import\s+[\s\S]*?from\s+['"](\.[^'"]+)['"]""")
    broken = []
    for jf in js_files:
        text = jf.read_text(encoding="utf-8")
        for match in import_re.finditer(text):
            rel = match.group(1)
            target = (jf.parent / rel).resolve()
            if not target.exists():
                broken.append(f"{jf.relative_to(ROOT)} -> {rel}")
    assert not broken, f"Broken ES module imports: {broken}"
    print(f"[PASS] Verified all relative ES module imports across {len(js_files)} JS files.")


def check_http_server_and_mime_types():
    httpd, port = start_server()
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    try:
        checks = [
            ("/index.html", "text/html"),
            ("/offline-urgent.html", "text/html"),
            ("/src/app.js", "application/javascript"),
            ("/css/tokens.css", "text/css"),
            ("/manifest.webmanifest", "application/manifest+json"),
            ("/assets/door-icon.svg", "image/svg+xml"),
        ]
        for path, expected_mime in checks:
            url = f"http://127.0.0.1:{port}{path}"
            with urllib.request.urlopen(url, timeout=5) as resp:
                assert resp.status == 200, f"HTTP {resp.status} for {path}"
                ctype = resp.headers.get("Content-Type", "")
                assert expected_mime in ctype, f"Wrong MIME for {path}: {ctype}"
        print(f"[PASS] run.py HTTP server & MIME types verified on port {port}.")
    finally:
        httpd.shutdown()
        httpd.server_close()


def check_node_tests_and_locales():
    node = shutil.which("node")
    if not node:
        print("[SKIP] Node.js not found on PATH; skipping node --test and JS locale parity check.")
        return

    res = subprocess.run([node, "--test"], cwd=str(ROOT), capture_output=True, text=True)
    assert res.returncode == 0, f"node --test failed:\n{res.stdout}\n{res.stderr}"
    print("[PASS] node --test rule engine & case service tests passed.")

    locale_script = """
import en from './src/locales/en.js';
import hi from './src/locales/hi.js';
import hinglish from './src/locales/hinglish.js';

function flatKeys(obj, prefix = '') {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (Array.isArray(v)) {
      v.forEach((item, i) => {
        if (item && typeof item === 'object') Object.assign(out, flatKeys(item, `${path}[${i}]`));
        else out[`${path}[${i}]`] = item;
      });
    } else if (v && typeof v === 'object') {
      Object.assign(out, flatKeys(v, path));
    } else {
      out[path] = v;
    }
  }
  return out;
}

const enK = flatKeys(en);
for (const [name, loc] of [['hi', hi], ['hinglish', hinglish]]) {
  const lk = flatKeys(loc);
  for (const k of Object.keys(enK)) {
    if (lk[k] === undefined || String(lk[k]).trim() === '') {
      console.error(`Missing or empty key in ${name}: ${k}`);
      process.exit(1);
    }
  }
}
console.log(`Locale parity OK (${Object.keys(enK).length} keys across en/hi/hinglish).`);
"""
    res_loc = subprocess.run([node, "--input-type=module", "-e", locale_script], cwd=str(ROOT), capture_output=True, text=True)
    assert res_loc.returncode == 0, f"Locale parity failed:\n{res_loc.stdout}\n{res_loc.stderr}"
    print(f"[PASS] {res_loc.stdout.strip()}")


def check_playwright_e2e():
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("[INFO] Playwright not installed; skipping headless browser E2E.")
        print("       To run full browser automation too: pip install playwright && playwright install chromium && python test_e2e.py")
        return

    httpd, port = start_server()
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{port}/index.html"

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            for viewport in [{"width": 390, "height": 844}, {"width": 1440, "height": 900}]:
                context = browser.new_context(viewport=viewport)
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda err: errors.append(str(err)))

                page.goto(base, wait_until="networkidle")
                assert page.locator("#hero-start-btn").is_visible()

                # Language persistence check (Hindi -> reload -> Hinglish -> EN)
                page.locator('[data-top-lang="hi"]').click()
                page.reload(wait_until="networkidle")
                assert page.locator("html").get_attribute("data-lang") == "hi"
                page.locator('[data-top-lang="en"]').click()

                # Urgent sheet check
                page.locator("#top-urgent-btn").click()
                assert page.locator("#urgent-title").is_visible()
                page.locator("#urgent-back-btn").click()

                # Student check-in -> Plan -> Summary -> Verify in place -> Confirm -> Case Tracker
                page.locator("#hero-start-btn").click()
                page.locator("#guide-start").click()
                page.locator('[data-need="Money"]').click()
                page.locator("#step-continue").click()
                page.locator('[data-q="Money.stress"][data-val="Quite"]').click()
                page.locator('[data-q="Money.missedBill"][data-val="no"]').click()
                page.locator("#step-continue").click()
                page.locator('[data-q="leavingCourse"][data-val="no"]').click()
                page.locator("#step-continue").click()  # course & deadline
                page.locator("#phq-skip-all").click()
                page.locator('[data-q="impact"][data-val="Some days"]').click()
                page.locator('[data-q="practicalUrgency"][data-val="yes"]').click()
                page.locator('[data-safety="Yes"]').click()
                page.locator("#step-continue").click()
                page.locator("#step-skip").click()  # reaching out
                assert page.locator("#plan-to-summary").is_visible()
                page.locator("#plan-to-summary").click()
                page.locator("#sum-approve-btn").click()
                page.locator("#inplace-sso").click()
                assert page.locator("#confirm-view-case").is_visible()
                case_id = page.locator("strong.mono").inner_text().strip()
                page.locator("#confirm-view-case").click()
                assert case_id in page.content()

                # Switch via Presenter Demo FAB to Staff Finance & verify case appears immediately
                page.locator("#demo-fab-btn").click()
                page.locator("#demo-role-select").select_option("staff_finance")
                assert case_id in page.content()
                page.locator(f'.queue-row[data-case-id="{case_id}"] >> visible=true').first.click()
                page.locator("#drawer-accept").click()
                page.locator("#drawer-resolve-btn").click()

                # Switch back to Student via Presenter Demo FAB & confirm closure
                page.locator("#demo-fab-btn").click()
                page.locator("#demo-role-select").select_option("student")
                page.goto(f"{base}#/case", wait_until="networkidle")
                page.locator("#resolved-yes").click()
                assert not errors, f"Console/page errors at {viewport}: {errors}"
                context.close()
                print(f"[PASS] Full browser E2E flow passed at viewport {viewport['width']}x{viewport['height']}.")

            # Offline urgent page test
            page_off = browser.new_page()
            page_off.goto(f"http://127.0.0.1:{port}/offline-urgent.html", wait_until="networkidle")
            assert "Let us get you to a person now." in page_off.content()
            print("[PASS] Standalone offline-urgent.html verified.")
            browser.close()
    finally:
        httpd.shutdown()
        httpd.server_close()


def main() -> int:
    check_required_files()
    check_es_module_imports()
    check_http_server_and_mime_types()
    check_node_tests_and_locales()
    check_playwright_e2e()
    print("\nALL EXECUTED CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
