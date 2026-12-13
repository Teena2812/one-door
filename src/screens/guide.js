// First-time Guide (1 screen, 3 staggered arch cards with connecting teal line drawing between them)
import { t } from '../locales/index.js';
import { doorSvg, esc } from '../ui/components.js';

export function renderGuide(container, { navigate, openHowModal }) {
  const cards = t('guide.cards') || [];

  function finish() {
    document.removeEventListener('keydown', onEsc);
    try { localStorage.setItem('onedoor_guide_seen', '1'); } catch { /* ignore */ }
    navigate('/checkin', { quickStart: false, fresh: true });
  }

  function closeToLanding() {
    document.removeEventListener('keydown', onEsc);
    navigate('/');
  }

  function onEsc(e) {
    if (e.key === 'Escape') closeToLanding();
  }
  document.removeEventListener('keydown', window.__odGuideEsc);
  window.__odGuideEsc = onEsc;
  document.addEventListener('keydown', onEsc);

  container.innerHTML = `
    <div class="band-inner" style="max-width:960px;padding-top:32px;">
      <div class="row-between" style="margin-bottom:20px;">
        <div>
          <p class="eyebrow">${esc(t('guide.eyebrow'))}</p>
          <h1 class="student-heading" tabindex="-1">${esc(t('guide.title'))}</h1>
          <p class="muted" style="margin-top:6px;">${esc(t('guide.subtitle'))}</p>
        </div>
        <button type="button" class="btn-quiet" style="min-height:44px;" id="guide-close" aria-label="${esc(t('guide.closeBtn'))}">× ${esc(t('guide.closeBtn'))}</button>
      </div>

      <!-- Connecting line drawing smoothly across the 3 guide cards -->
      <div style="position:relative;margin-bottom:28px;">
        <svg class="story-doors-svg" style="height:18px;margin-bottom:10px;" viewBox="0 0 900 18" preserveAspectRatio="none" aria-hidden="true">
          <path class="story-path" d="M150 9 L750 9" stroke-dasharray="620"/>
          <circle cx="150" cy="9" r="4" fill="var(--accent)"/>
          <circle cx="450" cy="9" r="4" fill="var(--accent)"/>
          <circle cx="750" cy="9" r="4" fill="var(--accent)"/>
        </svg>

        <div class="grid-3" role="region" aria-label="${esc(t('guide.title'))}">
          ${cards.map((card, idx) => `
            <article class="arch-card card-hover stack-12 stagger-item stagger-${idx + 1}">
              <div class="row-between">
                <span class="step-num">${idx + 1}</span>
                ${idx === cards.length - 1 ? doorSvg(true) : ''}
              </div>
              <h2 class="student-heading" style="font-size:22px;line-height:30px;">${esc(card.title)}</h2>
              <p class="small muted">${esc(card.body)}</p>
            </article>
          `).join('')}
        </div>
      </div>

      <div class="row-wrap">
        <button type="button" class="btn-primary" id="guide-start">${esc(t('guide.startNow'))}</button>
        <button type="button" class="btn-secondary" id="guide-how">${esc(t('nav.howThisWorks'))}</button>
      </div>
    </div>
  `;

  container.querySelector('#guide-start')?.addEventListener('click', finish);
  container.querySelector('#guide-close')?.addEventListener('click', closeToLanding);
  container.querySelector('#guide-how')?.addEventListener('click', openHowModal);
}
