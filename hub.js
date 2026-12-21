/* The hub: today's horoscope, the "today" strip and the category cards. Reads the shared birth profile for a
   Sun sign when one is stored, and nothing else -- the hub loads no room module. */
(() => {
  'use strict';
  const {zodiacSigns, moonNames, birthdayParts, zodiacFor} = BirthLore;

  const {mark, PATH_MARKS} = SiteShell;

  // The paths read as a constellation: each mark is a star, joined to the next by a dotted line.
  const cards = document.querySelector('#hub-cards');
  if (cards) cards.innerHTML = '<h2 class="hub-paths-title">Where would you like to begin?</h2><div class="hub-paths">' +
    SiteShell.NAV.filter(entry => entry.key !== 'hub').map(entry =>
      `<a class="hub-path" href="${entry.href}"><span class="hub-path-mark">${mark(PATH_MARKS[entry.key], 'hub-path-icon')}</span><span class="hub-path-text"><strong>${entry.label}</strong><span>${entry.blurb}</span></span>${mark('arrow-right', 'hub-path-go')}</a>`).join('') +
    '</div>';

  const today = document.querySelector('#hub-today');
  if (!today) return;

  function moonNow() {
    try { return moonNames[Math.round(Astronomy.MoonPhase(new Date()) / 45) % 8]; }
    catch { return null; }
  }
  const signKey = 'ishtar-sun-sign-v1';
  let latest = null;
  function pickedSign() {
    const index = Number(IshtarStorage.getItem(signKey) ?? -1);
    return Number.isInteger(index) && index >= 0 && index < 12 ? zodiacSigns[index] : null;
  }
  function sunSign(state) {
    if (!state) return null;
    if (state.natal?.status === 'ready') return zodiacSigns[state.natal.points[0].index];
    const parts = birthdayParts(state.profile?.birthday);
    return parts ? zodiacFor(parts) : null;
  }

  // Today's horoscope, read on the hub itself. The text is the day's file the sky page also uses
  // (docs/DAILY-HOROSCOPE.md); undefined while it loads, null when there is none.
  const horoscope = document.querySelector('#hub-horoscope');
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  let readings;
  if (horoscope) {
    const now = new Date(), pad = n => String(n).padStart(2, '0');
    const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    horoscope.innerHTML = `<p class="section-kicker">Your daily horoscope · ${esc(new Intl.DateTimeFormat(undefined, {weekday: 'long', month: 'long', day: 'numeric'}).format(now))}</p>
      <div class="hub-horoscope-head"><h2 id="hub-horoscope-title"></h2><label class="sr-only" for="hub-sign">Your Sun sign</label><select id="hub-sign"><option value="">Choose your sign</option>${zodiacSigns.map((z, i) => `<option value="${i}">${z.symbol} ${z.name}</option>`).join('')}</select></div>
      <div class="hub-horoscope-reading" aria-live="polite"></div>
      <p class="hub-horoscope-links"><a data-hub-sky href="/sky/#daily-horoscope">More on today's sky →</a><a href="/charts/#birthday-room">Your birth chart →</a><span data-hub-share></span></p>`;
    horoscope.addEventListener('change', event => {
      if (event.target.id !== 'hub-sign') return;
      if (event.target.value === '') IshtarStorage.removeItem(signKey); else IshtarStorage.setItem(signKey, event.target.value);
      renderHoroscope();
    });
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const abort = setTimeout(() => controller && controller.abort(), 2000);
    fetch(`/sky/daily/${day}.json`, controller ? {signal: controller.signal} : undefined)
      .then(res => res.ok ? res.json() : null)
      .then(json => { readings = json && json.day === day && json.signs && typeof json.signs === 'object' ? json.signs : null; })
      .catch(() => { readings = null; })
      .then(() => { clearTimeout(abort); renderHoroscope(); });
  }
  // A sign picked here or on the sky page wins over the birth profile, as it does on the sky page.
  function renderHoroscope() {
    if (!horoscope) return;
    const sign = pickedSign() || sunSign(latest);
    const key = sign ? sign.name.toLowerCase() : '';
    const text = sign && readings && typeof readings[key] === 'string' ? readings[key].trim() : '';
    horoscope.querySelector('#hub-horoscope-title').textContent = sign ? `${sign.symbol} ${sign.name}` : 'Choose your sign';
    horoscope.querySelector('#hub-sign').value = sign ? String(zodiacSigns.indexOf(sign)) : '';
    horoscope.querySelector('[data-hub-sky]').href = sign ? `/sky/?sign=${key}#daily-horoscope` : '/sky/#daily-horoscope';
    horoscope.querySelector('[data-hub-share]').innerHTML = text
      ? IshtarShare.button({path: `/sky/signs/${key}/`, text: `Today’s horoscope for ${sign.name}`, label: 'Share this horoscope'}) : '';
    horoscope.querySelector('.hub-horoscope-reading').innerHTML = text ? text.split(/\n\s*\n/).map(p => `<p>${esc(p)}</p>`).join('')
      : sign && readings === undefined ? ''
      : `<p class="hub-horoscope-note">${sign ? 'Today’s reading is on the sky page.' : 'Pick your sign to read today’s horoscope. No birth details needed.'}</p>`;
  }

  function render(state) {
    latest = state;
    const moon = moonNow();
    today.innerHTML = `${moon ? `<p class="hub-today-item"><span class="section-kicker">The Moon tonight</span><strong>${moon}</strong><small>Calculated in your browser. <a href="/sky/#sky-calendar">Today's sky ↗</a></small></p>` : ''}
      <p class="hub-today-item"><span class="section-kicker">Today's card</span><strong>One card, once a day</strong><small>The same card until tomorrow. <a href="/tarot/#tarot-readings">Draw today's card ↗</a></small></p>
      <p class="hub-today-item"><span class="section-kicker">Today's crystal</span><strong>One stone for everyone</strong><small>A new stone at midnight. <a href="/crystals/#crystal-day">See today's crystal ↗</a></small></p>`;
    renderHoroscope();
  }
  BirthProfile.subscribe(render);
})();
