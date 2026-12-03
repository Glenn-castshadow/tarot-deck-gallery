# Daily horoscope: Claude as the writer, a shorter reading, and a place on the home page

**Date:** 2026-12-03. **Status:** awaiting Glenn's approval. Supersedes the writer, brief and
length in `2026-09-17-daily-prose-design.md`; the fact sheet, the file format, the push, the nginx
location and the page fallback in that design are unchanged.

## Why

Glenn, 2026-12-03: the horoscope is not exposed well on the home page; the scene "feels random
and out of place"; "the writing itself isn't great"; the Sagittarius reading "feels like a long
run-on sentence". Reading the twelve for that day confirmed it and found the cause mostly in the
brief: it forces one sentence to carry every aspect with verbatim sector names, demands a
140-word invented scene, and ships one example that the model copies.

## Goals, non-goals, anti-goals

- Goal: a reading someone enjoys and understands in one pass, about 100 to 130 words.
- Goal: the reading itself is visible on the home page.
- Non-goal: the weekly newsletter reading. It keeps Glimmer and its own tools for now.
- Non-goal: personal natal readings, a shared "today's sky" paragraph (offered, not chosen).
- Anti-goal: a reading that states sky facts the fact sheet does not contain.

## Approaches considered

1. New brief, keep Muse Glimmer 30B. Free and local; fixes the scene and run-ons, prose stays flat.
2. **New brief, Claude writes it, run from the nightly scheduled task on Glenn's Claude Code
   subscription. Chosen by Glenn ("2. and scheduled task, not API").** Reverses the September
   "no hosted API, local model only" decision for the daily reading.
3. One shared sky paragraph plus a few lines per sign. Not chosen.

## Design

Each item is marked with whose decision it is.

**Writer (Glenn: Claude, scheduled task, no API key).** `tools/write_daily_prose.cjs` stops
calling llama.cpp and runs the installed `claude` CLI headless (`claude -p`, prompt on stdin).
Claude's calls:
- One call per day, not per sign, returning a JSON object of twelve readings. The model then sees
  all twelve and can vary the openings, which replaces the rotating OPENINGS/PLACES/SETTINGS hints.
- Model `opus` by default, `--model` to change. The volume is one call a night.
- The `/props` Glimmer guard goes. The file's `model` field records what wrote it.
- A sign that fails validation is retried in a follow-up call for the failed signs only, up to
  three attempts, then omitted as today. The gap-filling on later runs stays.
- No Glimmer fallback. The seven-day lookahead and the template reading already cover a failed
  night (CLI logged out, usage limit).

**Brief (Glenn: no scene, no run-ons; the rest Claude's).** One reading is 100 to 130 words in
one or two paragraphs: a plain opening line about the day, the sky in ordinary words, what it
suits, one closing instruction. No scene. At most one aspect per sentence. Sector names become
guidance ("friendships and groups"), not strings that must appear verbatim. Two example readings
for different skies instead of one, with an instruction not to reuse their phrasing. Kept from
the old brief: write only from the fact sheet, second person, present tense, no "will", no
predictions, no sign but the reader's own, no clock times or degrees, no em dashes.

**Validator (Claude's).** Words 80 to 170. No sentence over 30 words. Mentions the Moon. The
verbatim sector-name check is removed. `commonProblems` is untouched, so the weekly tools are
unaffected. Tests in `tests/daily-prose.test.cjs` change with it.

**Nightly run (Claude's).** `C:\Users\glenn\Scripts\daily-prose.ps1` loses the Glimmer load, the
Qwen restore and the `N:` check; the writer, the backup pull and the buffer-depth exit code stay.
First run uses `--force` for today onward so the queued Glimmer readings are replaced.

**Home page (Claude's proposal, not yet confirmed by Glenn).** The horoscope leaves the four-item
"today" strip and gets its own block directly under the hero, above the strip:

```
YOUR DAILY HOROSCOPE · Thursday 3 December
[ ♐ Sagittarius ▾ ]
Friends come through today, and one of them says the thing you
needed to hear. The Moon is in the part of your chart for ...
                                        More on today's sky →
```

With a sign known (birth profile or a remembered pick) the full reading shows. With none, the
block shows the sign picker and one line inviting a choice; picking renders the reading in
place. `hub.js` fetches the same `/sky/daily/<day>.json` the sky page uses, and shows nothing
but the picker and a link to `/sky/` when the file is missing. The strip keeps Moon, card and
crystal.

**Honesty of the page copy (Claude's; required by the change).** "written by a language model
running on our own hardware" in `daily-horoscope.js`, and the matching lines in `about.html` and
`privacy.html`, become false. They change to say the reading is written by Claude, an AI model
from Anthropic, from positions the site computes, and checked automatically before publishing.
Only computed sky facts are sent to the model; nothing about any visitor.

**Docs and cache keys.** `docs/DAILY-HOROSCOPE.md` and `docs/deployment.md` updated; changed
runtime files get new `?v=` keys (repository convention).

## Left to the builder

The exact brief wording and the two examples (reviewed against a two-day batch before the first
push, as in September); the home block's styling within the existing hub look.
