const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const P = require('../tools/proof_weekly_prose.cjs');
const W = require('../tools/write_weekly_prose.cjs');
const {fakeWriter} = require('./helpers/weekly-fakes.cjs');

test('wordEdits counts deleted plus inserted words', () => {
  assert.equal(P.wordEdits('a b c d', 'a b c d'), 0);
  assert.equal(P.wordEdits('a b c d', 'a x c d'), 2);    // one word replaced
  assert.equal(P.wordEdits('a b c d', 'a b c d e'), 1);
  assert.equal(P.wordEdits('a b c d', 'd c b a'), 6);
});

test('parseVerdict accepts fenced or chatty JSON and rejects anything else', () => {
  assert.deepEqual(P.parseVerdict('{"verdict":"pass","reason":"","corrected":"x"}'), {verdict: 'pass', reason: '', corrected: 'x'});
  const fence = '`'.repeat(3);
  assert.deepEqual(P.parseVerdict(`Here you go:\n${fence}json\n{"verdict":"fail","reason":"wrong weekday"}\n${fence}`), {verdict: 'fail', reason: 'wrong weekday', corrected: ''});
  assert.equal(P.parseVerdict('{"verdict":"maybe"}'), null);
  assert.equal(P.parseVerdict('no json here'), null);
});

test('factWords finds the same facts regardless of harmless rewording, and differs when a fact changes', () => {
  const text = 'The week keeps a good order. On Thursday Venus enters your sign, and 3 days later the mood is waning under a New moon.';
  assert.equal(P.factWords(text), P.factWords(text.replace('good order', 'better order')));
  assert.notEqual(P.factWords(text), P.factWords(text.replace('Thursday', 'Friday')));
  assert.notEqual(P.factWords(text), P.factWords(text.replace('waning', 'waxing')));
  assert.notEqual(P.factWords(text), P.factWords(text.replace('3 days', '4 days')));
  assert.equal(P.factWords(text.replace('New moon', 'New Moon')), P.factWords(text));
});

// A valid week file built from the writer's own examples, so every block passes its validator.
const WEEK = '2026-09-07';
function seed(dir, extra = {}) {
  const sub = JSON.parse(W.EXAMPLE_SUBJECTS);
  const file = {week: WEEK, generated: 'x', model: 'opus', overview: W.EXAMPLE_OVERVIEW,
    signs: {taurus: W.EXAMPLE_SIGN}, subjects: sub.subjects, preview: sub.preview, ...extra};
  fs.writeFileSync(path.join(dir, `${WEEK}.json`), JSON.stringify(file));
}
const read = dir => JSON.parse(fs.readFileSync(path.join(dir, `${WEEK}.json`), 'utf8'));

// A stand-in for askClaude(model, system, prompt). `reply(key, text)` returns the raw string the model
// answers with. `ask` is the one the current test hands to the proofreader.
let ask;
function fakeProofreader(reply, {calls = []} = {}) {
  return async (model, system, user) => {
    const key = user.match(/^Block: (\w+)/)[1], text = user.slice(user.indexOf('TEXT:\n') + 6);
    calls.push({key, model, system});
    return reply(key, text);
  };
}
async function run(reply, options, body, seedExtra) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'weekly-proof-'));
  try {
    seed(dir, seedExtra);
    // The engine's real sheet for that week differs from the examples' sheet, so hand the tool the
    // example sheets: main accepts a sheet override for tests through options.sheet.
    ask = fakeProofreader(reply, options);
    return await body(dir);
  } finally { fs.rmSync(dir, {recursive: true}); }
}
const SHEET = {...W.EXAMPLE_SHEET, signs: [W.EXAMPLE_SIGN_SHEET]};
const pass = () => JSON.stringify({verdict: 'pass', reason: '', corrected: ''});

test('a pass records the verdict and the sha of the text, asking a model other than the writer', async () => {
  const calls = [];
  await run(pass, {calls}, async dir => {
    assert.equal(await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask}), 3);   // one sign is fewer than ten
    const f = read(dir);
    assert.deepEqual(Object.keys(f.proof.blocks).sort(), ['overview', 'subjects', 'taurus']);
    assert.deepEqual(f.proof.blocks.taurus, {verdict: 'pass', reason: '', edited: false, sha: P.sha(W.EXAMPLE_SIGN)});
    assert.equal(f.proof.model, 'sonnet');
    assert.deepEqual([calls[0].model, calls[0].system], ['sonnet', P.JUDGE]);
  });
});

