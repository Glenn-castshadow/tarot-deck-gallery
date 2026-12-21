#!/usr/bin/env node
/* Writes the daily horoscope with Claude, through the headless Claude Code CLI on Glenn's
   subscription (no API key), and, with --push, sends each day's file to the VPS.
   Design: docs/superpowers/specs/2026-12-03-daily-prose-claude-design.md (the fact sheet, file
   format and push are from 2026-09-17-daily-prose-design.md).
     node tools/write_daily_prose.cjs [--from YYYY-MM-DD] [--days 7] [--push] [--force]
        [--model opus] [--out output/daily-prose]
   One call per day returns all twelve readings, so the model can see and vary its own openings. */
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync, spawn} = require('node:child_process');
const engine = require('../daily-horoscope-engine.js');

const RULES = `You write the daily horoscopes for a website called Ishtar Insights: one short reading for each zodiac sign you are given. You are writing prose for the general public, nothing else.

For each sign you get a fact sheet: the sector of that reader's chart the Moon is in today, the exact aspects the Moon makes today to other planets with the sector each planet is in, and any planet that changes sign or turns direct or retrograde today, again with its sector. You also get the Moon's phase. Write only from these facts. Invent nothing about the sky.

Shape of one reading: 160 to 200 words, second person, present tense, in two paragraphs. Use the room for what the day is good for and how to handle what pulls against it, never to repeat a point.
- Open with one short plain sentence. It may be about the day, the sky, an area of life or a piece of advice, and it must suit this sign alone.
- Say what the sky is doing in ordinary words, and what that means for the reader's day. Treat the sector names as guidance, not as wording: "your friends-and-groups sector" becomes "the part of your chart for friendships", and after the first mention it is just friends, work, home, money. Use the words "part of your chart" at most once in a reading, and leave them out of at least half of the readings; for the other planets write "from your area of work", "in your home life", or simply name the area. If a planet is marked rulerInvolved, you may call it the reader's ruling planet.
- Name the Moon's phase in lower case and say in your own words what it suits, worded differently for each sign (the guide that follows gives the meaning, not the wording): a waxing Moon suits building and adding, a full Moon suits seeing a thing whole, a first quarter suits deciding and acting, a last quarter suits revising, a waning Moon suits finishing and clearing, a new Moon suits starting small. Do not write "a phase that suits" or "a phase for", and do not always put the phase in the same place.
- End with one short imperative sentence the reader could act on today.

Sentences: at most one aspect in any sentence. No sentence over 25 words. When the Moon makes several aspects, do not list them by rote: build the reading around the one that matters most for this sign, mention at most two more, and leave the rest out. A sign change or a change of direction listed for the sign always gets a sentence. Never chain placements together with "and".

Advice stays general and human. Do not invent people, objects, places or little stories; no anecdotes and no made-up examples of what happens to the reader.

Variety: the twelve readings are read side by side. No two may open with the same words or the same construction, and the closing sentences must differ too. Do not reuse phrasing from the examples. The same reader comes back every day: if you are shown yesterday's readings, do not repeat their openings, their constructions, their way of naming the Moon's phase or their closing tasks.

Rules: plain, warm, dry, specific. Never use the word "will", or any future tense. No predictions, promises or guarantees. No medical, legal or financial advice. Do not name any zodiac sign except the reader's own. Do not name any planet, aspect or event that is not in that sign's facts. No clock times, no degrees, no dates. No em dashes, no dashes used as punctuation, no headings, no lists, no emoji.

Output: one JSON object and nothing else. Its keys are exactly the lowercase sign names you were given; each value is that sign's reading as a string, with \\n\\n between paragraphs.`;

