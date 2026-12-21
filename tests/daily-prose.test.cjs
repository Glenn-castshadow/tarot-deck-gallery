const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const E = require('../sky-calendar-engine.js');
const natal = require('../natal-engine.js');

test('moonAspects lists every exact Moon aspect in a window, sorted, and agrees with voidPeriods', () => {
  const from = new Date('2026-03-01T00:00:00Z'), to = new Date('2026-03-08T00:00:00Z');
  const hits = E.moonAspects(from, to, E.CLASSICAL_PLANETS);
  // Independent oracle: an hourly scan of the Moon-planet separation, counting every upward
  // crossing of the eight separations that are Ptolemaic aspects. Must agree with the search.
  let expected = 0;
  for (const planet of E.CLASSICAL_PLANETS) for (const target of [0, 60, 90, 120, 180, 240, 270, 300]) {
    let prev = null;
    for (let t = +from; t < +to; t += 3600e3) {
      const d = new Date(t), g = natal.delta(natal.mod(E.lonOf('Moon', d) - E.lonOf(planet, d)), target);
      if (prev !== null && prev < 0 && g >= 0 && g - prev < 45) expected++;
      prev = g;
    }
  }
  assert.equal(hits.length, expected);
  for (let i = 1; i < hits.length; i++) assert.ok(hits[i].date >= hits[i - 1].date, 'not sorted');
  for (const h of hits) {
    const t = new Date(h.date);
    assert.ok(t >= from && t < to, 'hit outside the window');
    const sep = natal.mod(E.lonOf('Moon', t) - E.lonOf(h.planet, t));
    const off = Math.min(Math.abs(sep - h.aspect), Math.abs(sep - (360 - h.aspect)));
    assert.ok(off < 0.01, `${h.planet} ${h.aspect} is ${off} degrees from exact`);
  }
  // Cross-check against existing code: the closing aspect of each void-of-course period
  // must be the last hit before that period's sign ingress.
  const periods = E.voidPeriods(from, to, E.CLASSICAL_PLANETS).filter(p => !p.clipped && p.lastAspect);
  assert.ok(periods.length >= 1);
  for (const p of periods) {
    const before = hits.filter(h => h.date < p.end);
    const last = before[before.length - 1];
    assert.ok(Math.abs(new Date(last.date) - new Date(p.start)) < 2000, `${p.sign}: ${last.date} vs ${p.start}`);
    assert.deepEqual({planet: last.planet, aspect: last.aspect}, p.lastAspect);
  }
});

test('moonAspects refuses out-of-range input with an empty list', () => {
  assert.deepEqual(E.moonAspects(new Date('1900-12-31T00:00:00Z'), new Date('1901-01-02T00:00:00Z'), E.CLASSICAL_PLANETS), []);
});

const engine = require('../daily-horoscope-engine.js');
const classical = require('../classical-engine.js');
const astro = require('../vendor/astronomy-engine/astronomy.js');
const ASPECT_NAMES = {0: 'conjunction', 60: 'sextile', 90: 'square', 120: 'trine', 180: 'opposition'};

test('factSheet: twelve signs, wrapped sectors, classical rulers, partner sectors and ruler flags agree', () => {
  const s = engine.factSheet('2026-09-17');
  assert.equal(s.signs.length, 12);
  assert.equal(engine.sectorNames.length, 12);
  assert.equal(new Set(engine.sectorNames).size, 12);
  assert.equal(s.moon.sign, engine.calculate(0, '2026-09-17').points.find(p => p.name === 'Moon').sign);
  assert.equal(s.moon.phase, engine.calculate(0, '2026-09-17').phase);
  assert.equal(s.instant, '2026-09-17T12:00:00.000Z');
  for (const a of s.aspects) {
    assert.ok(a.date >= '2026-09-17T00:00:00' && a.date < '2026-09-18T00:00:00', a.date);
    assert.equal(a.name, ASPECT_NAMES[a.aspect]);
    assert.ok(['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'].includes(a.planet));
  }
  for (const [i, sg] of s.signs.entries()) {
    assert.equal(sg.sign, engine.signNames[i]);
    assert.equal(sg.ruler, classical.rulers[i]);
    const next = s.signs[(i + 1) % 12];
    assert.equal(next.moonSector.house, (sg.moonSector.house + 10) % 12 + 1, 'sectors do not wrap');
    assert.equal(sg.moonSector.name, engine.sectorNames[sg.moonSector.house - 1]);
    assert.equal(sg.aspects.length, s.aspects.length);
    sg.aspects.forEach((a, j) => {
      const top = s.aspects[j];
      assert.equal(a.planet, top.planet);
      assert.equal(a.name, top.name);
      assert.equal(a.planetSector.house, natal.mod(engine.signNames.indexOf(top.planetSign) - i, 12) + 1);
      assert.equal(a.planetSector.name, engine.sectorNames[a.planetSector.house - 1]);
      assert.equal(a.rulerInvolved, a.planet === sg.ruler);
    });
    assert.equal(sg.events.length, s.events.length);
    sg.events.forEach((e, j) => {
      assert.equal(e.body, s.events[j].body);
      assert.equal(e.sector.house, natal.mod(s.events[j].signIndex - i, 12) + 1);
      assert.equal(e.rulerInvolved, e.body === sg.ruler);
      assert.ok(!/[A-Z]/.test(e.detail.slice(1)), `detail leaks a name: ${e.detail}`);
    });
  }
});