test('a fail moves the text to rejected and out of the issue', async () => {
  const reply = key => key === 'taurus' ? JSON.stringify({verdict: 'fail', reason: 'says Friday, the sheet says Thursday'}) : pass();
  await run(reply, {}, async dir => {
    await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask});
    const f = read(dir);
    assert.equal('taurus' in f.signs, false);
    assert.deepEqual(f.rejected.taurus, {text: W.EXAMPLE_SIGN, reason: 'says Friday, the sheet says Thursday'});
    assert.equal(f.proof.blocks.taurus.verdict, 'fail');
  });
});

test('a small valid correction is applied and the original kept', async () => {
  const fixed = W.EXAMPLE_SIGN.replace('better order', 'good order');
  const reply = key => key === 'taurus' ? JSON.stringify({verdict: 'pass', reason: '', corrected: fixed}) : pass();
  await run(reply, {}, async dir => {
    await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask});
    const f = read(dir);
    assert.equal(f.signs.taurus, fixed);
    assert.equal(f.originals.taurus, W.EXAMPLE_SIGN);
    assert.deepEqual([f.proof.blocks.taurus.edited, f.proof.blocks.taurus.sha], [true, P.sha(fixed)]);
  });
});

test('a correction that rewrites too much, or breaks the validator, is discarded', async () => {
  const rewritten = W.EXAMPLE_SIGN.split(' ').map((w, i) => i % 5 === 0 ? 'indeed' : w).join(' ');   // about 20% of the words
  const broken = W.EXAMPLE_SIGN.replace('Keep Sunday small', 'Sunday will be small');               // two words, but uses "will"
  for (const corrected of [rewritten, broken]) {
    const reply = key => key === 'taurus' ? JSON.stringify({verdict: 'pass', reason: '', corrected}) : pass();
    await run(reply, {}, async dir => {
      await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask});
      const f = read(dir);
      assert.equal(f.signs.taurus, W.EXAMPLE_SIGN);
      assert.equal(f.originals?.taurus, undefined);
      assert.deepEqual([f.proof.blocks.taurus.verdict, f.proof.blocks.taurus.edited], ['pass', false]);
    });
  }
});

test('a correction that changes a fact word is discarded', async () => {
  // Swap the two event days with each other and rename the phase. Every weekday in the text is
  // still one the sheet allows, so the validator passes it, and a transposition leaves every
  // COUNT of fact words unchanged: only the ORDER of the fact words gives it away.
  const tampered = W.EXAMPLE_SIGN
    .replace('On Thursday Venus', 'On Sunday Venus')
    .replace('On Sunday the New moon falls', 'On Thursday the New moon falls');
  assert.equal(W.validateSign(tampered, W.EXAMPLE_SIGN_SHEET), null, 'precondition: tampered text must still pass validateSign');
  const limit = Math.ceil(W.EXAMPLE_SIGN.trim().split(/\s+/).length * P.MAX_EDIT_SHARE);
  assert.ok(P.wordEdits(W.EXAMPLE_SIGN, tampered) <= limit, 'precondition: the tamper must be within the edit-share limit');

  const reply = key => key === 'taurus' ? JSON.stringify({verdict: 'pass', reason: '', corrected: tampered}) : pass();
  await run(reply, {}, async dir => {
    await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask});
    const f = read(dir);
    assert.equal(f.signs.taurus, W.EXAMPLE_SIGN);
    assert.equal(f.originals?.taurus, undefined);
    assert.deepEqual(f.proof.blocks.taurus, {verdict: 'pass', reason: '', edited: false, sha: P.sha(W.EXAMPLE_SIGN)});
  });
});

test('a block with a current pass is not sent again; a block whose text changed is', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'weekly-proof-'));
  try {
    seed(dir);
    ask = fakeProofreader(pass);
    await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask});
    const calls = [];
    ask = fakeProofreader(pass, {calls});
    await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask});
    assert.deepEqual(calls, []);
    const f = read(dir);
    f.overview = f.overview.replace('cleanest', 'clearest');
    fs.writeFileSync(path.join(dir, `${WEEK}.json`), JSON.stringify(f));
    await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask});
    assert.deepEqual(calls.map(c => c.key), ['overview']);
  } finally { fs.rmSync(dir, {recursive: true}); }
});

test('a re-proofed pass clears an old rejection for that block', async () => {
  await run(pass, {}, async dir => {
    await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask});
    assert.equal(read(dir).rejected?.taurus, undefined);
  }, {rejected: {taurus: {text: 'old', reason: 'old'}}});
});

