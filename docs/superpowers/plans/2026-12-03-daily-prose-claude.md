# Daily Horoscope: Claude Writer and Home Page Block Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The daily horoscope is written by Claude through the headless `claude` CLI in a shorter, scene-free shape, and the reading itself appears on the home page.

**Architecture:** `tools/write_daily_prose.cjs` keeps its fact sheet, file format, gap-filling and push, but replaces the per-sign llama.cpp request with one `claude -p` call per day that returns twelve readings as JSON. `hub.js` fetches the same `/sky/daily/<day>.json` the sky page uses and renders the chosen sign's reading in a new block above the "today" strip.

**Tech Stack:** Node 20+ built-ins (`node:test`, `child_process`), the installed Claude Code CLI (2.1.x), plain browser JS/CSS. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-03-daily-prose-claude-design.md` (read it first; it supersedes parts of `2026-09-17-daily-prose-design.md`).

## Global Constraints

Each line names its source.

- Claude writes the daily reading from the scheduled task on the Claude Code subscription; no API key, no `ANTHROPIC_API_KEY`. (Glenn, 2026-12-03)
- No scene; no run-on sentences. (Glenn, 2026-12-03)
- A reading is 100 to 130 words in one or two paragraphs; the validator publishes 80 to 170 words and rejects any sentence over 30 words. (Claude's judgement, approved in the spec)
- The reading states only sky facts present in the fact sheet. (Spec anti-goal; September design)
- `commonProblems`, `complete` and `servedAlias` in `tools/write_daily_prose.cjs` keep their behaviour and exports: the weekly newsletter tools and `tests/weekly-prose.test.cjs` use them. The weekly reading stays on Glimmer. (Codebase; spec non-goal)
- Output file format `{day, generated, model, signs}` and the push to `/opt/tarot-game/daily/` are unchanged. (Spec)
- Page copy must not say the reading is written "on our own hardware" once Claude writes it. (Claude's judgement, required by the change)
- Changed runtime files get new `?v=` cache keys. (Repository convention)
- Deploys follow `docs/deployment.md`: a `cp -al` release directory and an atomic `current` symlink swap, with the rollback line recorded. (Codebase)
- Open source dependencies only; this plan adds none. (Glenn's global rule)

## Review Focus

1. The `claude` CLI is logged out or over its usage limit: the writer must leave every existing day file untouched, log the reason, and exit non-zero without pushing anything new. Pinned in Task 2.
2. Claude wraps the JSON in a code fence or adds a sentence before it: the readings are still extracted. Pinned in Task 1 (`parseReadings`).
3. A day with no Moon aspects and no events for a sign: the prompt still carries that sign and a reading without any planet but the Moon validates. Pinned in Task 1.
4. Home page when the day file is missing, slow or malformed: the block shows the picker and the link to `/sky/`, never an error and never a stuck "loading". Pinned in Task 3.
5. A reading containing `<`, `&` or quotes: rendered as text on the home page. Pinned in Task 3.

## Prerequisite (Glenn, in person)

The CLI is currently logged out (`claude auth status` reports `loggedIn: false`; a headless call fails with "OAuth session expired"). Before Task 2's smoke step, Glenn runs `claude setup-token` (a long-lived subscription token, suited to a scheduled task) or `claude auth login`. Tasks 1, 3 and 4 do not need it.

---

### Task 1: The brief, the prompt and the validator

**Files:**
- Modify: `tools/write_daily_prose.cjs` (`RULES`, `EXAMPLE`, `validate`, `buildMessages`, `OPENINGS`, `PLACES`, `SETTINGS`)
- Test: `tests/daily-prose.test.cjs` (from line 108 down)

**Interfaces:**
- Produces: `RULES: string`; `EXAMPLES: string` (two readings, replaces `EXAMPLE`); `buildPrompt(sheet, only?) -> string` where `sheet` is `engine.factSheet(day)` and `only` is an optional array of lowercase sign names; `parseReadings(raw: string) -> {[lowercaseSign]: string}`; `validate(text, signSheet) -> null | string`.
- Removed: `buildMessages`, `EXAMPLE`, `OPENINGS`, `PLACES`, `SETTINGS` and their three tests.

- [ ] **Step 1: Replace the fixtures and tests for the new shape**

```js
const SHEET = {sign: 'Aries', ruler: 'Mars', moonSector: {house: 9, name: 'your travel-and-belief sector'},
  aspects: [{planet: 'Saturn', name: 'trine', planetSector: {house: 1, name: 'your sign'}, rulerInvolved: false}], events: []};