// Two readings for two different skies: one aspect, and none. Joined by a rule so the test can split them.
const EXAMPLES = [`Small talk turns useful today. The Moon is in the part of your chart for messages and everyday errands, on friendly terms with Venus in your area of friends and groups. That makes conversation easy, and it gives one passing exchange more warmth than it seems to have at first. Someone you have been meaning to contact may be glad to hear from you, so go first. Keep it light. A short friendly line does more today than a careful letter, and it asks less of the person who reads it.

There is a waxing crescent overhead, so add to what has already begun instead of looking for something new. A friendship that has run on good intentions counts as begun. So does the class, the club or the standing lunch that has slipped lately. Easy contact has one weakness, which is that it is easy to leave it there. If a conversation goes well, name a day before it ends. Answer the message you have been saving, and give it more than one line. Send it before the evening.`,
`Home has your attention today, and little else competes for it. The Moon is in the part of your chart for home and family, and it makes no contact with any other planet. With nothing pulling against it, the day is as plain as it looks. Small domestic things carry more feeling than usual, which is information, not a problem to fix. Notice which room you avoid and which one you drift towards. The answer says something about how you want to live.

The last quarter favours a second look over a fresh start. Think of one arrangement at home that stopped working a while ago, such as a routine, a shared chore or the way the evenings go. Change that one thing and leave the rest alone. If other people live with it too, ask them before you move anything, because a kind word now saves a long discussion later. Nobody needs the whole house put right in a day. A quiet evening counts as progress, and so does an early one. Start with whatever is nearest the door.`].join('\n---\n');

const PLANETS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Chiron'];
const FORBIDDEN = ['you will', 'will happen', 'is going to', 'the answer is', 'luck', 'fortune'];

// The rules every published block shares, daily or weekly. null when clean, otherwise the reason.
function commonProblems(t, allowedBodies, allowedSigns) {
  const lower = t.toLowerCase();
  for (const f of FORBIDDEN) if (lower.includes(f)) return `forbidden phrase: ${f}`;
  if (/\bwill\b/i.test(t)) return 'uses "will"';
  if (/\b(shall|won['’]t)\b|\b\w+['’]ll\b/i.test(t)) return 'uses the future tense';
  for (const p of PLANETS) if (!allowedBodies.has(p) && new RegExp(`\\b${p}\\b`).test(t)) return `names ${p}, which is not in the sheet`;
  for (const s of engine.signNames) if (!allowedSigns.has(s) && new RegExp(`\\b${s}\\b`).test(t)) return `names ${s}`;
  if (t.includes('—')) return 'em dash';
  if (/\s–\s/.test(t)) return 'dash used as punctuation';
  if (/\b\d{1,2}:\d{2}\b/.test(t)) return 'clock time';
  if (/\d\s*°|\b\d+\s*degrees?\b/i.test(t)) return 'degree';
  return null;
}

// null when the reading may be published, otherwise the reason it may not.
function validate(text, sheet) {
  if (typeof text !== 'string') return 'not a string';
  const t = text.trim();
  const blocks = t.split(/\n[ \t]*\n/);
  if (blocks.length > 2 || blocks.some(b => /\n/.test(b))) return 'not one or two paragraphs';
  const count = x => x.split(/\s+/).filter(Boolean).length;
  const words = count(t);
  // The brief asks for 160 to 200 (100 to 130 until 2026-12-21; Glenn: "a little short"). The bounds are wider on purpose: a slightly short or long
  // reading is still better than the template fallback.
  if (words < 130 || words > 240) return `${words} words`;
  if (!/[.!?]$/.test(t)) return 'does not end in a full sentence';
  if (!/\bMoon\b/.test(t)) return 'does not mention the Moon';
  // The run-on guard (Glenn, 2026-12-03: "feels like a long run-on sentence").
  const longest = Math.max(...t.split(/(?<=[.!?])\s+/).map(count));
  if (longest > 30) return `sentence of ${longest} words`;
  const allowed = new Set(['Moon', ...sheet.aspects.map(a => a.planet), ...sheet.events.map(e => e.body)]);
  return commonProblems(t, allowed, new Set([sheet.sign]));
}

// The user message for one day: every sign's facts, or only the lowercase signs in `only`, and the day
// before's readings for those signs, which the same people read.
// The Moon's sign and the date are deliberately withheld: the rules ban every sign name but the
// reader's own, and a date invites the model to mention it.
function buildPrompt(sheet, only, yesterday = {}) {
  const facts = {}, before = [];
  for (const sg of sheet.signs) {
    const key = sg.sign.toLowerCase();
    if (only && !only.includes(key)) continue;
    if (yesterday[key]) before.push(`${key}: ${yesterday[key]}`);
    facts[key] = {ruler: sg.ruler, moonSector: sg.moonSector.name,
      aspects: sg.aspects.map(a => ({planet: a.planet, aspect: a.name, planetSector: a.planetSector.name, rulerInvolved: a.rulerInvolved})),
      events: sg.events.map(e => ({body: e.body, what: e.detail, sector: e.sector.name, rulerInvolved: e.rulerInvolved}))};
  }
  return `Moon phase: ${sheet.moon.phase}\n\nFacts by sign:\n${JSON.stringify(facts, null, 1)}${before.length ? `\n\nYesterday's readings. Their facts are out of date; do not sound like them:\n${before.join('\n---\n')}` : ''}\n\nWrite one reading for each sign listed.`;
}

// The model's reply as {sign: reading}. Tolerates a code fence or a sentence around the JSON;
// anything unreadable is {} and the signs count as missing.
function parseReadings(raw) {
  const s = String(raw), a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return {};
  let obj;
  try { obj = JSON.parse(s.slice(a, b + 1)); } catch { return {}; }
  if (!obj || typeof obj !== 'object') return {};
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => typeof v === 'string'));
}

