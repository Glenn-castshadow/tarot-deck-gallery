/* Today's horoscope on a zodiac sign page (/sky/signs/<sign>/): the same day file the home and sky
   pages read (docs/DAILY-HOROSCOPE.md). Visiting a sign page never changes the reader's chosen sign. */
(() => {
  'use strict';
  const root = document.querySelector('[data-sign-today]');
  if (!root) return;
  const sign = root.dataset.signToday;
  const date = root.querySelector('[data-sign-date]'), output = root.querySelector('[data-sign-reading]');
  let shown = '';

  async function render() {
    const now = new Date(), pad = n => String(n).padStart(2, '0');
    const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    if (day === shown) return;
    shown = day;
    date.textContent = new Intl.DateTimeFormat(undefined, {weekday: 'long', month: 'long', day: 'numeric'}).format(now);
    let text = '';
    try {
      const response = await fetch(`/sky/daily/${day}.json`, {signal: AbortSignal.timeout(5000)});
      const file = response.ok ? await response.json() : null;
      if (file?.day === day && typeof file.signs?.[sign] === 'string') text = file.signs[sign].trim();
    } catch { /* offline, slow or not published: the note below points to the sky page */ }
    if (day !== shown) return;
    root.classList.toggle('is-missing', !text);
    output.replaceChildren(...(text ? text.split(/\n\s*\n/) : ['Today’s reading is on the sky page.']).map(paragraph => {
      const p = document.createElement('p');
      p.textContent = paragraph;
      return p;
    }));
  }
  // A tab left open overnight moves to the new day when the reader comes back to it.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  render();
})();
