// Landing page (10 sections, distinct privacy vs how-it-works dialogs, visible FAQ +/- indicator, clear CTA diff)
import { t, getLang, setLang } from '../locales/index.js';
import { APP_META, SURGE_CONFIG } from '../config/rules.config.js';
import { loadDraft, deleteDraft, listAllCases } from '../core/caseService.js';
import { doorSvg, esc, iconClock, statusPill } from '../ui/components.js';

export function renderLanding(container, { navigate, openUrgent, openHowModal, openPrivacyModal, refresh }) {
  const draft = loadDraft();
  const openCount = listAllCases().filter((c) => c.status !== 'Closed').length;
  const surgeActive = openCount >= SURGE_CONFIG.activeQueueThreshold;
  const lang = getLang();

  const privacyTiles = t('landing.privacyTiles') || [];
  const howSteps = t('landing.howSteps') || [];
  const askLeft = t('landing.askLeftItems') || [];
  const askRight = t('landing.askRightItems') || [];
  const proofItems = t('landing.proofItems') || [];
  const faqs = t('landing.faqs') || [];

  container.innerHTML = `
    <div class="landing-wrap screen-enter">
      ${draft ? `
        <div class="banner info" style="margin-bottom:20px;">
          ${iconClock()}
          <div style="flex:1;" class="row-between">
            <span>${esc(t('brand.draftBanner'))}</span>
            <div class="row-wrap">
              <button type="button" class="btn-primary" style="min-height:40px;padding:6px 14px;font-size:14px;" id="resume-draft-btn">${esc(t('brand.draftContinue'))}</button>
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
          <div class="mobile-door-hero">${doorSvg(true)}</div>
          <h1 class="student-heading hero-title" tabindex="-1">${esc(t('landing.heroTitle'))}</h1>
          <p class="hero-sub">${esc(t('landing.heroSub'))}</p>
          <div class="hero-cta-group">
            <button type="button" class="btn-primary" id="hero-start-btn">${esc(t('landing.startCta'))}</button>
            <button type="button" class="btn-text" id="hero-talk-btn">${esc(t('landing.talkCta'))}</button>
          </div>
          <p class="caption" style="margin-bottom:10px;max-width:56ch;">${esc(t('landing.ctaDiffHint'))}</p>
          <p class="hero-micro">${esc(t('landing.heroMicro'))}</p>
        </div>

        <div class="hero-visual">
          <div class="phone-preview" aria-label="${esc(t('landing.samplePreviewBadge'))}">
            <div class="sample-ribbon">${esc(t('landing.samplePreviewBadge'))}</div>
            <div class="row-between" style="margin-bottom:12px;">
              <strong style="font-size:15px;">${esc(t('landing.samplePreviewPerson'))}</strong>
              ${statusPill('In progress', t('tracker.stages.In progress'))}
            </div>
            <p class="small muted" style="margin-bottom:14px;">${esc(t('landing.samplePreviewStep'))}</p>
            <div class="timeline">
              <div class="tl-item done">
                <div class="tl-rail"><span class="tl-dot"></span><span class="tl-line"></span></div>
                <div><div class="tl-title">${esc(t('landing.previewTimeline.received'))}</div><div class="tl-meta">${esc(t('landing.previewTimeline.receivedSub'))}</div></div>
              </div>
              <div class="tl-item done">
                <div class="tl-rail"><span class="tl-dot"></span><span class="tl-line"></span></div>
                <div><div class="tl-title">${esc(t('landing.previewTimeline.assigned'))}</div><div class="tl-meta">${esc(t('landing.previewTimeline.assignedSub'))}</div></div>
              </div>
              <div class="tl-item current">
                <div class="tl-rail"><span class="tl-dot"></span><span class="tl-line"></span></div>
                <div><div class="tl-title">${esc(t('landing.previewTimeline.inProgress'))}</div><div class="tl-meta">${esc(t('landing.samplePreviewNext'))}</div></div>
              </div>
              <div class="tl-item">
                <div class="tl-rail"><span class="tl-dot"></span><span class="tl-line"></span></div>
                <div><div class="tl-title">${esc(t('landing.previewTimeline.resolved'))}</div><div class="tl-meta">${esc(t('landing.previewTimeline.resolvedSub'))}</div></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Privacy promise -->
      <section class="landing-section">
        <div class="row-between" style="margin-bottom:20px;">
          <h2 class="student-heading">${esc(t('landing.privacyTitle'))}</h2>
          <button type="button" class="btn-text" id="privacy-how-btn">${esc(t('landing.privacyLink'))}</button>
        </div>
        <div class="grid-3">
          ${privacyTiles.map((tile) => `
            <article class="card">
              <h3 style="font-size:18px;line-height:26px;margin-bottom:8px;">${esc(tile.title)}</h3>
              <p class="small muted">${esc(tile.body)}</p>
            </article>
          `).join('')}
        </div>
      </section>

      <!-- How it works -->
      <section class="landing-section">
        <div class="row-between" style="margin-bottom:20px;">
          <h2 class="student-heading">${esc(t('landing.howTitle'))}</h2>
          <button type="button" class="btn-text" id="how-works-modal-btn">${esc(t('nav.howThisWorks'))}</button>
        </div>
        <div class="grid-3" style="margin-bottom:24px;">
          ${howSteps.map((s, idx) => `
            <article class="card-subtle">
              <span class="step-num">${idx + 1}</span>
              <h3 style="font-size:18px;line-height:26px;margin-bottom:8px;">${esc(s.title)}</h3>
              <p class="small muted">${esc(s.body)}</p>
            </article>
          `).join('')}
        </div>
        <button type="button" class="btn-primary" id="mid-start-btn">${esc(t('landing.startCta'))}</button>
      </section>

      <!-- What we ask vs never ask -->
      <section class="landing-section">
        <h2 class="student-heading" style="margin-bottom:10px;">${esc(t('landing.seeTitle'))}</h2>
        <p class="muted" style="max-width:64ch;margin-bottom:24px;">${esc(t('landing.seeBody'))}</p>
        <div class="grid-2">
          <div class="card">
            <h3 style="font-size:18px;margin-bottom:12px;">${esc(t('landing.askLeftTitle'))}</h3>
            <ul class="stack-8" style="margin:0;padding-left:18px;">
              ${askLeft.map((item) => `<li class="small">${esc(item)}</li>`).join('')}
            </ul>
          </div>
          <div class="card">
            <h3 style="font-size:18px;margin-bottom:12px;">${esc(t('landing.askRightTitle'))}</h3>
            <ul class="stack-8" style="margin:0;padding-left:18px;">
              ${askRight.map((item) => `<li class="small muted">${esc(item)}</li>`).join('')}
            </ul>
          </div>
        </div>
      </section>

      <!-- Honest about waits + Designed carefully -->
      <section class="landing-section">
        <div class="grid-2">
          <div class="card-subtle">
            <h2 class="student-heading" style="font-size:24px;line-height:32px;margin-bottom:10px;">${esc(t('landing.waitsTitle'))}</h2>
            <p class="small muted">${esc(t('landing.waitsBody'))}</p>
          </div>
          <div class="card">
            <h2 class="student-heading" style="font-size:24px;line-height:32px;margin-bottom:10px;">${esc(t('landing.proofTitle'))}</h2>
            <ul class="stack-8" style="margin:0;padding-left:18px;">
              ${proofItems.map((p) => `<li class="small muted">${esc(p)}</li>`).join('')}
            </ul>
          </div>
        </div>
      </section>

      <!-- FAQ with visible +/- expand indicator -->
      <section class="landing-section">
        <h2 class="student-heading" style="margin-bottom:20px;">${esc(t('landing.faqTitle'))}</h2>
        <div class="faq-list">
          ${faqs.map((f, idx) => `
            <details class="faq-item"${idx === 0 ? ' open' : ''}>
              <summary>
                <span>${esc(f.q)}</span>
                <span class="faq-indicator" aria-hidden="true"></span>
              </summary>
              <div class="faq-body">${esc(f.a)}</div>
            </details>
          `).join('')}
        </div>
      </section>

      <!-- Final CTA & Footer (no bracketed placeholders) -->
      <section class="landing-section" style="padding-bottom:16px;">
        <div class="card-raised" style="padding:28px;margin-bottom:28px;">
          <h2 class="student-heading" style="margin-bottom:8px;">${esc(t('landing.finalTitle'))}</h2>
          <p class="muted" style="margin-bottom:20px;max-width:56ch;">${esc(t('landing.finalSub'))}</p>
          <div class="row-wrap">
            <button type="button" class="btn-primary" id="final-start-btn">${esc(t('landing.startCta'))}</button>
            <button type="button" class="btn-secondary" id="final-urgent-btn">${esc(t('nav.needHelpNow'))}</button>
          </div>
        </div>

        <footer class="row-between" style="padding-top:12px;">
          <div class="stack-8">
            <p class="small muted">${esc(t('landing.footerNote'))}</p>
            <p class="caption">${esc(t('landing.footerCrisisMeta', { crisis: APP_META.crisisLineSample, emergency: APP_META.emergencyNumber, retention: t('landing.retentionNote') }))}</p>
          </div>
          <div class="row-wrap">
            <div class="lang-toggle" role="group" aria-label="Language">
              <button type="button" class="lang-btn" data-footer-lang="en" aria-pressed="${lang === 'en'}">EN</button>
              <button type="button" class="lang-btn" data-footer-lang="hi" aria-pressed="${lang === 'hi'}">हिन्दी</button>
              <button type="button" class="lang-btn" data-footer-lang="hinglish" aria-pressed="${lang === 'hinglish'}">Hinglish</button>
            </div>
            <button type="button" class="btn-text" id="footer-staff-link">${esc(t('landing.staffFooterLink'))}</button>
          </div>
        </footer>
      </section>
    </div>

    <div class="mobile-sticky-cta" id="mobile-sticky-cta">
      <button type="button" class="btn-primary btn-full" id="sticky-start-btn">${esc(t('landing.startCta'))}</button>
    </div>
  `;

  const startNormal = () => {
    const seenGuide = localStorage.getItem('onedoor_guide_seen') === '1';
    if (!seenGuide) navigate('/guide');
    else navigate('/checkin', { quickStart: false, fresh: true });
  };
  const startTalk = () => navigate('/checkin', { quickStart: true, fresh: true });

  container.querySelector('#hero-start-btn')?.addEventListener('click', startNormal);
  container.querySelector('#mid-start-btn')?.addEventListener('click', startNormal);
  container.querySelector('#final-start-btn')?.addEventListener('click', startNormal);
  container.querySelector('#sticky-start-btn')?.addEventListener('click', startNormal);
  container.querySelector('#hero-talk-btn')?.addEventListener('click', startTalk);
  container.querySelector('#final-urgent-btn')?.addEventListener('click', openUrgent);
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

  const hero = container.querySelector('#landing-hero');
  const sticky = container.querySelector('#mobile-sticky-cta');
  if (hero && sticky && 'IntersectionObserver' in window) {
    const obs = new IntersectionObserver((entries) => {
      sticky.classList.toggle('visible', !entries[0].isIntersecting);
    }, { threshold: 0.1 });
    obs.observe(hero);
  }
}