function addDays(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function parseArgs(argv) {
  const o = {from: new Date().toISOString().slice(0, 10), days: 7, model: 'opus', out: 'output/daily-prose', push: false, force: false};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--push' || a === '--force') o[a.slice(2)] = true;
    else if (a === '--days') o.days = Number(argv[++i]);
    else if (['--from', '--model', '--out'].includes(a)) o[a.slice(2)] = argv[++i];
    else throw new Error(`unknown argument ${a}`);
  }
  if (!Number.isInteger(o.days) || o.days < 1 || o.days > 31) throw new Error('--days must be 1 to 31');
  // The model name reaches a shell command line in askClaude.
  if (!/^[\w.\-\[\]]+$/.test(String(o.model))) throw new Error('--model must be a plain model name');
  return o;
}

// One headless Claude Code call on the subscription login. Everything with spaces or quotes
// travels by file or stdin, never on the command line, because the npm shim needs a shell on
// Windows. cwd is the temp folder so no project CLAUDE.md is read. --safe-mode keeps Glenn's own
// setup (global CLAUDE.md, session-start plugins, hooks, MCP servers) out of the call while the
// login still applies; --setting-sources project still let the global CLAUDE.md through, and
// --bare refuses the subscription login (both checked 2026-12-03).
function askClaude(model, system, prompt, timeoutMs = 600000) {
  return new Promise((resolve, reject) => {
    const file = path.join(os.tmpdir(), `ishtar-daily-brief-${process.pid}.txt`);
    fs.writeFileSync(file, system);
    const child = spawn('claude', ['-p', '--model', model, '--output-format', 'json', '--no-session-persistence', '--safe-mode', '--tools', '""', '--system-prompt-file', `"${file}"`],
      {cwd: os.tmpdir(), shell: true, windowsHide: true});
    let settled = false, out = '', err = '';
    const done = (fn, value) => {
      if (settled) return;
      settled = true; clearTimeout(timer);
      try { fs.rmSync(file, {force: true}); } catch {}
      fn(value);
    };
    // spawn's own timeout would kill only the shell: the CLI under it keeps the pipes open and
    // the promise never settles. Kill the whole tree and settle from this timer instead.
    const timer = setTimeout(() => {
      try {
        if (process.platform === 'win32') execFileSync('taskkill', ['/T', '/F', '/PID', String(child.pid)], {stdio: 'ignore'});
        else child.kill('SIGKILL');
      } catch {}
      done(reject, new Error(`claude timed out after ${timeoutMs} ms`));
    }, timeoutMs);
    child.stdout.on('data', d => out += d);
    child.stderr.on('data', d => err += d);
    child.stdin.on('error', () => {});          // a shell that exits early reports through 'close'
    child.on('error', e => done(reject, e));
    child.on('close', code => {
      let json = null;
      try { json = JSON.parse(out); } catch {}
      if (json && !json.is_error && code === 0 && typeof json.result === 'string') return done(resolve, json.result);
      done(reject, new Error((json && json.result) || err.trim() || `claude exited ${code}`));
    });
    child.stdin.end(prompt);
  });
}

