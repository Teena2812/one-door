// Stage 0: First-time guide (max 3 skippable cards: Tell us once / Meet your person / Follow your case)
import { t } from '../locales/index.js';
import { doorSvg, esc } from '../ui/components.js';

export function renderGuide(container, { navigate, openHowModal }) {
  let cardIdx = 0;
  const cards = t('guide.cards') || [];

  function draw() {
    const card = cards[cardIdx] || cards[0];
    const isLast = cardIdx >= cards.length - 1;

    container.innerHTML = `
      <div class="checkin-shell screen-enter">
        <div class="checkin-nav">
          <span class="pill pill-neutral">${esc(t('guide.eyebrow'))} (${cardIdx + 1}/${cards.length})</span>
          <button type="button" class="btn-text" id="guide-skip">${esc(t('guide.skipAll'))}</button>
        </div>

        <div class="card-raised stack-16" style="padding:28px;">
          <div>${doorSvg(true)}</div>
          <h1 class="student-heading" style="font-size:28px;line-height:36px;" tabindex="-1">${esc(card.title)}</h1>
          <p class="muted" style="font-size:17px;line-height:26px;">${esc(card.body)}</p>

          <div class="row-wrap" style="gap:6px;" aria-hidden="true">
            ${cards.map((_, i) => `
              <span style="height:6px;width:${i === cardIdx ? '24px' : '8px'};border-radius:999px;background:${i === cardIdx ? 'var(--accent)' : 'var(--border)'};transition:width 150ms var(--ease);"></span>
            `).join('')}
          </div>

          <div class="stack-8" style="margin-top:8px;">
            <button type="button" class="btn-primary btn-full" id="guide-next">
              ${esc(isLast ? t('guide.startNow') : t('guide.nextCard'))}
            </button>
            <button type="button" class="btn-quiet btn-full" id="guide-how">${esc(t('nav.howThisWorks'))}</button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#guide-skip')?.addEventListener('click', finish);
    container.querySelector('#guide-how')?.addEventListener('click', openHowModal);
    container.querySelector('#guide-next')?.addEventListener('click', () => {
      if (isLast) return finish();
      cardIdx += 1;
      draw();
    });
  }

  function finish() {
    try { localStorage.setItem('onedoor_guide_seen', '1'); } catch { /* ignore */ }
    navigate('/checkin', { quickStart: false, fresh: true });
  }

  draw();
}
