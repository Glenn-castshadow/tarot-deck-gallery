const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

// The hub's horoscope block (hub.js) against a stubbed page: no browser, no network.
const NAMES = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const pad = n => String(n).padStart(2, '0');
const now = new Date(), DAY = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const settle = () => new Promise(resolve => setImmediate(resolve));

function mount({fetch, stored = null} = {}) {
  const node = () => {
    const kids = new Map();
    return {innerHTML: '', textContent: '', value: '', href: '', listeners: {},
      addEventListener(name, callback) { this.listeners[name] = callback; },
      querySelector(selector) { if (!kids.has(selector)) kids.set(selector, node()); return kids.get(selector); }};
  };
  const horoscope = node(), today = node();
  const store = new Map(stored === null ? [] : [['ishtar-sun-sign-v1', String(stored)]]);
  const requested = [];
  const context = vm.createContext({Date, Intl, AbortController, setTimeout, clearTimeout,
    fetch: (url, init) => { requested.push(url); return fetch(url, init); },
    document: {querySelector: selector => ({'#hub-horoscope': horoscope, '#hub-today': today}[selector] || null)},
    SiteShell: {mark: () => '', PATH_MARKS: {}, NAV: []},
    IshtarShare: {button: ({path}) => `share ${path}`},
    BirthLore: {zodiacSigns: NAMES.map(name => ({name, symbol: '*'})), moonNames: [], birthdayParts: () => null, zodiacFor: () => null},
    IshtarStorage: {getItem: key => store.has(key) ? store.get(key) : null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key)},
    BirthProfile: {subscribe: callback => callback(null)}});
  vm.runInContext(fs.readFileSync(require.resolve('../hub.js'), 'utf8'), context);
  return {reading: horoscope.querySelector('.hub-horoscope-reading'), title: horoscope.querySelector('#hub-horoscope-title'),
    select: horoscope.querySelector('#hub-sign'), sky: horoscope.querySelector('[data-hub-sky]'), share: horoscope.querySelector('[data-hub-share]'), requested,
    pick(value) { horoscope.listeners.change({target: {id: 'hub-sign', value: String(value)}}); }};
}
const ok = signs => async () => ({ok: true, json: async () => ({day: DAY, signs})});

test('the hub shows the stored sign\'s reading as escaped paragraphs and links to that sign on the sky page', async () => {
  const page = mount({stored: 8, fetch: ok({sagittarius: '<b>x</b> & "y"\n\n<img src=x onerror=alert(1)>'})});
  assert.equal(page.reading.innerHTML, '', 'drew a note before the fetch settled');
  await settle();
  assert.deepEqual(page.requested, [`/sky/daily/${DAY}.json`]);
  assert.equal(page.reading.innerHTML, '<p>&lt;b&gt;x&lt;/b&gt; &amp; &quot;y&quot;</p><p>&lt;img src=x onerror=alert(1)&gt;</p>');
  assert.equal(page.title.textContent, '* Sagittarius');
  assert.equal(page.select.value, '8');
  assert.equal(page.sky.href, '/sky/?sign=sagittarius#daily-horoscope');
  assert.equal(page.share.innerHTML, 'share /sky/signs/sagittarius/');
});

test('with no sign the hub invites a choice, and choosing one shows its reading without a second request', async () => {
  const page = mount({fetch: ok({leo: 'A steady day for you.'})});
  await settle();
  assert.match(page.reading.innerHTML, /Pick your sign to read today’s horoscope/);
  assert.equal(page.title.textContent, 'Choose your sign');
  page.pick(4);
  assert.equal(page.reading.innerHTML, '<p>A steady day for you.</p>');
  assert.equal(page.requested.length, 1);
});

test('a missing, malformed, wrong-day or failed day file leaves a link to the sky page, never an error or a blank', async () => {
  const cases = {
    'a 404': async () => ({ok: false}),
    'bad JSON': async () => ({ok: true, json: async () => { throw new SyntaxError('bad'); }}),
    'another day': async () => ({ok: true, json: async () => ({day: '2001-01-01', signs: {sagittarius: 'Old.'}})}),
    'no signs object': async () => ({ok: true, json: async () => ({day: DAY, signs: 'x'})}),
    'the sign missing': ok({leo: 'Leo only.'}),
    'an empty reading': ok({sagittarius: '   '}),
    'a network failure': async () => { throw new Error('offline'); }
  };
  for (const [name, fetch] of Object.entries(cases)) {
    const page = mount({stored: 8, fetch});
    await settle(); await settle();
    assert.equal(page.reading.innerHTML, '<p class="hub-horoscope-note">Today’s reading is on the sky page.</p>', name);
  }
});