function push(day, file) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`refusing to push a malformed day: ${day}`);
  const remote = `/opt/tarot-game/daily/${day}.json`;
  execFileSync('ssh', ['vps', `mkdir -p /opt/tarot-game/daily && cat > ${remote}.tmp && mv -f ${remote}.tmp ${remote}`],
    {input: fs.readFileSync(file), stdio: ['pipe', 'inherit', 'inherit']});
  console.log(`${day}: pushed`);
}

async function main(argv, ask = askClaude) {
  const o = parseArgs(argv);
  fs.mkdirSync(o.out, {recursive: true});
  const system = `${RULES}\n\nExamples of the shape, for other skies:\n${EXAMPLES}`;
  let wrote = false, lastError = null;
  for (let i = 0; i < o.days; i++) {
    const day = addDays(o.from, i), file = path.join(o.out, `${day}.json`);
    // A sign omitted after three rounds is a gap, not a verdict: the next run over the same window
    // keeps what the file has and asks only for the signs it lacks.
    let kept = {};
    if (fs.existsSync(file) && !o.force) { try { kept = JSON.parse(fs.readFileSync(file, 'utf8')).signs || {}; } catch { kept = {}; } }
    const sheet = engine.factSheet(day);
    const bySign = Object.fromEntries(sheet.signs.map(sg => [sg.sign.toLowerCase(), sg]));
    const got = {};
    for (const key of Object.keys(bySign)) if (typeof kept[key] === 'string') got[key] = kept[key];
    let missing = Object.keys(bySign).filter(key => !(key in got));
    if (!missing.length) { console.log(`${day}: exists, skipped`); if (o.push) push(day, file); continue; }
    let added = 0, yesterday = {};
    try { yesterday = JSON.parse(fs.readFileSync(path.join(o.out, `${addDays(day, -1)}.json`), 'utf8')).signs || {}; } catch {}   // first day on disk
    for (let round = 1; round <= 3 && missing.length; round++) {
      let readings;
      try { readings = parseReadings(await ask(o.model, system, buildPrompt(sheet, missing.length < 12 ? missing : undefined, yesterday))); }
      catch (error) { lastError = error; console.warn(`${day} round ${round}: request failed: ${error.message}`); continue; }
      for (const key of missing) {
        const reason = key in readings ? validate(readings[key], bySign[key]) : 'missing from the reply';
        if (reason) console.warn(`${day} ${bySign[key].sign} round ${round}: ${reason}`); else { got[key] = readings[key].trim(); added++; }
      }
      missing = missing.filter(key => !(key in got));
    }
    for (const key of missing) console.error(`${day} ${bySign[key].sign}: omitted after 3 rounds`);
    if (!added) continue;                       // nothing new: leave whatever file exists untouched
    const signs = Object.fromEntries(Object.keys(bySign).filter(key => key in got).map(key => [key, got[key]]));
    fs.writeFileSync(file, JSON.stringify({day, generated: new Date().toISOString(), model: o.model, signs}, null, 1) + '\n');
    wrote = true;
    console.log(`${day}: ${Object.keys(signs).length}/12 signs written`);
    if (o.push) push(day, file);
  }
  // A run that could not reach Claude at all (logged out, over the usage limit) must say so.
  if (lastError && !wrote) throw lastError;
}

module.exports = {RULES, EXAMPLES, PLANETS, validate, commonProblems, buildPrompt, parseReadings, parseArgs, addDays, askClaude, main};
if (require.main === module) main(process.argv.slice(2)).catch(error => { console.error(error); process.exit(1); });
