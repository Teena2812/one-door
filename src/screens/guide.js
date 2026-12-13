// First-time Guide (ONE clean screen showing 3 arch-card promises side-by-side + Escape/Close)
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
        <button type="button" class="btn-quiet" id="guide-close" aria-label="${esc(t('guide.closeBtn'))}">× ${esc(t('guide.closeBtn'))}</button>
      </div>

      <div class="grid-3 card-enter" style="margin-bottom:28px;" role="region" aria-label="${esc(t('guide.title'))}">
        ${cards.map((card, idx) => `
          <article class="arch-card card-hover stack-12">
            <div class="row-between">
              <span class="step-num">${idx + 1}</span>
              ${idx === cards.length - 1 ? doorSvg(true, 'door-svg') : ''}
            </div>
            <h2 class="student-heading" style="font-size:22px;line-height:30px;">${esc(card.title)}</h2>
            <p class="small muted">${esc(card.body)}</p>
          </article>
        `).join('')}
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