const GOOD = 'Discipline sits easily today. The Moon is in the part of your chart for travel and belief, in easy contact with Saturn in your own sign. The rule you set yourself last week holds without much effort, which is rare enough to notice. Nothing else in the sky leans on you.\n\nThe Moon is at first quarter, a phase that suits deciding and acting. Pick the plan you have carried longest and give it one real hour. Do not reopen the question of whether you have earned it. Book it before lunch.';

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
    [GOOD.replaceAll('Moon', 'luminary'), /Moon/],
    [GOOD.replace('holds without much effort', 'holds' + long + ' without much effort'), /sentence of \d+ words/],
    [GOOD + ' Good luck.', /luck/],
    [GOOD.replace('holds', 'will hold'), /will/],
    [GOOD.replace('Saturn', 'Venus'), /Venus/],
    [GOOD.replace('in your own sign', 'in Libra'), /Libra/],
    [GOOD.replace('before lunch', 'at 14:02'), /clock time/],
    [42, /string/]
  ];
  for (const [text, reason] of cases) assert.match(String(W.validate(text, SHEET)), reason, String(text).slice(0, 40));
});
test('validate publishes 80 to 170 words', () => {
  const words = n => 'The Moon is here. ' + 'Rest a while now. '.repeat((n - 4) / 4).trim();
  assert.equal(W.validate(words(80), SHEET), null);
  assert.match(W.validate(words(76), SHEET), /^76 words$/);
  assert.match(W.validate(words(172), SHEET), /^172 words$/);
});
test('the brief names no sign and no planet but the Moon, and the examples pass the validator shape', () => {
  for (const s of engine.signNames) assert.ok(!W.RULES.includes(s), `RULES names ${s}`);
  for (const p of ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']) assert.ok(!new RegExp(`\\b${p}\\b`).test(W.RULES), `RULES names ${p}`);
  assert.ok(!/scene/i.test(W.RULES));
  assert.equal(W.EXAMPLES.split('\n---\n').length, 2);
});
test('buildPrompt carries all twelve signs, or only the ones asked for, and leaks no Moon sign or date', () => {
  const sheet = engine.factSheet('2026-12-03');
  const all = W.buildPrompt(sheet);
  for (const s of engine.signNames) assert.ok(all.includes(`"${s.toLowerCase()}"`), s);
  assert.ok(all.includes(sheet.moon.phase));
  assert.ok(!/\d{4}-\d{2}-\d{2}|\d{2}:\d{2}/.test(all));
  const two = W.buildPrompt(sheet, ['aries', 'leo']);
  assert.ok(two.includes('"aries"') && two.includes('"leo"') && !two.includes('"taurus"'));
});
test('parseReadings reads bare JSON, fenced JSON and JSON after a preamble; garbage gives {}', () => {
  const obj = {aries: 'A.', leo: 'B.'}, json = JSON.stringify(obj), fence = '`'.repeat(3);
  assert.deepEqual(W.parseReadings(json), obj);
  assert.deepEqual(W.parseReadings(`${fence}json\n${json}\n${fence}`), obj);
  assert.deepEqual(W.parseReadings(`Here are the readings:\n${json}`), obj);
  assert.deepEqual(W.parseReadings('sorry'), {});
  assert.deepEqual(W.parseReadings(JSON.stringify({aries: 5, leo: 'B.'})), {leo: 'B.'});
});
```

Note for `buildPrompt`'s leak test: the Moon's sign name will legitimately appear as one of the twelve keys, so the Moon sign is withheld by omitting `moon.sign` from the facts, not asserted by string search.

- [ ] **Step 2: Run and see them fail**

Run: `node --test tests/daily-prose.test.cjs`
Expected: the new tests FAIL (`W.buildPrompt is not a function`, word-count reasons).

- [ ] **Step 3: Rewrite `RULES` and `EXAMPLES`**

`RULES` must say, in this order: the job (twelve short daily horoscopes, one per sign, from the fact sheet only); the shape (100 to 130 words, one or two paragraphs: a plain opening line about the day, the sky in ordinary words, what the Moon's phase suits, one closing imperative); sentence rules (at most one aspect per sentence, no sentence over 25 words, sector names are guidance to paraphrase such as "the part of your chart for friendships", not strings to repeat); variety (no two of the twelve open the same way; do not reuse phrasing from the examples); the kept prohibitions verbatim from the old `RULES` last paragraph minus "no quotation marks" (no "will", no predictions/promises, no medical, legal or financial advice, no sign but the reader's own, no planet or event outside that sign's facts, no clock times, degrees or dates, no em dashes, headings, lists or emoji); the phase guide sentence from the old paragraph three; and the output contract: one JSON object, keys the lowercase sign names given, values the reading with `\n\n` between paragraphs, nothing outside the JSON. `RULES` names no planet but the Moon and no sign.

`EXAMPLES` is two original readings for two different skies (one with a single aspect, one with none), joined by `'\n---\n'`, each passing `validate` against a matching sheet.

- [ ] **Step 4: Implement `buildPrompt`, `parseReadings` and the new `validate`**

`buildPrompt(sheet, only)`: `"Moon phase: <phase>\n\nFacts by sign:\n" + JSON.stringify({<lowercase sign>: {ruler, moonSector: name, aspects: [{planet, aspect, planetSector, rulerInvolved}], events: [{body, what, sector, rulerInvolved}]}})`, filtered to `only` when given, ending "Write one reading for each sign listed."

`parseReadings(raw)`: take the substring from the first `{` to the last `}`, `JSON.parse` in a try, keep only string values.

`validate(text, signSheet)`, in order: not a string; more than two blank-line-separated blocks or a newline inside a block → `'not one or two paragraphs'`; words outside 80..170 → `` `${words} words` ``; no final `.!?` → `'does not end in a full sentence'`; no `\bMoon\b` → `'does not mention the Moon'`; any sentence (split on `/(?<=[.!?])\s+/`) over 30 words → `` `sentence of ${n} words` ``; then `commonProblems` as today. The verbatim sector-name check is gone.

- [ ] **Step 5: Run the suite**

Run: `node --test tests/daily-prose.test.cjs tests/weekly-prose.test.cjs tests/weekly-proof.test.cjs`
Expected: PASS except the `parseArgs` and "failed HTTP request" tests, which Task 2 replaces.

- [ ] **Step 6: Commit**

`git add tools/write_daily_prose.cjs tests/daily-prose.test.cjs && git commit -m "feat(daily prose): a shorter brief with no scene, one prompt for twelve signs"`

---

### Task 2: Call Claude instead of llama.cpp

**Files:**
- Modify: `tools/write_daily_prose.cjs` (`parseArgs`, `main`, header comment; add `askClaude`)
- Test: `tests/daily-prose.test.cjs` (the `parseArgs` test and the "failed HTTP request" test near line 183)

**Interfaces:**
- Consumes: `RULES`, `EXAMPLES`, `buildPrompt`, `parseReadings`, `validate` from Task 1.
- Produces: `askClaude(model: string, system: string, prompt: string) -> Promise<string>`; `main(argv, ask = askClaude)`; `parseArgs` without `--endpoint`, with `model` defaulting to `'opus'`.

- [ ] **Step 1: Write the failing tests**

Replace the `parseArgs` expectations (`o.model === 'opus'`, no `endpoint` key, `--endpoint` throws `unknown argument`). Replace the HTTP test with three that call `W.main(['--from', '2026-12-03', '--days', '1', '--out', tmpdir], ask)` using a stub `ask`:

```js
const sheet = engine.factSheet('2026-12-03');
const reading = sg => `Today is steady for ${sg.sign}. The Moon is in ${sg.moonSector.name.replace(/^your /, 'the part of your chart called ')}. ` + 'Keep to one task and finish it. '.repeat(12).trim();
const full = () => JSON.stringify(Object.fromEntries(sheet.signs.map(sg => [sg.sign.toLowerCase(), reading(sg)])));

test('one call writes all twelve signs and records the model', async () => {
  let calls = 0;
  await W.main(args, async () => { calls++; return full(); });
  const f = JSON.parse(fs.readFileSync(path.join(tmpdir, '2026-12-03.json'), 'utf8'));
  assert.equal(calls, 1); assert.equal(Object.keys(f.signs).length, 12); assert.equal(f.model, 'opus');
});
test('a sign that fails validation is asked for again alone, up to three rounds', async () => {
  const seen = [];
  await W.main(args, async (model, system, prompt) => {
    seen.push(prompt);
    const all = JSON.parse(full()); if (seen.length === 1) all.leo = 'Too short.';
    return JSON.stringify(all);
  });
  assert.equal(seen.length, 2);
  assert.ok(seen[1].includes('"leo"') && !seen[1].includes('"aries"'));
});
test('when every call throws, an existing day file is left byte for byte and main rejects', async () => {
  fs.writeFileSync(file, before);                       // a kept file with three signs
  await assert.rejects(W.main(args, async () => { throw new Error('Failed to authenticate'); }), /Failed to authenticate/);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
});
```

- [ ] **Step 2: Run and see them fail**

Run: `node --test tests/daily-prose.test.cjs`
Expected: FAIL (`main` still calls `servedAlias`).

- [ ] **Step 3: Implement `askClaude` and the new `main` loop**

`askClaude`: write `system` to a file in `os.tmpdir()`, then `spawn('claude', ['-p', '--model', model, '--output-format', 'json', '--no-session-persistence', '--system-prompt-file', file], {cwd: os.tmpdir(), shell: true})` with `prompt` on stdin. Every argument is a plain token; nothing with spaces or quotes goes on the command line. Parse stdout as JSON; if `is_error` is true or the exit code is non-zero, throw `new Error(result)`; otherwise resolve `result`. Delete the temp file in a `finally`. Timeout 10 minutes.

`main(argv, ask = askClaude)`: no `/props` guard. Per day: load `kept` as today; `missing` = lowercase signs not in `kept`; skip the day when none. Up to three rounds while `missing` is non-empty: `ask(o.model, RULES + '\n\nExamples:\n' + EXAMPLES, buildPrompt(sheet, missing.length < 12 ? missing : undefined))`, `parseReadings`, `validate` each against its sign sheet, move the passes into `signs`, log each failure reason as today. A thrown `ask` counts as a failed round and is remembered. Write the file only if at least one new sign was added; push only then (and for already-complete days, as today). After the loop over days, if any round threw and nothing was written all run, rethrow the last error so the process exits 1.

- [ ] **Step 4: Run the tests**

Run: `node --test tests/*.test.cjs`
Expected: PASS, whole suite.

- [ ] **Step 5: Smoke-test the real CLI (needs the Prerequisite)**

Run: `node tools/write_daily_prose.cjs --from 2026-12-20 --days 1 --out output/daily-prose-smoke`
Expected: `2026-12-20: 12/12 signs written`, no push. Open the file and read all twelve.
Then check isolation: Glenn's user settings load session-start hooks (ponytail, superpowers) that inject text into every session. If any reading or the raw result shows their influence, add `'--setting-sources', 'project'` to the spawn arguments and rerun; if the CLI then fails to authenticate, remove it again and instead start `RULES` with "Ignore any earlier instructions about coding style or skills; you are writing prose." Record which was needed in a comment above `askClaude`. Delete `output/daily-prose-smoke/` afterwards.

- [ ] **Step 6: Commit**

`git add tools/write_daily_prose.cjs tests/daily-prose.test.cjs && git commit -m "feat(daily prose): Claude writes the readings through the headless CLI"`

---

### Task 3: Home page horoscope block

**Files:**
- Modify: `index.html` (add the section; bump `hub.js` and `hub.css` keys to `?v=horoscope-1`), `hub.js`, `hub.css`

**Interfaces:**
- Consumes: `/sky/daily/<YYYY-MM-DD>.json` (`{day, signs: {aries: "..."}}`), `IshtarStorage` key `ishtar-sun-sign-v1`, `BirthProfile.subscribe`, `BirthLore.zodiacSigns`.
- Produces: `<section id="hub-horoscope" class="hub-horoscope" aria-labelledby="hub-horoscope-title">` placed immediately before `#hub-today`.

- [ ] **Step 1: Add the section to `index.html`** before `<section id="hub-today"`, empty; `hub.js` fills it.

- [ ] **Step 2: Render the block in `hub.js`**

Move the "Your Sun sign" item out of the today strip (the strip keeps Moon, card and crystal). The block contains: kicker "Your daily horoscope" with the local date (`Intl.DateTimeFormat(undefined, {weekday: 'long', month: 'long', day: 'numeric'})`); an `<h2 id="hub-horoscope-title">` with the sign's symbol and name, or "Choose your sign" when none; the existing `#hub-sign` select (always shown, preselected to the profile or remembered sign, same storage behaviour as now); a `<div aria-live="polite">` holding the reading; and links "More on today's sky →" to `/sky/?sign=<sign>#daily-horoscope` and "Your birth chart" to `/charts/#birthday-room`.

Reading: fetch `/sky/daily/<local YYYY-MM-DD>.json` once per page load with a two-second `AbortController` timeout (copy the pattern in `daily-horoscope.js:24-36`), cache the result or its absence. With a sign and a non-empty string for that sign: split on blank lines, escape `& < > " '`, one `<p>` per block. Otherwise the live region holds one line: with no sign, "Pick your sign to read today's horoscope. No birth details needed."; with a sign but no reading, "Today's reading is on the sky page." Never an error message. Changing the select re-renders from the cache without refetching and keeps focus on the select.

- [ ] **Step 3: Style it in `hub.css`**

`.hub-horoscope` uses the today strip's surface (`var(--cream)`, `1px solid var(--line)`, `var(--shadow)`, the same padding clamp) with `margin: 4px 0 18px`; the reading at 16px/1.65, `max-width: 62ch`, colour `var(--ink)`; the title in Playfair like `.hub-today strong` at `clamp(24px, 3vw, 34px)`; the select and links keep a 44px hit area. `.hub-today` keeps its rules.

- [ ] **Step 4: Verify in a browser**

Copy a real file to `sky/daily/<today>.json` (create the folder; it is not committed), serve the repo root with `npx --yes http-server -p 8765 -c-1`, and check at 375px and desktop width:
- no sign stored: picker and the invitation line; choosing Sagittarius shows the reading in place and focus stays on the select;
- reload: Sagittarius is remembered and the reading shows without interaction;
- edit the file so `sagittarius` is `"<b>x</b> & y"`: the page shows that text literally (Review Focus 5);
- delete the file and reload: picker plus "Today's reading is on the sky page.", no console error (Review Focus 4);
- `node --test tests/pages.test.cjs` passes.
Remove `sky/daily/` afterwards and confirm `git status` shows only the three intended files.

- [ ] **Step 5: Commit**

`git add index.html hub.js hub.css && git commit -m "feat(hub): today's horoscope reads on the home page"`

---

### Task 4: Honest page copy and docs

**Files:**
- Modify: `daily-horoscope.js:18` (the `dh-method` third paragraph), `about.html:18`, `privacy.html:44`, `sky/index.html` (bump the `daily-horoscope.js` key), `docs/DAILY-HOROSCOPE.md`, `tests/daily-horoscope.test.cjs` if it asserts the old sentence

- [ ] **Step 1: Replace the disclosure sentence in `daily-horoscope.js`** with exactly:

"On most days the reading is written by Claude, an AI model made by Anthropic, from the positions and aspects this site computes for that day, and checked automatically before it is published. Only those sky facts are sent to the model; nothing about you or your visit is. When no reading is available, the shorter template reading appears instead."

- [ ] **Step 2: Bring `about.html` and `privacy.html` into line.** In each, find the sentence that mentions the language model or "our own hardware" and restate it with the same three facts: written by Claude (Anthropic), from computed sky facts only, no visitor data sent. Leave any sentence about the weekly newsletter reading as it is; that one is still written locally.

- [ ] **Step 3: Update `docs/DAILY-HOROSCOPE.md`**: add a dated section "Claude writes the reading (2026-12-03)" covering the one-call-per-day prompt, the new bounds, `askClaude`, the login prerequisite and the removed Glimmer guard; mark the superseded paragraphs of "The prose layer" as historical.

- [ ] **Step 4: Run** `node --test tests/*.test.cjs`. Expected: PASS.

- [ ] **Step 5: Commit**

`git add -A daily-horoscope.js about.html privacy.html sky/index.html docs/DAILY-HOROSCOPE.md tests && git commit -m "docs(daily): say plainly that Claude writes the reading"`

---

### Task 5: Review a batch, switch the nightly run, deploy

**Files:**
- Modify: `C:\Users\glenn\Scripts\daily-prose.ps1` (outside the repository), `docs/deployment.md`

- [ ] **Step 1: Review two days before anything is published.** Run `node tools/write_daily_prose.cjs --from <tomorrow> --days 2 --force --out output/daily-prose-review`. Read all 24 against `engine.factSheet(day)`: no invented aspect, no scene, no run-on, no two readings in a day opening alike, no phrase lifted from `EXAMPLES`. Fix `RULES`, never the readings, and rerun until a batch is clean. Show Glenn three of them before continuing.

- [ ] **Step 2: Edit `daily-prose.ps1`.** Remove the `N:` check, the `& $start -Quant glimmer ...` line and the `& $start -Quant iq3s ...` restore in `finally`; keep the `V:\tarot_game` check, the writer line, the backup pull, the buffer-depth exit code and the logging. Update the header comment. Run it once by hand and confirm the log ends `rc=0`.

- [ ] **Step 3: Deploy the static release** per `docs/deployment.md` (new `cp -al` release named `20261203-daily-claude-<short sha>`, replace the changed files, swap `current`). This goes first so the disclosure copy is true before any Claude-written reading is served.

- [ ] **Step 4: Replace the queued Glimmer readings.** Run `node tools/write_daily_prose.cjs --days 7 --force --push`.

- [ ] **Step 5: Verify live.** `https://ishtarinsights.com/sky/daily/<today>.json` reports `"model": "opus"`; the home page shows the reading for a chosen sign; `/sky/#daily-horoscope` shows the same text and the new disclosure; `schtasks /Query /TN "Ishtar-Daily-Prose"` still shows the task enabled.

- [ ] **Step 6: Record the release and its rollback line in `docs/deployment.md`, commit.**

`git add docs/deployment.md && git commit -m "docs(deploy): daily reading written by Claude, hub horoscope block"`
