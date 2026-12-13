// Landing Page (Hero stagger + 900ms arch draw, ambient radial drift, 6px mouse parallax,
// cycling status pill preview, alternating bands with serif numerals, hover arrows, 280ms animated FAQ)
import { t, getLang, setLang } from '../locales/index.js';
import { APP_META, SURGE_CONFIG } from '../config/rules.config.js';
import { loadDraft, deleteDraft, listAllCases } from '../core/caseService.js';
import {
  archHeroOutlineSvg,
  doorSvg,
  esc,
  iconCheck,
  iconClock,
  initSegmentedControls,
  lineIcon,
  logoSvg,
  statusPill,
} from '../ui/components.js';

let heroPreviewInterval = null;

export function renderLanding(container, { navigate, openUrgent, openHowModal, openPrivacyModal, refresh }) {
  if (heroPreviewInterval) {
    clearInterval(heroPreviewInterval);
    heroPreviewInterval = null;
  }

  const draft = loadDraft();
  const openCount = listAllCases().filter((c) => c.status !== 'Closed').length;
  const surgeActive = openCount >= SURGE_CONFIG.activeQueueThreshold;
  const lang = getLang();

  const proofChips = t('landing.proofChips') || [];
  const privacyTiles = t('landing.privacyTiles') || [];
  const howSteps = t('landing.howSteps') || [];
  const askLeft = t('landing.askLeftItems') || [];
  const askRight = t('landing.askRightItems') || [];
  const proofItems = t('landing.proofItems') || [];
  const faqs = t('landing.faqs') || [];
  const privacyIcons = ['lock', 'shield', 'lifebuoy'];

  container.innerHTML = `
    <div class="hero-ambient">
      <div class="band-inner" style="padding-top:28px;padding-bottom:48px;">
        ${draft ? `
          <div class="banner info" style="margin-bottom:20px;">
            ${iconClock()}
            <div style="flex:1;" class="row-between">
              <span>${esc(t('brand.draftBanner'))}</span>
              <div class="row-wrap">
                <button type="button" class="btn-primary" style="min-height:40px;padding:6px 14px;font-size:14.5px;" id="resume-draft-btn">${esc(t('brand.draftContinue'))}</button>
                <button type="button" class="btn-quiet" style="min-height:40px;" id="discard-draft-btn">${esc(t('brand.draftDiscard'))}</button>
              </div>
            </div>
          </div>
        ` : ''}

        ${surgeActive ? `
          <div class="banner warning" style="margin-bottom:20px;">
            ${iconClock()}
            <span>${esc(t('brand.surgeBanner'))}</span>
          </div>
        ` : ''}

        <!-- Hero -->
        <section class="hero-grid" id="landing-hero">
          <div>
            <div class="mobile-door-hero hero-stagger" style="--hero-delay:0ms;">${doorSvg(true)}</div>
            <div class="hero-stagger" style="--hero-delay:0ms;">
              <span class="pill pill-info">${esc(t('landing.heroBadge'))}</span>
            </div>
            <h1 class="student-heading hero-title hero-stagger" style="--hero-delay:60ms;" tabindex="-1">${esc(t('landing.heroTitle'))}</h1>
            <p class="hero-sub hero-stagger" style="--hero-delay:120ms;">${esc(t('landing.heroSub'))}</p>

            <div class="proof-chips hero-stagger" style="--hero-delay:180ms;" role="list">
              ${proofChips.map((chip) => `
                <span class="proof-chip" role="listitem">
                  <span style="color:var(--accent);display:inline-flex;">${iconCheck()}</span>
                  <span>${esc(chip)}</span>
                </span>
              `).join('')}
            </div>

            <div class="hero-cta-group hero-stagger" style="--hero-delay:240ms;">
              <button type="button" class="btn-primary" id="hero-start-btn">${esc(t('landing.startCta'))} <span class="card-arrow" aria-hidden="true">${lineIcon('arrow', 16)}</span></button>
              <button type="button" class="btn-secondary" id="hero-talk-btn">${esc(t('landing.talkCta'))}</button>
            </div>
            <p class="caption hero-stagger" style="--hero-delay:280ms;margin-bottom:8px;max-width:56ch;">${esc(t('landing.ctaDiffHint'))}</p>
            <p class="caption hero-stagger" style="--hero-delay:300ms;">${esc(t('landing.heroMicro'))}</p>
          </div>

          <div class="hero-visual hero-stagger" style="--hero-delay:160ms;">
            <div class="arch-frame parallax-layer" id="hero-arch-parallax">
              ${archHeroOutlineSvg()}
              <div class="hero-arch-crown" aria-hidden="true">${logoSvg()}</div>
              <div class="phone-preview parallax-layer" id="hero-preview-parallax" aria-label="${esc(t('landing.samplePreviewBadge'))}">
                <div class="sample-ribbon">${esc(t('landing.samplePreviewBadge'))}</div>
                <div class="row-between" style="margin-bottom:8px;">
                  <strong style="font-size:15px;">${esc(t('landing.samplePreviewPerson'))}</strong>
                  <span id="hero-preview-pill">${statusPill('In progress', t('tracker.stages.In progress'))}</span>
                </div>
                <p class="small muted" style="margin-bottom:14px;" id="hero-preview-step">${esc(t('landing.samplePreviewStep'))}</p>
                <div class="timeline" id="hero-preview-timeline">
                  <div class="tl-item done">
                    <div class="tl-rail"><span class="tl-dot"></span><span class="tl-line"></span></div>
                    <div><div class="tl-title">${esc(t('landing.previewTimeline.received'))}</div><div class="tl-meta">${esc(t('landing.previewTimeline.receivedSub'))}</div></div>
                  </div>
                  <div class="tl-item done" data-hero-step="assigned">
                    <div class="tl-rail"><span class="tl-dot"></span><span class="tl-line"></span></div>
                    <div><div class="tl-title">${esc(t('landing.previewTimeline.assigned'))}</div><div class="tl-meta">${esc(t('landing.previewTimeline.assignedSub'))}</div></div>
                  </div>
                  <div class="tl-item current" data-hero-step="progress">
                    <div class="tl-rail"><span class="tl-dot"></span><span class="tl-line"></span></div>
                    <div><div class="tl-title" id="hero-step3-title">${esc(t('landing.previewTimeline.inProgress'))}</div><div class="tl-meta">${esc(t('landing.samplePreviewNext'))}</div></div>
                  </div>
                  <div class="tl-item">
                    <div class="tl-rail"><span class="tl-dot"></span><span class="tl-line"></span></div>
                    <div><div class="tl-title">${esc(t('landing.previewTimeline.resolved'))}</div><div class="tl-meta">${esc(t('landing.previewTimeline.resolvedSub'))}</div></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>

    <!-- Band 2: Privacy promise -->
    <div class="band-white">
      <div class="band-inner reveal-section is-visible">
        <div class="row-between" style="margin-bottom:22px;">
          <div style="display:flex;align-items:baseline;gap:14px;">
            <span class="section-numeral" aria-hidden="true">01</span>
            <div>
              <p class="eyebrow">${esc(t('landing.privacyEyebrow'))}</p>
              <h2 class="student-heading">${esc(t('landing.privacyTitle'))}</h2>
            </div>
          </div>
          <button type="button" class="btn-text" id="privacy-how-btn">${esc(t('landing.privacyLink'))}</button>
        </div>
        <div class="grid-3">
          ${privacyTiles.map((tile, idx) => `
            <article class="card card-hover stack-8 stagger-item stagger-${idx + 1}">
              <div class="row-between">
                <span class="step-num">${lineIcon(privacyIcons[idx % privacyIcons.length], 17)}</span>
                <span class="card-arrow muted">${lineIcon('arrow', 16)}</span>
              </div>
              <h3 style="font-size:18px;line-height:26px;">${esc(tile.title)}</h3>
              <p class="small muted">${esc(tile.body)}</p>
            </article>
          `).join('')}
        </div>
      </div>
    </div>

    <!-- Band 3: Pale Teal Band — How it works -->
    <div class="band-pale-teal">
      <div class="band-inner reveal-section">
        <div class="row-between" style="margin-bottom:22px;">
          <div style="display:flex;align-items:baseline;gap:14px;">
            <span class="section-numeral" aria-hidden="true">02</span>
            <div>
              <p class="eyebrow">${esc(t('landing.howEyebrow'))}</p>
              <h2 class="student-heading">${esc(t('landing.howTitle'))}</h2>
            </div>
          </div>
          <button type="button" class="btn-text" id="how-works-modal-btn">${esc(t('nav.howThisWorks'))}</button>
        </div>
        <div class="grid-3" style="margin-bottom:24px;">
          ${howSteps.map((s, idx) => `
            <article class="arch-card card-hover stack-8 stagger-item stagger-${idx + 1}">
              <div class="row-between">
                <span class="step-num">${idx + 1}</span>
                <span class="card-arrow muted">${lineIcon('arrow', 16)}</span>
              </div>
              <h3 style="font-size:18px;line-height:26px;">${esc(s.title)}</h3>
              <p class="small muted">${esc(s.body)}</p>
            </article>
          `).join('')}
        </div>
        <button type="button" class="btn-primary" id="mid-start-btn">${esc(t('landing.startCta'))}</button>
      </div>
    </div>

    <!-- Band 4: Transparency / What we ask vs never ask -->
    <div class="band-white">
      <div class="band-inner reveal-section">
        <div style="display:flex;align-items:baseline;gap:14px;margin-bottom:10px;">
          <span class="section-numeral" aria-hidden="true">03</span>
          <div>
            <p class="eyebrow">${esc(t('landing.seeEyebrow'))}</p>
            <h2 class="student-heading">${esc(t('landing.seeTitle'))}</h2>
          </div>
        </div>
        <p class="muted" style="max-width:64ch;margin-bottom:24px;">${esc(t('landing.seeBody'))}</p>
        <div class="grid-2">
          <div class="card card-subtle card-hover stagger-item stagger-1">
            <h3 style="font-size:18px;margin-bottom:12px;">${esc(t('landing.askLeftTitle'))}</h3>
            <ul class="stack-8" style="margin:0;padding-left:18px;">
              ${askLeft.map((item) => `<li class="small">${esc(item)}</li>`).join('')}
            </ul>
          </div>
          <div class="card card-subtle card-hover stagger-item stagger-2">
            <h3 style="font-size:18px;margin-bottom:12px;">${esc(t('landing.askRightTitle'))}</h3>
            <ul class="stack-8" style="margin:0;padding-left:18px;">
              ${askRight.map((item) => `<li class="small muted">${esc(item)}</li>`).join('')}
            </ul>
          </div>
        </div>
      </div>
    </div>

    <!-- Band 5: Deep Teal Honest Waits Callout + Designed Carefully -->
    <div class="band-teal">
      <div class="band-inner reveal-section">
        <div class="grid-2" style="align-items:center;">
          <div class="stack-12">
            <p class="eyebrow">${esc(t('landing.waitsEyebrow'))}</p>
            <h2 class="student-heading">${esc(t('landing.waitsTitle'))}</h2>
            <p style="font-size:17px;line-height:26px;opacity:0.95;">${esc(t('landing.waitsBody'))}</p>
          </div>
          <div class="card stack-12" style="background:var(--surface);color:var(--text);">
            <h3 class="student-heading" style="font-size:22px;line-height:30px;color:var(--text);">${esc(t('landing.proofTitle'))}</h3>
            <ul class="stack-8" style="margin:0;padding-left:18px;">
              ${proofItems.map((p) => `<li class="small" style="color:var(--text-muted);">${esc(p)}</li>`).join('')}
            </ul>
          </div>
        </div>
      </div>
    </div>

    <!-- Band 6: FAQ (Animated Accordion), Final CTA, Footer -->
    <div class="band-cream">
      <div class="band-inner reveal-section" style="padding-bottom:32px;">
        <section style="margin-bottom:44px;">
          <div style="display:flex;align-items:baseline;gap:14px;margin-bottom:20px;">
            <span class="section-numeral" aria-hidden="true">04</span>
            <h2 class="student-heading">${esc(t('landing.faqTitle'))}</h2>
          </div>
          <div class="faq-list">
            ${faqs.map((f, idx) => `
              <div class="faq-item${idx === 0 ? ' open' : ''}">
                <button type="button" class="faq-trigger" aria-expanded="${idx === 0 ? 'true' : 'false'}">
                  <span>${esc(f.q)}</span>
                  <span class="faq-plus" aria-hidden="true">+</span>
                </button>
                <div class="faq-panel">
                  <div class="faq-panel-inner">
                    <div class="faq-body">${esc(f.a)}</div>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </section>

        <section style="margin-bottom:28px;">
          <div class="card-raised" style="padding:28px;">
            <h2 class="student-heading" style="margin-bottom:8px;">${esc(t('landing.finalTitle'))}</h2>
            <p class="muted" style="margin-bottom:20px;max-width:56ch;">${esc(t('landing.finalSub'))}</p>
            <div class="row-wrap">
              <button type="button" class="btn-primary" id="final-start-btn">${esc(t('landing.startCta'))}</button>
              <button type="button" class="btn-secondary" id="final-urgent-btn">${esc(t('nav.needHelpNow'))}</button>
            </div>
          </div>
        </section>

        <footer class="row-between" style="padding-top:16px;border-top:1px solid var(--border);">
          <div class="stack-8">
            <p class="small muted">${esc(t('landing.footerNote'))}</p>
            <p class="caption">${esc(t('landing.footerCrisisMeta', { crisis: APP_META.crisisLineSample, emergency: APP_META.emergencyNumber, retention: t('landing.retentionNote') }))}</p>
          </div>
          <div class="row-wrap">
            <div class="seg-group" role="group" aria-label="Language">
              <span class="seg-thumb" aria-hidden="true"></span>
              <button type="button" class="seg-btn no-thumb-fallback" data-footer-lang="en" aria-pressed="${lang === 'en'}">EN</button>
              <button type="button" class="seg-btn no-thumb-fallback" data-footer-lang="hi" aria-pressed="${lang === 'hi'}">हिन्दी</button>
              <button type="button" class="seg-btn no-thumb-fallback" data-footer-lang="hinglish" aria-pressed="${lang === 'hinglish'}">Hinglish</button>
            </div>
            <button type="button" class="btn-text" id="footer-staff-link">${esc(t('landing.staffFooterLink'))}</button>
          </div>
        </footer>
      </div>
    </div>

    <div class="mobile-sticky-cta" id="mobile-sticky-cta">
      <button type="button" class="btn-primary btn-full" id="sticky-start-btn">${esc(t('landing.startCta'))}</button>
    </div>
  `;

  initSegmentedControls(container);

  const startNormal = () => navigate('/guide');
  const startTalk = () => navigate('/checkin', { quickStart: true, fresh: true });

  container.querySelector('#hero-start-btn')?.addEventListener('click', startNormal);
  container.querySelector('#mid-start-btn')?.addEventListener('click', startNormal);
  container.querySelector('#final-start-btn')?.addEventListener('click', startNormal);
  container.querySelector('#sticky-start-btn')?.addEventListener('click', startNormal);
  container.querySelector('#hero-talk-btn')?.addEventListener('click', startTalk);
  container.querySelector('#final-urgent-btn')?.addEventListener('click', () => openUrgent('/'));
  container.querySelector('#privacy-how-btn')?.addEventListener('click', openPrivacyModal);
  container.querySelector('#how-works-modal-btn')?.addEventListener('click', openHowModal);
  container.querySelector('#footer-staff-link')?.addEventListener('click', () => navigate('/login', { tab: 'staff' }));

  container.querySelector('#resume-draft-btn')?.addEventListener('click', () => navigate('/checkin', { resume: true }));
  container.querySelector('#discard-draft-btn')?.addEventListener('click', () => {
    deleteDraft();
    refresh();
  });

  container.querySelectorAll('[data-footer-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setLang(btn.dataset.footerLang);
      refresh();
    });
  });

  // Animated FAQ accordion toggles
  container.querySelectorAll('.faq-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const willOpen = !item.classList.contains('open');
      item.classList.toggle('open', willOpen);
      btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
  });

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Live cycling preview status pill synced with timeline rows (~4s crossfade)
  const pillSlot = container.querySelector('#hero-preview-pill');
  const assignedRow = container.querySelector('[data-hero-step="assigned"]');
  const progressRow = container.querySelector('[data-hero-step="progress"]');
  const step3Title = container.querySelector('#hero-step3-title');
  const previewStates = [
    { key: 'Assigned', label: t('tracker.stages.Assigned'), step2: 'current', step3: '', s3Title: t('landing.previewTimeline.inProgress') },
    { key: 'In touch', label: t('tracker.stages.In touch'), step2: 'done', step3: 'current', s3Title: t('tracker.stages.In touch') },
    { key: 'In progress', label: t('tracker.stages.In progress'), step2: 'done', step3: 'current', s3Title: t('landing.previewTimeline.inProgress') },
  ];
  let previewIdx = 2;
  const applyPreviewState = (st) => {
    if (pillSlot) pillSlot.innerHTML = statusPill(st.key, st.label);
    if (assignedRow) {
      assignedRow.classList.remove('done', 'current');
      if (st.step2) assignedRow.classList.add(st.step2);
    }
    if (progressRow) {
      progressRow.classList.remove('done', 'current');
      if (st.step3) progressRow.classList.add(st.step3);
    }
    if (step3Title) step3Title.textContent = st.s3Title;
  };
  if (pillSlot) {
    applyPreviewState(previewStates[previewIdx]);
    if (!reduceMotion) {
      heroPreviewInterval = setInterval(() => {
        if (!document.body.contains(pillSlot)) {
          clearInterval(heroPreviewInterval);
          heroPreviewInterval = null;
          return;
        }
        previewIdx = (previewIdx + 1) % previewStates.length;
        pillSlot.style.opacity = '0';
        pillSlot.style.transform = 'translateY(-3px)';
        setTimeout(() => {
          applyPreviewState(previewStates[previewIdx]);
          pillSlot.style.opacity = '1';
          pillSlot.style.transform = 'translateY(0)';
        }, 160);
      }, 4000);
    }
  }

  // Subtle 6px mouse parallax on hero arch & preview card ONLY
  const heroSec = container.querySelector('#landing-hero');
  const archLayer = container.querySelector('#hero-arch-parallax');
  const cardLayer = container.querySelector('#hero-preview-parallax');
  if (!reduceMotion && heroSec && archLayer && cardLayer) {
    heroSec.addEventListener('mousemove', (e) => {
      const rect = heroSec.getBoundingClientRect();
      const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      archLayer.style.transform = `translate3d(${(dx * 4).toFixed(1)}px, ${(dy * 4).toFixed(1)}px, 0)`;
      cardLayer.style.transform = `translate3d(${(dx * 6).toFixed(1)}px, ${(dy * 6).toFixed(1)}px, 0)`;
    }, { passive: true });
    heroSec.addEventListener('mouseleave', () => {
      archLayer.style.transform = 'translate3d(0,0,0)';
      cardLayer.style.transform = 'translate3d(0,0,0)';
    });
  }

  // One-time scroll reveal per section
  if ('IntersectionObserver' in window) {
    const revObs = new IntersectionObserver((entries, observer) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('is-visible');
          observer.unobserve(en.target);
        }
      });
    }, { threshold: 0.08 });
    container.querySelectorAll('.reveal-section:not(.is-visible)').forEach((sec) => revObs.observe(sec));

    const sticky = container.querySelector('#mobile-sticky-cta');
    if (heroSec && sticky) {
      const obs = new IntersectionObserver((entries) => {
        sticky.classList.toggle('visible', !entries[0].isIntersecting);
      }, { threshold: 0.1 });
      obs.observe(heroSec);
    }
  } else {
    container.querySelectorAll('.reveal-section').forEach((sec) => sec.classList.add('is-visible'));
  }
}
