const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const html = read('unsubscribe.html');
const TOKEN = 'aB3_-'.repeat(8) + 'xyz';

// Nodes start hidden exactly when the page's own markup hides them.
function boot({hash = '', status = 200} = {}) {
  const nodes = new Map(), calls = [];
  const node = selector => {
    if (!nodes.has(selector)) {
      const tag = html.match(new RegExp(`<[^>]*id="${selector.slice(1)}"[^>]*>`));
      assert.ok(tag, `${selector} is on the page`);
      nodes.set(selector, {hidden: /\shidden\b/.test(tag[0]), required: /\srequired\b/.test(tag[0]), value: '', textContent: '', handlers: {}, button: {disabled: false},
        addEventListener(type, fn) { this.handlers[type] = fn; }, querySelector() { return this.button; },
        get selectedOptions() { return [{textContent: {leo: 'Leo', none: 'No sign'}[this.value]}]; }});
    }
    return nodes.get(selector);
  };
  vm.runInNewContext(read('unsubscribe.js'), {location: {hash}, localStorage: {removeItem() {}}, AbortSignal,
    document: {querySelector: node},
    fetch: async (url, init) => { calls.push([url, JSON.parse(init.body)]); if (!status) throw new TypeError('offline'); return {ok: status === 200, status}; }});
  return {node, calls, submit: selector => node(selector).handlers.submit({preventDefault() {}})};
}

test('the private link opens the sign picker and saves a sign', async () => {
  const b = boot({hash: '#' + TOKEN});
  assert.deepEqual([b.node('#sign-form').hidden, b.node('#sign-help').hidden, b.node('#unsubscribe-email-row').hidden], [false, true, true]);
  b.node('#sign-choice').value = 'leo';
  await b.submit('#sign-form');
  assert.deepEqual(b.calls, [['/api/newsletter/sign', {token: TOKEN, sunSign: 'leo'}]]);
  assert.equal(b.node('#sign-status').textContent, 'Saved. Your next issue will be for Leo.');
  assert.equal(b.node('#sign-form').button.disabled, false);
});

test('"No sign" clears it, and nothing is chosen until the reader chooses', async () => {
  const b = boot({hash: '#' + TOKEN});
  b.node('#sign-choice').value = 'none';
  await b.submit('#sign-form');
  assert.deepEqual(b.calls[0][1], {token: TOKEN, sunSign: ''});
  assert.equal(b.node('#sign-status').textContent, 'Saved. Your next issue will not include a sign.');
  assert.match(html, /<select id="sign-choice" required[^>]*><option value="" disabled selected>/);
  assert.equal(html.match(/<option value="(?!none")\w+">/g).length, 12);
});

test('an old link says so, and an outage does not blame the link', async () => {
  const old = boot({hash: '#' + TOKEN, status: 400});
  old.node('#sign-choice').value = 'leo'; await old.submit('#sign-form');
  assert.equal(old.node('#sign-status').textContent, 'This link no longer works. Use the link in your latest issue.');
  for (const status of [500, 0]) {
    const down = boot({hash: '#' + TOKEN, status});
    down.node('#sign-choice').value = 'leo'; await down.submit('#sign-form');
    assert.equal(down.node('#sign-status').textContent, 'We could not save that. Please try again shortly.');
  }
});

test('with no link, or one cut short, only leaving by email is offered', async () => {
  for (const hash of ['', '#' + TOKEN.slice(0, 30)]) {
    const b = boot({hash});
    assert.deepEqual([b.node('#sign-form').hidden, b.node('#sign-help').hidden, b.node('#unsubscribe-email-row').hidden], [true, false, false]);
    b.node('#unsubscribe-email').value = ' reader@example.com ';
    await b.submit('#unsubscribe-form');
    assert.deepEqual(b.calls, [['/api/newsletter/unsubscribe', {email: 'reader@example.com'}]]);
    assert.match(b.node('#unsubscribe-status').textContent, /request is complete/);
  }
});

test('leaving by the private link sends the token', async () => {
  const b = boot({hash: '#' + TOKEN});
  await b.submit('#unsubscribe-form');
  assert.deepEqual(b.calls, [['/api/newsletter/unsubscribe', {token: TOKEN}]]);
  assert.equal(b.node('#sign-form').hidden, true, 'nothing left to set');
});

test('leaving by an old link never claims success, and offers the address instead', async () => {
  const b = boot({hash: '#' + TOKEN, status: 400});
  await b.submit('#unsubscribe-form');
  assert.equal(b.node('#unsubscribe-status').textContent, 'This link no longer works. Enter your email address to leave.');
  assert.deepEqual([b.node('#unsubscribe-form').hidden, b.node('#unsubscribe-email-row').hidden, b.node('#sign-form').hidden], [false, false, true]);
  b.node('#unsubscribe-email').value = 'reader@example.com';
  await b.submit('#unsubscribe-form');
  assert.deepEqual(b.calls[1][1], {email: 'reader@example.com'});
});

test('the privacy pages match what happens', () => {
  assert.doesNotMatch(read('privacy.html'), /own computer/);
  assert.match(read('privacy.html'), /written by Claude, an AI model made by Anthropic, and so is the newsletter/);
  assert.match(read('newsletter-privacy.html'), /IP address you confirmed from/);
  assert.match(read('server/mailpoet/ishtar-newsletter.php'), /'collect_subscriber_timezones\.enabled' => ''/);
  assert.equal(read('server/mailpoet/install.sh').match(/^server \{\n(?:.*\n)*?\}/gm).filter(block => !/^  access_log off;/m.test(block)).length, 0, 'the news site logs no visits: its links carry addresses');
});

test('the permission wording and its version agree everywhere', () => {
  const settings = read('server/ishtar/ishtar/settings.py');
  const [, version] = settings.match(/NEWSLETTER_CONSENT_VERSION = '([^']+)'/), [, text] = settings.match(/NEWSLETTER_CONSENT_TEXT = '([^']+)'/);
  assert.equal(version, '2026-12-21-v3');
  assert.ok(read('newsletter.js').includes(`consentVersion: '${version}'`));
  for (const page of ['charts', 'eastern', 'numerology']) assert.ok(read(`${page}/index.html`).includes(`<span>${text}</span>`), page);
});

test('no page still names Mailchimp', () => {
  for (const page of ['charts/index.html', 'eastern/index.html', 'numerology/index.html', 'privacy.html', 'newsletter-privacy.html', 'cookie-policy.html', 'unsubscribe.html', 'index.html', 'account/index.html', 'newsletter.js', 'account.js']) {
    assert.equal(/mailchimp|intuit\b/i.test(read(page)), false, page);
  }
});
