// Every button in mobile-sections.js's RESULTS table, and the place its reading appears, must still exist.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('the buttons and result places in the RESULTS table exist in the pages or their scripts', () => {
  const source = read('mobile-sections.js');
  const rows = new Function(`return ${source.match(/const RESULTS = (\[[\s\S]*?\n  \]);/)[1]}`)();
  assert.ok(rows.length > 10);
  const pages = fs.readdirSync(root).filter(name => fs.existsSync(path.join(root, name, 'index.html'))).map(name => `${name}/index.html`);
  const markup = [...fs.readdirSync(root).filter(name => name.endsWith('.js') && name !== 'mobile-sections.js'), ...pages].map(read).join('\n');
  for (const selector of rows.flat()) {
    for (const [, kind, name] of selector.matchAll(/([#.]|\[)([a-z][\w-]*)/g)) {
      if (kind === '[' && !name.startsWith('data-')) continue;
      const found = kind === '#' ? markup.includes(`id="${name}"`) : kind === '.' ? new RegExp(`class="[^"]*\\b${name}\\b`).test(markup) : markup.includes(name);
      assert.ok(found, `${selector}: nothing on the site has ${kind}${name}`);
    }
  }
});
