# Daily horoscope

The `/sky/#daily-horoscope` section offers all twelve tropical signs without an account or birth details. The existing birth-profile flow supplies its Sun sign (including its birthday-only approximation when no full chart is available). A manual selection remains selected across profile updates; “Use my birth sign” restores automatic selection. Clearing the profile removes that shortcut. Sign selection stays in page memory.

`daily-horoscope-engine.js` uses the vendored Astronomy Engine and NatalEngine placement helper. For each device-local calendar date it samples the geocentric tropical sky at **12:00 UTC**. One date’s sky is cached in memory. The selected sign is the first whole-sign solar house; the Moon supplies the headline and mood, Venus relationships, Mercury work, Sun growth, and Mars the action. Phase and illumination come from Astronomy Engine. All interpretation copy is original. The reflection question rotates by calendar day and sign. Slow-moving placements mean some themes intentionally repeat; these are general symbolic readings, not personal natal transit predictions.

`daily-horoscope.js` follows the existing attach pattern and updates at local midnight, on returning to a visible tab, and at most once a minute for device clock/time-zone changes. Dates outside 1901–2100 show a retry state. Controls remain in place when readings refresh, preserving keyboard focus. The section participates in mobile disclosures and hash navigation. There are no cookies, storage keys, or services; the one network call is a same-origin GET for the day's prose paragraph, described in "The prose layer" below.

Validation: `node --test tests/daily-horoscope.test.cjs` covers all signs, house wrapping, existing ephemeris agreement, deterministic readings, daily rollover, leap days and bounds, local date keys, and cache isolation. Run `node --test tests/*.test.cjs` for the JavaScript regression suite.

## Claude writes the reading (2026-12-03)

Design: `docs/superpowers/specs/2026-12-03-daily-prose-claude-design.md`. This section is current;
where it disagrees with "The prose layer" below, this one wins. The fact sheet, the day file
format, the push, the nginx location and the page fallback described below are unchanged.

Glenn found the Glimmer readings poor: the invented scene "feels random and out of place" and the
sky sentence read as one long run-on. Both came mostly from the old brief. Since 2026-12-03 the
reading is written by Claude through the headless Claude Code CLI (`claude -p`) on Glenn's
subscription login. There is no API key. This reverses the September "local model only" decision
for the daily reading. The weekly newsletter's writer and proofreader followed on 2026-12-21 (`docs/NEWSLETTER.md`).

- **One call per day, twelve readings.** `buildPrompt(sheet, only)` sends every sign's facts and
  the Moon's phase; the reply is one JSON object keyed by lowercase sign, read by `parseReadings`
  (which tolerates a code fence or a sentence around the JSON). Seeing all twelve lets the model
  vary its own openings, which replaced the rotating opening, setting and place hints.
- **The brief** (`RULES`, with two `EXAMPLES`): 160 to 200 words in two paragraphs (100 to 130 until 2026-12-21,
  when Glenn found them "a little short"), no
  scene and no invented people or objects, at most one aspect per sentence, sector names
  paraphrased instead of repeated verbatim.
- **Yesterday's readings** go into the prompt too, so a sign's reader does not meet the same opening,
  Moon wording or closing task two days running.
- **`validate`** publishes 130 to 240 words, at most two paragraphs, no sentence over 30 words,
  must mention the Moon, and then applies `commonProblems` unchanged. The verbatim sector-name
  check is gone.
- **Retries.** Signs that fail are asked for again on their own, up to three rounds, then omitted
  as before; a later run fills the gap. If no call succeeds at all (CLI logged out, usage limit)
  the writer leaves existing files untouched and exits 1.
- **`askClaude`** writes the brief to a temp file and passes it with `--system-prompt-file`; the
  facts go on stdin. Nothing with spaces or quotes is put on the command line because the npm shim
  needs a shell on Windows. It runs from the temp folder so no project `CLAUDE.md` is read.
- **Login.** The CLI must be signed in as Glenn for the nightly task: `claude auth login` stores
  the subscription login, and `claude auth status` shows the state. (`claude setup-token` only
  prints a token, which would have to be set as `CLAUDE_CODE_OAUTH_TOKEN` in the task's
  environment; it is not used here.) A call that hangs is killed, process tree and all, after ten
  minutes, so the backup pull and the buffer check in `daily-prose.ps1` still run. A logged-out night costs
  nothing while the seven-day buffer lasts; `daily-prose.ps1` exits 1 when the buffer runs short.
- **The `/props` Glimmer guard is gone.** The file's `model` field records what wrote it.
- **The home page** (`hub.js`, `#hub-horoscope`) reads the same `/sky/daily/<day>.json` and shows
  the chosen sign's reading above the today strip; with no file it links to the sky page.
- **The sign pages** (`/sky/signs/<sign>/`, `sign-today.js`, since 2026-12-21) read the same file for the
  reader's local date and show that sign's reading above the picture, crediting Claude. With no file or no
  reading for the sign they point to the sky page. `reference-pages.css` reserves the height of a usual reading
  so the page does not jump; revisit it if the length in `RULES` changes.