test('unparsable replies use up three attempts and leave the block unproofed', async () => {
  const calls = [];
  const reply = key => key === 'overview' ? 'I think it is fine.' : pass();
  await run(reply, {calls}, async dir => {
    await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask});
    assert.equal(calls.filter(c => c.key === 'overview').length, 3);
    const f = read(dir);
    assert.equal('overview' in f.proof.blocks, false);
    assert.equal(f.overview, W.EXAMPLE_OVERVIEW);
  });
});

test('exit codes: 2 when the writer would proofread itself or Claude is out of reach, 1 for a missing file', async () => {
  await run(pass, {}, async dir => {
    assert.equal(await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask}), 2);
    assert.equal('proof' in read(dir), false);
  }, {model: 'sonnet'});
  let calls = 0;
  await run(pass, {}, async dir => {
    const loggedOut = async () => { calls++; throw new Error('Not logged in'); };
    assert.equal(await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask: loggedOut}), 2);
    assert.equal(calls, 3, 'kept asking after three failed requests');
    assert.deepEqual(read(dir).proof.blocks, {});
    assert.equal(read(dir).signs.taurus, W.EXAMPLE_SIGN);
  });
  await run(pass, {}, async dir => assert.equal(await P.main(['--week', '2026-09-14', '--out', dir], {sheet: SHEET, ask}), 1));
});

test('a corrected subjects block is hashed in its canonical form and is not sent again', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'weekly-proof-'));
  try {
    seed(dir);
    // First run: the proofreader corrects one word in subjects but pretty-prints the reply
    const sub = JSON.parse(W.EXAMPLE_SUBJECTS);
    const corrected = {subjects: [sub.subjects[0].replace('changes the mood', 'lifts the mood'), ...sub.subjects.slice(1)], preview: sub.preview};
    const fence = '`'.repeat(3);
    const correctedReply = key => key === 'subjects' ? JSON.stringify({verdict: 'pass', reason: '', corrected: `${fence}json\n${JSON.stringify(corrected, null, 2)}\n${fence}`}) : pass();
    ask = fakeProofreader(correctedReply);
    await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask});
    let f = read(dir);
    assert.equal(f.subjects[0], corrected.subjects[0]);
    assert.equal(f.proof.blocks.subjects.edited, true);
    assert.equal(f.proof.blocks.subjects.sha, P.sha(JSON.stringify({subjects: f.subjects, preview: f.preview})));
    assert.equal(f.originals.subjects, W.EXAMPLE_SUBJECTS);
    // Second run: verify subjects is not re-sent (no correction needed, sha now matches canonical)
    const calls = [];
    ask = fakeProofreader(pass, {calls});
    await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask});
    assert.deepEqual(calls.map(c => c.key), []);  // no subjects call
    f = read(dir);
    assert.equal(f.originals.subjects, W.EXAMPLE_SUBJECTS);
  } finally { fs.rmSync(dir, {recursive: true}); }
});

test('a fenced, reformatted subjects reply with identical values leaves edited false', async () => {
  const sub = JSON.parse(W.EXAMPLE_SUBJECTS);
  const fence = '`'.repeat(3);
  const correctedReply = key => key === 'subjects' ? JSON.stringify({verdict: 'pass', reason: '', corrected: `${fence}json\n${JSON.stringify(sub, null, 2)}\n${fence}`}) : pass();
  await run(correctedReply, {}, async dir => {
    await P.main(['--week', WEEK, '--out', dir], {sheet: SHEET, ask});
    const f = read(dir);
    assert.equal(f.proof.blocks.subjects.edited, false);
    assert.equal(f.originals?.subjects, undefined);
  });
});

test('ten passed signs and a passed overview return 0', async () => {
  const names = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn'];
  const sheet = {...W.EXAMPLE_SHEET, signs: names.map(n => ({...W.EXAMPLE_SIGN_SHEET, sign: n[0].toUpperCase() + n.slice(1)}))};
  await run(pass, {}, async dir => {
    assert.equal(await P.main(['--week', WEEK, '--out', dir], {sheet, ask}), 0);
  }, {signs: Object.fromEntries(names.map(n => [n, W.EXAMPLE_SIGN]))});
});

