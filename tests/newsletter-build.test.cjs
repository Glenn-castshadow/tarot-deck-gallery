const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const B = require('../tools/build_newsletter.cjs');

const KEYS = B.SIGNS.map(s => s.key);
const reading = key => `This is the ${key} week, plainly said. The Sun opens the week in your sign and asks for patience.\n\nOn Wednesday the ${key} day arrives. Keep it small.`;

// A week file as the writer and the proofreader leave it: every block passed, sha current.
function makeWeek(change = () => {}) {
  const week = {week: '2026-09-21', generated: 'x', model: 'opus',
    overview: 'The week builds slowly and then opens. The Sun is in Virgo as Monday opens.\n\nOn Saturday the Full moon arrives. Keep one task in view.',
    signs: Object.fromEntries(KEYS.map(k => [k, reading(k)])),
    subjects: ['Start the week tidy and let the middle soften', 'A second candidate subject line here', 'A third candidate subject line here'],
    preview: 'A waxing Moon for most of the week, then a Full moon on Saturday.'};
  change(week);
  const blocks = {overview: week.overview, subjects: JSON.stringify({subjects: week.subjects, preview: week.preview}), ...week.signs};
  week.proof = {model: 'sonnet', checked: 'x', blocks: Object.fromEntries(Object.entries(blocks).map(([k, t]) => [k, {verdict: 'pass', reason: '', edited: false, sha: B.sha(t)}]))};
  return week;
}
const issue = week => { const fit = B.fitBlocks(week); return B.buildIssue(fit, B.headline(fit)); };
const CODE = '[ishtar:sign_2026_09_21]';
// Every piece of HTML in the issue, for the rules that hold for all of them.
const everything = week => { const i = issue(week); return [i.frame, ...KEYS.map(k => i.signs[k].html), i.none.html].join('\n'); };

test('only blocks with a current pass are fit to send', () => {
  const week = makeWeek();
  week.proof.blocks.leo.verdict = 'fail';               // failed
  week.signs.virgo += ' Edited after proofing.';        // text changed since it was judged
  delete week.proof.blocks.libra;                       // never judged
  delete week.signs.pisces;                             // never written
  const fit = B.fitBlocks(week);
  assert.deepEqual(fit.missing, ['leo', 'virgo', 'libra', 'pisces']);
  assert.equal(Object.keys(fit.signs).length, 8);
  assert.equal(fit.overview, week.overview);
  week.preview += '!';                                  // the subjects block is one text: subjects and preview together
  assert.deepEqual([B.fitBlocks(week).subjects, B.fitBlocks(week).preview], [[], '']);
});

test('the issue holds the shared frame, twelve signs and the no-sign panel, each apart', () => {
  const i = issue(makeWeek());
  assert.equal(i.week, '2026-09-21');
  assert.deepEqual(Object.keys(i.signs), KEYS);
  assert.equal(i.frame.split(CODE).length, 2, 'one place for the sign');
  assert.ok(i.frame.includes('The week builds slowly') && i.frame.includes(`${B.ASSETS}/masthead.jpg`) && i.frame.includes(`${B.ASSETS}/moon-arc.jpg`));
  for (const key of KEYS) {
    assert.ok(i.signs[key].html.includes(`the ${key} week, plainly said`) && i.signs[key].text.includes(`the ${key} week, plainly said`));
    assert.ok(i.signs[key].html.includes(`${B.ASSETS}/signs/${key}.jpg`) && i.signs[key].html.includes(`${B.ASSETS}/glyphs/${key}.png`));
    assert.match(i.signs[key].html, /^<table[^]*<\/table>$/, 'a whole table, since the frame gives it one cell');
    assert.equal(/<[a-z]/i.test(i.signs[key].text), false, 'the plain half is plain');
    assert.ok(i.signs[key].text.includes(`the ${key} week, plainly said. The Sun opens the week in your sign and asks for patience.\n\nOn Wednesday`), 'paragraphs survive in the plain half');
    for (const other of KEYS) if (other !== key) assert.equal((i.signs[key].html + i.signs[key].text).includes(`the ${other} week`), false, `${other} leaked into ${key}`);
    assert.equal(i.frame.includes(`the ${key} week`), false);
  }
  assert.match(i.none.html, /Tell us your sign/);
  assert.ok(i.none.html.includes('href="[ishtar:settings]"') && i.none.text.includes('[ishtar:settings]'));
});