- **Disclosure.** The sky page, About and Privacy say the reading is written by Claude from
  computed sky facts and that nothing about the visitor is sent.

## The prose layer (2026-09-17, partly superseded above)

Design: `docs/superpowers/specs/2026-09-17-daily-prose-design.md`.

On most days the reading is one paragraph written by Muse Glimmer 30B (Apache 2.0) on Glenn's
llama.cpp server, never by a hosted API. `DailyHoroscopeEngine.factSheet(day)` computes what the
model may say: the Moon's sector for each sign (twelve plain-language `sectorNames`), every exact
Moon aspect that UTC day to Mercury through Pluto (`SkyCalendarEngine.moonAspects`) with the
partner's sector, the day's ingresses and stations (Sun and Mercury through Pluto; Moon ingresses
and Chiron excluded) with their sectors, the classical ruler and whether it is involved. The Moon's
sign is withheld from the model because the brief bans every sign name but the reader's own.

`tools/write_daily_prose.cjs` refuses to run unless `/props` reports the Glimmer alias, then asks
for one reading per sign per day: three paragraphs (the sky, a scene, the advice) separated by a
blank line, 250 to 300 words in all. The length was 80 to 110 words in one paragraph until
2026-09-18, when Glenn asked for the longer reading. The brief itself asks for 280 to 320 because
Glimmer lands about a tenth under the figure it is given. `max_tokens` is 2500 — Glimmer's
`reasoning_content` runs 300 to 400 tokens before it starts writing, so a tighter budget was
observed to leave the text empty or truncated mid-sentence. Each sign is a separate request
with no view of the other eleven, so `buildMessages` appends a rotating hint by sign (four opening
kinds by two scene settings, and one of thirteen places for the scene rotated by sign and day)
rather than asking the model for variety it cannot see. `validate`
keeps 150 to 350 words as the hard bounds it will publish (wider than the brief on purpose: a short
reading is still better than the template fallback, and a 120-word ceiling left Taurus out of
2026-09-23 after three attempts), checks the text is at most three blocks separated by a blank line,
ending in `.`, `!` or `?` (a truncation guard), names the Moon and its sector, uses no forbidden
phrase or "will", names no planet or sign outside the sheet, and uses no em dash, clock time or
degree. A request or network error counts as one failed attempt, the same as a validation failure,
not an abort of the run; each sign gets up to three attempts and is omitted from the day's file if
all three fail. An omission is a gap, not a verdict: a later run over the same day (the nightly
task revisits its whole seven-day window) keeps the signs the file has and asks only for the ones it
lacks; `--force` rewrites the whole day. Output is `output/daily-prose/<day>.json` (gitignored):
`{day, generated, model, signs: {aries: "...", ...}}`. `--push` streams each file over `ssh vps`
into `/opt/tarot-game/daily/`, which nginx serves at `/sky/daily/`. The nightly task on
GLENNHOMEPC (`Ishtar-Daily-Prose`, 03:30, wscript shim) writes seven days ahead, so a night the PC
is off changes nothing.

Timing measured on the RTX 5080: two days of twelve signs (24 paragraphs; a retried sign adds more
requests than that) took about 8.5 minutes, so the nightly seven-day run takes roughly 30 to 45
minutes, not the five minutes the design estimated before any run had been timed.

The first batch review (two days, 24 paragraphs) found no factual errors; `RULES` was tuned over
three rounds against template tics before that review. One tic remains — a recurring kitchen-table
scene, and "a partner" reached for as the default person — and is parked to revisit after a week of
live output rather than tuned against two days of samples. `RULES` lives in
`tools/write_daily_prose.cjs` and is read fresh on each run, so changing it needs no deploy: the
writer runs on Glenn's PC, not on the VPS or in a build step.

`daily-horoscope.js` fetches `/sky/daily/<day>.json` once per calendar day with a two-second
timeout and draws once after it settles; sign changes read the cached result. With a reading the
lens cards, title, overview and action are replaced by `<p class="dh-prose">`, whose
`white-space: pre-line` turns the blank lines into paragraph breaks; the dateline, phase
line and question stay. Without one (404, timeout, bad JSON, missing sign) the markup is byte for
byte today's template reading. This is the page's only network request and it carries finished
copy, not positions. The disclosure text in "How your daily reading is made" tells the reader the
paragraph is written by a language model running on our own hardware, and that the shorter
template reading appears on days none is available.

The forbidden-phrase, future-tense, entity and typography checks live in `commonProblems`, which the weekly newsletter tools share (docs/NEWSLETTER.md, "Weekly reading"); since 2026-09-18 it also rejects `shall`, `won't`, any `...'ll` contraction and a spaced en dash.

Validation: `node --test tests/daily-prose.test.cjs tests/daily-horoscope.test.cjs`.