test('factSheet lists the Sun ingress on the equinox day, seen from each sign', () => {
  const day = astro.Seasons(2026).sep_equinox.date.toISOString().slice(0, 10);
  const s = engine.factSheet(day);
  const sun = s.events.find(e => e.body === 'Sun');
  assert.ok(sun, 'no Sun ingress on the equinox day');
  assert.equal(sun.kind, 'ingress');
  assert.equal(sun.sign, 'Libra');
  assert.equal(sun.detail, 'enters a new sign');
  assert.equal(s.signs[6].events.find(e => e.body === 'Sun').sector.house, 1);      // Libra: its own sign
  assert.equal(s.signs[4].events.find(e => e.body === 'Sun').rulerInvolved, true);  // Leo: the Sun rules it
  assert.equal(s.signs[0].events.find(e => e.body === 'Sun').sector.house, 7);      // Aries: partnership sector
});

test('factSheet refuses a bad day', () => {
  for (const day of ['2026-02-29', 'bad', '1900-12-31']) assert.throws(() => engine.factSheet(day), RangeError);
});

const W = require('../tools/write_daily_prose.cjs');
const SHEET = {sign: 'Aries', ruler: 'Mars', moonSector: {house: 9, name: 'your travel-and-belief sector'},
  aspects: [{planet: 'Saturn', name: 'trine', planetSector: {house: 1, name: 'your sign'}, rulerInvolved: false}], events: []};
const GOOD = 'Discipline sits easily today. The Moon is in the part of your chart for travel and belief, in easy contact with Saturn in your own sign. The rule you set yourself last week holds without much effort, which is rare enough to notice. Nothing else in the sky leans on you. That leaves room to look further ahead than usual, and to ask what the effort is for. A course, a trip or a long book all count.\n\nThe Moon is at first quarter, a phase that suits deciding and acting. Pick the plan you have carried longest and give it one real hour. Do not reopen the question of whether you have earned it. Tell one person what you have chosen, because a plan said aloud is harder to put down. If it feels smaller than you hoped, that is only what a first step looks like. Leave the rest of the list for another day. Book it before lunch.';

test('validate accepts a two-paragraph reading', () => assert.equal(W.validate(GOOD, SHEET), null));

test('validate accepts a reading that names no planet but the Moon', () =>
  assert.equal(W.validate(GOOD.replace(', in easy contact with Saturn in your own sign', ''), {...SHEET, aspects: []}), null));

test('validate rejects each rule breach with a reason', () => {
  const long = ' and then'.repeat(12);
  const cases = [
    ['The Moon is quiet. Rest.', /^\d+ words$/],
    [GOOD + ' More words here.'.repeat(40), /^\d+ words$/],
    [GOOD.slice(0, GOOD.lastIndexOf(' ')), /full sentence/],
    [GOOD.replace('. Nothing else', '.\n\nNothing else'), /paragraph/],
    [GOOD.replace('. Nothing else', '.\nNothing else'), /paragraph/],
    [GOOD.replaceAll('Moon', 'luminary'), /Moon/],
    [GOOD.replace('holds without much effort', 'holds' + long + ' without much effort'), /sentence of \d+ words/],
    [GOOD + ' Good luck.', /luck/],
    [GOOD.replace('holds', 'will hold'), /will/],
    [GOOD.replace('Saturn', 'Venus'), /Venus/],
    [GOOD.replace('in your own sign', 'in Libra'), /Libra/],
    [GOOD.replace(', in easy', ' — in easy'), /em dash/],
    [GOOD.replace('before lunch', 'at 14:02'), /clock time/],
    [42, /string/]
  ];
  for (const [text, reason] of cases) assert.match(String(W.validate(text, SHEET)), reason, String(text).slice(0, 40));
});

test('validate publishes 130 to 240 words', () => {
  const words = n => 'The Moon is here. ' + 'Rest a while now. '.repeat((n - 4) / 4).trim();
  assert.equal(W.validate(words(132), SHEET), null);
  assert.equal(W.validate(words(240), SHEET), null);
  assert.match(W.validate(words(128), SHEET), /^128 words$/);
  assert.match(W.validate(words(244), SHEET), /^244 words$/);
});