test('model text cannot speak MailPoet\'s code language', () => {
  const i = issue(makeWeek(w => {
    w.signs.aries = 'Calm [link:subscription_unsubscribe_url] week, plainly said <script>x</script>.\n\nNext.';
    w.overview = `It builds ${CODE} slowly. The Sun is in Virgo.`;
    w.subjects[0] = 'A [subscriber:email] week'; w.preview = 'A [x:y] Moon.';
  }));
  const all = JSON.stringify(i).replaceAll(CODE, '').replaceAll('[ishtar:settings]', '');
  assert.equal(/\[\w+:/.test(all), false);
  assert.equal(i.frame.split(CODE).length, 2, 'the overview cannot add a second place for the sign');
  assert.equal(/<script/i.test(i.signs.aries.html), false);
  assert.deepEqual([i.subject, i.preview], ['A subscriber:email week', 'A x:y Moon.']);
});

test('no Mailchimp code survives', () => assert.equal(/\*\||\|\*|mailchimp/i.test(JSON.stringify(issue(makeWeek()))), false));

test('the opening sentence is pulled out as a quote and the paragraph break survives', () => {
  const q = B.pullQuote('The first sentence is long enough. Second one. Third.\n\nNext paragraph.');
  assert.deepEqual(q, {quote: 'The first sentence is long enough.', rest: 'Second one. Third.\n\nNext paragraph.'});
  assert.deepEqual(B.pullQuote('Only one sentence is in here. \n\nNext paragraph.'), {quote: '', rest: 'Only one sentence is in here.\n\nNext paragraph.'});
  const section = B.signSection(B.SIGNS[0], 'The first sentence is long enough. Second one.\n\nNext paragraph.');
  assert.equal((section.match(/<p style="margin:0 0 16px/g) || []).length, 2);
});

test('mail apps cannot turn a date into a blue calendar link', () => {
  const i = issue(makeWeek(week => {
    week.overview = `Rest on 2 January. ${week.overview} Then March 3rd is lighter.`;
    week.signs.aries += ' Plan for 2 January, then March 3rd.';
  }));
  for (const html of [i.frame, i.signs.aries.html]) {
    assert.equal(/\d (?:January|September)|March \d/.test(html), false);
    const shown = html.replaceAll('&zwnj;', '');
    assert.ok(shown.includes('2 January') && shown.includes('March 3rd'), 'it reads the same');
  }
  assert.ok(i.frame.replaceAll('&zwnj;', '').includes('Week of 21 September'));
  assert.ok(i.signs.aries.text.includes('2 January'), 'the plain half is left alone');
});

test('reader text is escaped', () => {
  const html = everything(makeWeek(w => { w.signs.aries = 'Less < more & "quoted". A second sentence follows here.\n\nNext.'; w.subjects[0] = 'Fish & chips <week>'; }));
  assert.ok(html.includes('Less &lt; more &amp; &quot;quoted&quot;.'));
  assert.ok(html.includes('Fish &amp; chips &lt;week&gt;'));
  assert.equal(html.includes('<week>'), false);
});

test('the HTML keeps to what mail clients render', () => {
  const html = everything(makeWeek());
  assert.equal(/url\(/i.test(html), false, 'no CSS background images (Outlook on Windows does not show them)');
  // The one background-image allowed is the same-colour gradient that locks a solid colour (next test).
  for (const image of html.match(/background-image:[^;"]*/g) || []) assert.match(image, /^background-image:linear-gradient\((#[0-9a-f]{6}),\1\)$/, image);
  assert.equal(/\.webp|<svg/i.test(html), false, 'no WebP, no SVG');
  assert.equal(/<(?:style|script)\b/i.test(html), false, 'styles are inline; no scripts');
  const imgs = html.match(/<img\b[^>]*>/g);
  assert.equal(imgs.length, 2 + 12 * 2);                 // masthead, moon arc, and a banner and a glyph per sign
  for (const img of imgs) {
    assert.match(img, /\salt="/, img); assert.match(img, /\swidth="\d+"/, img);
    assert.match(img, /src="https:\/\/ishtarinsights\.com\/assets\/newsletter\/[a-z\/-]+\.(?:jpg|png)"/, img);
  }
  for (const cell of html.match(/<td\b[^>]*padding[-:][^>]*>/g)) assert.match(cell, /background:#[0-9a-f]{6}/, `a padded cell with no colour of its own: ${cell.slice(0, 80)}`);
});

test('a full issue of the longest readings stays under the Gmail clipping limit', () => {
  const long = Array.from({length: 2}, () => Array.from({length: 115}, (_, i) => `word${i}`).join(' ') + '.').join('\n\n');   // 230 words
  const i = issue(makeWeek(w => { for (const k of KEYS) w.signs[k] = `Opening sentence for ${k}. ${long}`; }));
  const bytes = Buffer.byteLength(i.frame) + Math.max(...KEYS.map(k => Buffer.byteLength(i.signs[k].html)));
  assert.ok(bytes < 30 * 1024, `${bytes} bytes for one reader`);
});

test('without fit subjects the subject is the dated one and the preview comes from the overview', () => {
  const week = makeWeek(); week.proof.blocks.subjects.verdict = 'fail';
  assert.deepEqual(B.headline(B.fitBlocks(week)), {subject: 'Your week ahead: 21 September', preview: 'The week builds slowly and then opens.'});
  assert.equal(B.headline(B.fitBlocks(makeWeek()), 2).subject, 'A second candidate subject line here');
  const long = B.headline(B.fitBlocks(makeWeek(w => { w.subjects = []; w.overview = `${'Long '.repeat(40)}sentence.\n\nNext.`; })));
  assert.ok(long.preview.length <= 110 && long.preview.endsWith('...'));
});

function inTemp(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'newsletter-build-'));
  try { return run(path.join(dir, 'in'), path.join(dir, 'out')); } finally { fs.rmSync(dir, {recursive: true}); }
}
const write = (dir, week) => { fs.mkdirSync(dir, {recursive: true}); fs.writeFileSync(path.join(dir, `${week.week}.json`), JSON.stringify(week)); };

test('main writes the issue, a checksum that matches it, and a preview', () => inTemp((src, out) => {
  write(src, makeWeek());
  assert.equal(B.main(['--week', '2026-09-21', '--in', src, '--out', out]), 0);
  const dir = path.join(out, '2026-09-21');
  const text = fs.readFileSync(path.join(dir, 'issue.json'), 'utf8');
  assert.equal(fs.readFileSync(path.join(dir, 'issue.json.sha256'), 'utf8').trim(), B.sha(text));
  assert.equal(JSON.parse(text).subject, 'Start the week tidy and let the middle soften');
  assert.equal(fs.existsSync(path.join(dir, 'issue.html')), false);
  const preview = fs.readFileSync(path.join(dir, 'preview.html'), 'utf8');
  assert.equal(preview.includes('[ishtar:'), false, 'the preview shows what a reader gets, with no codes');
  assert.ok(preview.includes('the pisces week, plainly said') && preview.includes('Tell us your sign') && preview.includes('Unsubscribe'));
  assert.ok(preview.includes('assets/newsletter/signs/aries.jpg') && !preview.includes('https://ishtarinsights.com/assets/newsletter'));
}));

test('the issue is dated by --week, and a file that says another week is refused', () => inTemp((src, out) => {
  const wrong = makeWeek(w => { w.week = '2026-09-28'; });
  fs.mkdirSync(src, {recursive: true}); fs.writeFileSync(path.join(src, '2026-09-21.json'), JSON.stringify(wrong));
  assert.equal(B.main(['--week', '2026-09-21', '--in', src, '--out', out]), 1);
  assert.equal(fs.existsSync(path.join(out, '2026-09-21')), false);
  fs.writeFileSync(path.join(src, '2026-09-21.json'), '{not json');
  assert.equal(B.main(['--week', '2026-09-21', '--in', src, '--out', out]), 1);
  assert.equal(B.fitBlocks({...makeWeek(), week: undefined}, '2026-09-21').week, '2026-09-21');
}));

test('exit codes: 1 no file or not a Monday, 4 no overview, 5 a missing sign', () => inTemp((src, out) => {
  assert.equal(B.main(['--week', '2026-09-21', '--in', src, '--out', out]), 1);
  assert.equal(B.main(['--week', '2026-09-22', '--in', src, '--out', out]), 1);
  const noOverview = makeWeek(); noOverview.proof.blocks.overview.verdict = 'fail'; write(src, noOverview);
  assert.equal(B.main(['--week', '2026-09-21', '--in', src, '--out', out]), 4);
  const oneDown = makeWeek(); delete oneDown.signs.gemini; write(src, oneDown);
  assert.equal(B.main(['--week', '2026-09-21', '--in', src, '--out', out]), 5);
  assert.equal(fs.existsSync(path.join(out, '2026-09-21')), false, 'nothing is written when the build stops');
  assert.throws(() => B.parseArgs(['--allow-missing']), /unknown argument/);
  assert.throws(() => B.parseArgs(['--subject', '4']), /--subject/);
  assert.throws(() => B.parseArgs(['--send']), /unknown argument/);
}));

test('every solid background is locked against dark-mode recolouring, and no button is a filled one', () => {
  // Seen in the first real test send (2026-09-18): the mail app turned #20152b into a washed grey-purple,
  // the teal panel into slate, and the gold button into brown with a white label. Those apps never touch a
  // background image, and a gradient is one; a client that ignores it falls back to the plain colour.
  for (const html of [everything(makeWeek()), B.renderEmail(B.fitBlocks(makeWeek()), {subject: 'x', only: 'none'})]) {
    const solids = html.match(/background:#[0-9a-f]{6};/g) || [];
    assert.ok(solids.length >= 8, 'the email has solid backgrounds');
    for (const found of html.matchAll(/background:(#[0-9a-f]{6});(.{0,60})/g)) {
      assert.ok(found[2].startsWith(`background-image:linear-gradient(${found[1]},${found[1]});`), `${found[0].slice(0, 40)} has no lock`);
    }
    assert.equal(html.includes('background:#e6b17e'), false, 'a filled gold button can have its label flipped to white on brown');
    assert.match(html, /border:1px solid #d9c18e;color:#f4e8d1;/, 'buttons are outlined, light on dark');
    // Second test send: a border colour cannot be locked, and the app lightened the dark ones (#3d5a5a
    // round the panel, #3a2a47 over the footer) to a pale line. Light borders were left alone.
    assert.doesNotMatch(html, /solid #[0-7]/, 'a dark border is lightened in dark mode; only light ones survive');
  }
});