test('the writer and the proofreader converge over two rounds', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'weekly-e2e-')), week2 = '2026-09-21';
  const load = () => JSON.parse(fs.readFileSync(path.join(dir, `${week2}.json`), 'utf8'));
  try {
    // Round 1: the writer, for real, against the real sheet for this week.
    assert.equal(await W.main(['--week', week2, '--out', dir], fakeWriter()), 0);
    let f = load();
    assert.equal(Object.keys(f.signs).length, 12);

    // Round 2: the proofreader, with no sheet override, fails Gemini and passes the rest untouched.
    ask = fakeProofreader(key => key === 'gemini' ? JSON.stringify({verdict: 'fail', reason: 'wrong weekday'}) : pass());
    assert.equal(await P.main(['--week', week2, '--out', dir], {ask}), 0);   // 11 signs and the overview pass
    f = load();
    assert.equal('gemini' in f.signs, false);
    assert.equal(f.rejected.gemini.reason, 'wrong weekday');
    assert.equal(f.proof.blocks.gemini.verdict, 'fail');
    const others = {...f.signs};

    // Round 3: the writer again fills only the gap the proofreader opened. seed: 1 gives Gemini's
    // regenerated text a different opening from its rejected one, the way a real re-sample would.
    const calls = [];
    assert.equal(await W.main(['--week', week2, '--out', dir], fakeWriter({calls, seed: 1})), 0);
    f = load();
    assert.deepEqual(calls, ['Gemini']);
    assert.ok(f.signs.gemini);
    for (const key of Object.keys(others)) assert.equal(f.signs[key], others[key]);

    // Round 4: the proofreader again, only the refilled block still needs judging.
    const calls2 = [];
    ask = fakeProofreader(pass, {calls: calls2});
    assert.equal(await P.main(['--week', week2, '--out', dir], {ask}), 0);
    f = load();
    assert.deepEqual(calls2.map(c => c.key), ['gemini']);
    assert.equal(f.proof.blocks.gemini.verdict, 'pass');
    assert.equal(f.proof.blocks.gemini.sha, P.sha(f.signs.gemini));
    assert.equal(f.rejected?.gemini, undefined);
  } finally { fs.rmSync(dir, {recursive: true}); }
});

test('factWords is an ordered sequence, so swapping two fact words changes it', () => {
  const text = 'On Thursday Venus enters your partnership sector. On Sunday the New moon falls in your sign.';
  const swapped = 'On Sunday Venus enters your partnership sector. On Thursday the New moon falls in your sign.';
  assert.notEqual(P.factWords(text), P.factWords(swapped));
  assert.notEqual(P.factWords(text), P.factWords(text.replace('your partnership sector', 'your sign').replace(/your sign\.$/, 'your partnership sector.')));
  assert.equal(P.factWords(text), P.factWords(text.replace('falls', 'lands').replace('On Sunday the', 'On Sunday, the')));
  // "Sunday" is one fact word, not "Sun" plus "day"; case does not matter.
  assert.equal(P.factWords('On Sunday rest.'), 'sunday');
  assert.equal(P.factWords('on SUNDAY, rest'), 'sunday');
  assert.notEqual(P.factWords('The Sun rests on Sunday.'), P.factWords('On Sunday the Sun rests.'));
});

test('factWords also tracks the small words that carry a fact\'s meaning', () => {
  const same = (a, b) => assert.equal(P.factWords(a), P.factWords(b), `${a} / ${b}`);
  const differ = (a, b) => assert.notEqual(P.factWords(a), P.factWords(b), `${a} / ${b}`);
  differ('The Moon is waning as the week opens.', 'The Moon is not waning as the week opens.');
  differ('On Thursday Venus enters your partnership sector.', 'Before Thursday Venus enters your partnership sector.');
  differ('On Sunday the New moon falls in your sign.', 'Long after Sunday the New moon falls in your sign.');
  differ('Venus stays there until Thursday, so rest.', 'Venus stays there until Thursday and well beyond it, so rest.');
  differ('The Sun is in Virgo as Monday opens.', 'The Sun is leaving Virgo as Monday opens.');
  differ('Venus is moving into Libra.', 'Venus is moving out of Libra.');
  differ('Give it the first three evenings.', 'Give it the first five evenings.');
  // Whole words only, so an honest spelling fix is not mistaken for a new fact.
  same('Keep your boundries clear.', 'Keep your boundaries clear.');        // "aries" inside "boundaries"
  same('Return the libary book.', 'Return the library book.');              // "libra" inside "library"
  same('Say it direcly.', 'Say it directly.');                              // "direct" inside "directly"
  same('Nothing is lost.', 'Nothing at all is lost.');                      // "not" inside "nothing"
  differ('Venus is moving into Libra.', 'Venus is moving into the library.');
});
