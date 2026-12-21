const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');

function load(navigator) {
  const prompts = [];
  const window = {prompt: (...args) => prompts.push(args)};
  const document = {title: 'Page title', body: {append() {}}, addEventListener() {}, querySelectorAll: () => [],
    createElement: () => ({setAttribute() {}})};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'share.js'), 'utf8'),
    {window, document, navigator, URL, location: {origin: 'https://ishtarinsights.com', pathname: '/tarot/cards/the-fool/'}});
  return {...window.IshtarShare, prompts};
}
const failing = name => async () => { throw Object.assign(new Error(name), {name}); };

test('the share menu gets the text and a full link, and nothing is copied', async () => {
  const sent = [];
  const {share} = load({share: async data => { sent.push({...data}); }, clipboard: {writeText: failing('unused')}});
  assert.equal(await share('/sky/signs/leo/', 'Leo today'), '');
  assert.deepEqual(sent, [{title: 'Leo today', text: 'Leo today', url: 'https://ishtarinsights.com/sky/signs/leo/'}]);
});

test('closing the share menu copies nothing; a menu that fails falls back to copying', async () => {
  const copied = [];
  const clipboard = {writeText: async text => { copied.push(text); }};
  assert.equal(await load({share: failing('AbortError'), clipboard}).share('/', 'x'), '');
  assert.equal(copied.length, 0);
  assert.equal(await load({share: failing('NotAllowedError'), clipboard}).share('/', 'x'), 'Link copied');
  assert.deepEqual(copied, ['x\nhttps://ishtarinsights.com/']);
});

test('without a share menu the link is copied, or shown when copying is refused', async () => {
  const copied = [];
  assert.equal(await load({clipboard: {writeText: async text => { copied.push(text); }}}).share('/crystals/jade/', ''), 'Link copied');
  assert.deepEqual(copied, ['https://ishtarinsights.com/crystals/jade/']);
  assert.equal(await load({clipboard: {writeText: async text => { copied.push(text); }}}).share('', ''), 'Link copied');
  assert.equal(copied[1], 'https://ishtarinsights.com/tarot/cards/the-fool/');
  const refused = load({clipboard: {writeText: failing('NotAllowedError')}});
  assert.equal(await refused.share('/crystals/jade/', ''), '');
  assert.equal(refused.prompts[0][1], 'https://ishtarinsights.com/crystals/jade/');
});

test('button text is escaped', () => {
  assert.match(load({}).button({path: '/x/', text: '"><b>'}), /data-share-text="&quot;&gt;&lt;b&gt;"/);
});