test('the brief names no sign and no planet but the Moon, asks for no scene, and its two examples are publishable', () => {
  for (const s of engine.signNames) assert.ok(!W.RULES.includes(s), `RULES names ${s}`);
  for (const p of ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']) assert.ok(!new RegExp(`\\b${p}\\b`).test(W.RULES), `RULES names ${p}`);
  assert.ok(!/\bscene\b/i.test(W.RULES));
  const examples = W.EXAMPLES.split('\n---\n');
  assert.equal(examples.length, 2);
  const anyPlanet = {...SHEET, aspects: W.PLANETS.map(planet => ({planet}))};
  for (const ex of examples) assert.equal(W.validate(ex, anyPlanet), null);
});

test('buildPrompt carries all twelve signs, or only the ones asked for, and leaks no Moon sign or date', () => {
  const sheet = engine.factSheet('2026-12-03');
  const all = W.buildPrompt(sheet);
  for (const s of engine.signNames) assert.ok(all.includes(`"${s.toLowerCase()}"`), s);
  assert.ok(all.includes(sheet.moon.phase));
  assert.ok(all.includes(sheet.signs[0].moonSector.name));
  assert.ok(!new RegExp(`\\b${sheet.moon.sign}\\b`).test(all), 'the Moon sign leaks to the model');
  assert.ok(!/\d{4}-\d{2}-\d{2}|\d{2}:\d{2}/.test(all), 'a date or time leaks to the model');
  const two = W.buildPrompt(sheet, ['aries', 'leo']);
  assert.ok(two.includes('"aries"') && two.includes('"leo"') && !two.includes('"taurus"'));
  assert.ok(!two.includes('Yesterday'));
  const after = W.buildPrompt(sheet, ['aries'], {aries: 'Old Aries.', leo: 'Old Leo.'});   // only the signs asked for
  assert.ok(after.includes('Old Aries.') && !after.includes('Old Leo.'));
});

test('parseReadings reads bare JSON, fenced JSON and JSON after a preamble; garbage gives {}', () => {
  const obj = {aries: 'A.', leo: 'B.'}, json = JSON.stringify(obj), fence = '`'.repeat(3);
  assert.deepEqual(W.parseReadings(json), obj);
  assert.deepEqual(W.parseReadings(`${fence}json\n${json}\n${fence}`), obj);
  assert.deepEqual(W.parseReadings(`Here are the readings:\n${json}`), obj);
  assert.deepEqual(W.parseReadings('sorry'), {});
  assert.deepEqual(W.parseReadings('{not json}'), {});
  assert.deepEqual(W.parseReadings(JSON.stringify({aries: 5, leo: 'B.'})), {leo: 'B.'});
});

test('parseArgs defaults and addDays', () => {
  const o = W.parseArgs([]);
  assert.equal(o.days, 7); assert.equal(o.model, 'opus'); assert.ok(!('endpoint' in o));
  assert.equal(o.push, false); assert.equal(o.force, false); assert.match(o.from, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(W.parseArgs(['--from', '2026-12-30', '--days', '3', '--push', '--force', '--out', 'x']), {...o, from: '2026-12-30', days: 3, push: true, force: true, out: 'x'});
  assert.throws(() => W.parseArgs(['--endpoint', 'http://x']), /unknown argument/);
  assert.equal(W.addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(W.addDays('2024-02-28', 1), '2024-02-29');
});

// main() with a stubbed writer: no CLI, no network.
const DAY = '2026-12-03', DAY_SHEET = engine.factSheet(DAY);
const reading = sg => `Today is steady for ${sg.sign}. The Moon is in ${sg.moonSector.name.replace(/^your /, 'the part of your chart called ')}. ` + 'Keep to one task and finish it. '.repeat(18).trim();
const full = () => Object.fromEntries(DAY_SHEET.signs.map(sg => [sg.sign.toLowerCase(), reading(sg)]));
async function withTmp(fn) {
  const tmpdir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-prose-'));
  try { await fn(tmpdir, ['--from', DAY, '--days', '1', '--out', tmpdir], path.join(tmpdir, `${DAY}.json`)); }
  finally { fs.rmSync(tmpdir, {recursive: true}); }
}

test('one call writes all twelve signs and records the model', () => withTmp(async (dir, args, file) => {
  const calls = [];
  await W.main(args, async (model, system, prompt) => { calls.push({model, system, prompt}); return JSON.stringify(full()); });
  const f = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, 'opus');
  assert.ok(calls[0].system.includes(W.RULES) && calls[0].system.includes(W.EXAMPLES));
  assert.deepEqual(Object.keys(f.signs), engine.signNames.map(s => s.toLowerCase()));
  assert.equal(f.model, 'opus'); assert.equal(f.day, DAY);
}));

test('a sign that fails validation is asked for again alone', () => withTmp(async (dir, args, file) => {
  const seen = [];
  await W.main(args, async (model, system, prompt) => {
    seen.push(prompt);
    const all = full(); if (seen.length === 1) all.leo = 'Too short.';
    return JSON.stringify(all);
  });
  assert.equal(seen.length, 2);
  assert.ok(seen[1].includes('"leo"') && !seen[1].includes('"aries"'));
  assert.equal(Object.keys(JSON.parse(fs.readFileSync(file, 'utf8')).signs).length, 12);
}));

test('a sign still failing after three rounds is omitted and the other eleven are written', () => withTmp(async (dir, args, file) => {
  let calls = 0;
  await W.main(args, async () => { calls++; return JSON.stringify({...full(), leo: 'Too short.'}); });
  assert.equal(calls, 3);
  const signs = JSON.parse(fs.readFileSync(file, 'utf8')).signs;
  assert.equal(Object.keys(signs).length, 11); assert.ok(!('leo' in signs));
}));

test('when every call throws, an existing day file is left byte for byte and main rejects', () => withTmp(async (dir, args, file) => {
  const before = JSON.stringify({day: DAY, signs: {aries: 'kept Aries'}});
  fs.writeFileSync(file, before);
  await assert.rejects(W.main(args, async () => { throw new Error('Failed to authenticate'); }), /Failed to authenticate/);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
}));

test('a second run over an existing day asks only for the signs the file lacks', () => withTmp(async (dir, args, file) => {
  const kept = {};
  for (const s of engine.signNames) if (s !== 'Aquarius') kept[s.toLowerCase()] = `kept ${s}`;
  fs.writeFileSync(file, JSON.stringify({day: DAY, signs: kept}));
  const seen = [];
  const ask = async (model, system, prompt) => { seen.push(prompt); return JSON.stringify(full()); };
  await W.main(args, ask);
  assert.equal(seen.length, 1);
  assert.ok(seen[0].includes('"aquarius"') && !seen[0].includes('"aries"'));
  const after = JSON.parse(fs.readFileSync(file, 'utf8')).signs;
  assert.deepEqual(Object.keys(after), engine.signNames.map(s => s.toLowerCase()));
  assert.equal(after.aries, 'kept Aries');
  assert.match(after.aquarius, /^Today is steady/);
  await W.main(args, ask);
  assert.equal(seen.length, 1, 'a complete day was asked for again');
}));

// A hung CLI must not hang the nightly task: the backup pull and the buffer check run after the writer.
test('askClaude gives up on a hung CLI and kills its whole process tree', {skip: process.platform !== 'win32', timeout: 30000}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fake-claude-')), pidFile = path.join(dir, 'pid.txt'), PATH = process.env.PATH;
  fs.writeFileSync(path.join(dir, 'claude.cmd'), '@node -e "require(\'fs\').writeFileSync(process.argv[1], String(process.pid)); setTimeout(() => {}, 600000)" "%~dp0pid.txt"\r\n');
  process.env.PATH = dir + path.delimiter + PATH;
  try {
    await assert.rejects(W.askClaude('opus', 'brief', 'facts', 3000), /timed out/);
    await new Promise(resolve => setTimeout(resolve, 500));
    const pid = Number(fs.readFileSync(pidFile, 'utf8'));
    assert.throws(() => process.kill(pid, 0), 'the fake CLI is still running');
  } finally {
    process.env.PATH = PATH;
    try { process.kill(Number(fs.readFileSync(pidFile, 'utf8'))); } catch {}
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

// Glenn's own Claude Code setup (global CLAUDE.md, session-start plugins, MCP servers) must not ride
// along on the nightly call: it added about 35,000 tokens of unrelated instructions (measured 2026-12-03).
test('askClaude runs the CLI in safe mode, without personal settings or tools, and returns its result', {skip: process.platform !== 'win32', timeout: 30000}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fake-claude-')), PATH = process.env.PATH;
  fs.writeFileSync(path.join(dir, 'fake.js'), 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.stringify({is_error:false,result:process.argv.slice(2).join(" ")+" |stdin:"+s})));');
  fs.writeFileSync(path.join(dir, 'claude.cmd'), '@node "%~dp0fake.js" %*\r\n');
  process.env.PATH = dir + path.delimiter + PATH;
  try {
    const seen = await W.askClaude('opus', 'brief', 'the facts');
    assert.match(seen, /^-p --model opus /);
    assert.match(seen, / --safe-mode /);
    assert.match(seen, / --tools  /);                    // an empty value: prose needs no tools
    assert.doesNotMatch(seen, /--bare/);                 // --bare would refuse the subscription login
    assert.match(seen, /--system-prompt-file \S+ishtar-daily-brief/);
    assert.match(seen, /\|stdin:the facts$/);
  } finally { process.env.PATH = PATH; fs.rmSync(dir, {recursive: true, force: true}); }
});
