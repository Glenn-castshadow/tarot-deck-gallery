// The "Show more" lists in mobile-sections.js, run against a minimal stand-in for the page.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');

let focused = null;
function element() {
  const classes = new Set(), listeners = {};
  return {
    children: [], hidden: false, dataset: {}, parentElement: null,
    classList: {add: c => classes.add(c), contains: c => classes.has(c), toggle: (c, on) => { if (on) classes.add(c); else classes.delete(c); }},
    addEventListener: (type, fn) => { listeners[type] = fn; }, click() { listeners.click(); },
    setAttribute() {}, append() {}, matches: () => true, focus() { focused = this; }, after(el) { this.next = el; },
  };
}
function load() {
  const none = {querySelector: () => null, querySelectorAll: () => [], addEventListener() {}};
  const window = {addEventListener() {}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'mobile-sections.js'), 'utf8'), {
    window, location: {hash: ''}, matchMedia: () => ({matches: true, addEventListener() {}}), requestAnimationFrame() {},
    MutationObserver: class { observe() {} disconnect() {} }, get MobileSections() { return window.MobileSections; },
    document: {...none, readyState: 'complete', body: element(), documentElement: element(), activeElement: null, createElement: element},
  });
  return window.MobileSections;
}
function grid(count) {
  const g = element();
  g.fill = n => { g.children = Array.from({length: n}, () => Object.assign(element(), {parentElement: g})); };
  g.fill(count);
  g.shown = () => g.children.filter(item => !item.classList.contains('is-later')).length;
  return g;
}

test('a long list shows its first items, then the rest in batches, moving focus to the first new one', () => {
  const sections = load(), g = grid(100);
  sections.showFirst(g, 12, 30);
  const button = g.next;
  assert.equal(g.shown(), 12);
  assert.match(button.innerHTML, /Show 30 more .*12 of 100 shown/);
  button.click();
  assert.equal(g.shown(), 42);
  assert.equal(focused, g.children[12]);
  button.click();
  assert.equal(g.shown(), 72);
  assert.match(button.innerHTML, /Show 28 more/);
  button.click();
  assert.equal(g.shown(), 100);
  assert.equal(button.hidden, true);
});

test('a short remainder joins the last batch', () => {
  const sections = load(), g = grid(32);
  sections.showFirst(g, 6, 12);
  g.next.click();
  assert.match(g.next.innerHTML, /Show 14 more/);
  g.next.click();
  assert.equal(g.shown(), 32);
});

test('a redraw starts again at the first items, and a list that fits has no button', () => {
  const sections = load(), g = grid(100);
  sections.showFirst(g, 12, 30);
  const button = g.next;
  button.click();
  g.fill(9);
  sections.showFirst(g, 12, 30);
  assert.equal(g.next, button, 'one button per list');
  assert.equal(button.hidden, true);
  assert.equal(g.shown(), 9);
  g.fill(0);
  sections.showFirst(g, 12, 30);
  assert.equal(button.hidden, true);
  g.fill(50);
  sections.showFirst(g, 12, 30);
  assert.equal(button.hidden, false);
  assert.equal(g.shown(), 12);
});

test('showItem opens the list as far as an item that is still hidden', () => {
  const sections = load(), g = grid(79);
  sections.showFirst(g, 12, 30);
  sections.showItem(g.children[5]);
  assert.equal(g.shown(), 12);
  sections.showItem(g.children[60]);
  assert.equal(g.shown(), 61);
  sections.showItem(null);
});
