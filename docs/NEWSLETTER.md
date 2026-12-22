# Newsletter operations

One email a week goes to the whole list through **MailPoet**, in a WordPress site of its own at
`news.ishtarinsights.com` on the same VPS. Each reader gets the week's sky and the reading for their own sign.
Glenn chose MailPoet on 2026-12-21; it replaces Mailchimp, which was used from 2026-09-18 to 2026-09-27 and whose
rules do not allow this kind of content. Design: `docs/superpowers/specs/2026-12-21-newsletter-mailpoet-design.md`.

**Nothing in this repo or on the server sends to the list. Glenn sends, by pressing Send in MailPoet.**

## The weekly routine

1. Sunday 04:30: `Ishtar-Weekly-Prose` writes, proofreads, builds, copies the issue to
   `/var/lib/ishtar-news/issues/<monday>/` and runs `ishtar-newsletter-draft <monday>`, which makes or replaces
   the draft `Ishtar Insights <monday>` and sends a test copy to each test address.
2. Glenn reads the test copy, opens the draft at `https://news.ishtarinsights.com/wp-admin`, and presses Send.

By hand, for a week that failed (the log says where):

- `node tools/review_weekly_prose.cjs` lists corrections the guards refused; `--accept <key>` or `--reject <key>`.
- `node tools/build_newsletter.cjs [--week YYYY-MM-DD] [--subject 1|2|3] [--push]` writes `issue.json`, its checksum
  and `preview.html` (every reader's version, desktop and phone) under `output/newsletter/<monday>/`. Exit codes: 0
  built; 1 not a Monday, no file, or the copy to the VPS failed; 4 the overview is not fit to send; 5 a sign is
  not; 6 one reader's email is over 90 KB (Gmail clips at about 102).
- `ssh vps ishtar-newsletter-draft <monday>` makes the draft again. It refuses a week that was already sent, an
  issue whose checksum is wrong, and any week while `ISHTAR_ADDRESS` is empty.

## How one draft becomes thirteen emails

The draft holds one code, `[ishtar:issue_2026_12_28]`. As MailPoet sends each email, the add-on
`server/mailpoet/ishtar-newsletter.php` (installed in `mu-plugins`) fills in the frame and the reader's own section
from the issue file. A reader with no sign gets an invitation to choose one. Do not edit the draft's text in
MailPoet: change the week's text here, build and draft again. Do not remove an issue folder whose email may still
be sending. The minute-by-minute MailPoet job refuses to run when the add-on is missing, so raw codes are never sent.

Everything the writer produces is escaped for HTML and stripped of `[` and `]`, so a reading cannot contain a code.

## Who is on the list

- The site's own table (`newsletter_subscriber`) is the source of truth: address, sign, permission, private token.
- Signup, sign change and leaving are passed on at once by `newsletter/mailpoet.py`. `manage.py sync_mailpoet`, from
  `/etc/cron.d/ishtar-app-mailpoet`, compares both sides every 10 minutes and repairs differences, including people
  who unsubscribed in MailPoet and addresses that bounced. It prints counts, never addresses. Errors:
  `/var/log/ishtar-mailpoet.err`. If MailPoet does not answer properly, it stops and changes nothing.
- A new person is `unconfirmed` until they press the link in MailPoet's confirmation email.
- **In MailPoet, unsubscribe people; never delete them.** A deleted person looks new to the sync and would be asked to
  confirm again.
- "Change your sign" in each issue opens `unsubscribe.html#<token>`, which is also the page for leaving. MailPoet's
  own "manage subscription" page is emptied on purpose: saving it would silently unsubscribe the reader.
- Consent version `2026-12-21-v3` names MailPoet. It is in `ishtar/settings.py`, `newsletter.js` and the three signup
  forms; `tests/newsletter-settings.test.cjs` keeps them equal.

### Turning the link on and off

Three lines in `/etc/ishtar-app.env` (then `systemctl restart ishtar-app`):

- `MAILPOET_URL=https://news.ishtarinsights.com`
- `MAILPOET_SECRET=` the same value as `ISHTAR_SECRET` in the news site's `wp-config.php`. **Empty turns the link off.**
- `MAILPOET_ONLY="one@example.com,two@example.com"` in quotes: only these are passed on or removed. **Empty means
  nobody.** `MAILPOET_ONLY="everyone"` opens it to the whole list, and the next run then sends every existing
  subscriber a confirmation email, so that needs Glenn's yes.

## The news site

- Built by `server/mailpoet/install.sh`, run as root on the VPS; safe to run again. Copy the files with
  `git archive <commit> server/mailpoet | ssh vps 'tar -x -C <new folder>'`. `.gitattributes` keeps their line
  endings right for the server.
- User, database and PHP pool of its own: `ishtar-news`, `ishtar_news`. Files `/var/www/news.ishtarinsights.com`,
  issues `/var/lib/ishtar-news/issues`, errors `/var/log/ishtar-news.err`, nightly dump at 03:35 to
  `/var/backups/ishtar-news` (14 kept). These hold addresses: never copy them into Git, Honcho or a log.
- `wp-config.php` holds `ISHTAR_ADDRESS` (the mailing address the law requires in each email), `ISHTAR_TEST_EMAIL`
  (one address, or several separated by commas), `ISHTAR_TEST_SIGN` and `ISHTAR_SECRET`. MailPoet approved the
  account on 2026-12-21.
- MailPoet's setup wizard replaces the sender's name with the WordPress username. Every draft sets it back to
  `ISHTAR_SENDER`, and the self-check fails if it is wrong.
- Glenn's password: `ssh -t vps ishtar-news-password`. It is not shown or stored.
- **MailPoet never updates itself**, because the add-on uses two of its internal parts. `ssh vps
  ishtar-news-update-mailpoet <version>` updates it, runs the self-check, and puts the old version and database back
  if the check fails. WordPress installs its own small security updates.
- Self-check: `wp ishtar check` renders all thirteen versions through MailPoet and compares every reading.
- Opens and clicks are not tracked, readers' time zones are not collected, and nginx keeps no access log: MailPoet's
  links carry the reader's address.
- Plain PHP mail is switched off on this site; email leaves only through MailPoet's sending service.
- To take it all down: empty `MAILPOET_SECRET`, then remove `/etc/cron.d/ishtar-news`. The main site keeps working.

Mail to `newsletter@ishtarinsights.com` is forwarded by ImprovMX to Glenn; the domain's mail records are in the
Bluehost portal under Domains, Advanced DNS.

**Signup is closed since 2026-12-21 (Glenn's decision), because nothing is being sent.** The fields on `/charts/`,
`/eastern/` and `/numerology/` sit in `<div hidden data-newsletter-closed>`, and the account page shows its
newsletter card only to someone already subscribed, so they can leave. The API and existing signups are unchanged.
To reopen: remove the three wrappers, remove the `.hidden` line in `account.js` `render` and the `hidden` on the card
in `account/index.html`, rekey `account.js`, and delete the "signup is closed" test in `tests/pages.test.cjs`.

## Weekly reading (piece 2, 2026-09-18)

Spec: `docs/superpowers/specs/2026-09-18-newsletter-weekly-reading-design.md`. Measurements:
`docs/superpowers/plans/2026-09-18-newsletter-weekly-reading-probe.md`. Nothing here sends email;
the builder reads the file this produces.

- **Facts.** `weekSheet(monday)` in `daily-horoscope-engine.js`: Monday 00:00 UTC to the next Monday. Headline
  events only (lunar quarters, planets changing sign, stations, eclipses) plus an always-present backdrop: the
  Moon waxing or waning, and where the Sun, Mercury, Venus, Mars and a Jupiter or Saturn ruler are as the week
  opens. A placement whose planet changes sign that week carries `until: <weekday>`.
- **Writer.** `node tools/write_weekly_prose.cjs [--week YYYY-MM-DD] [--force]`. Since 2026-12-21 Claude writes
  the text, through the same headless CLI call as the daily horoscope (`askClaude`; login notes in
  `docs/DAILY-HOROSCOPE.md`). It was Muse Glimmer before. Twelve sign readings, one overview, three
  subject lines and a preview. Since 2026-12-21 (Glenn: more variety, and "a little short") a sign reading is 250 to
  290 words in two or three paragraphs, the order of its parts is free, and each request shows the readings
  already written that week plus the same sign's reading from last week, to be avoided (`validateSign` publishes
  200 to 340 words). Three attempts a block; a block that fails is left out; a re-run fills only what
  is missing; `--force` rewrites everything and drops the proof. Exit 0 = ten or more signs and the overview,
  1 = not a Monday, 2 = Claude out of reach (three failed requests in a row; run `claude auth login`, then run
  the writer again and it fills the gaps), 3 = a weak week.
- **Proofreader.** `node tools/proof_weekly_prose.cjs [--week YYYY-MM-DD]`. Since 2026-12-21 (Glenn's request) a
  second Claude model, `sonnet`; it was local Qwen before. It refuses a week that its own model wrote, so the
  writer never marks its own work. Judges each block against the facts it was written from. A fail moves the text to
  `rejected` and out of the issue. A pass may come with a correction, which is kept only if it passes the
  block's validator, leaves every fact word (weekdays, planets, signs, sectors, phase and direction words,
  numbers) in place and in order, and changes at most 8% of the words; the writer's text is then kept under
  `originals`. Same exit codes, counting blocks that hold a current pass.
- **Both default `--week` to the next Monday on or after today (UTC)**, so on a Sunday they agree.
- **File.** `output/weekly-prose/<monday>.json` (git-ignored):
  `{week, generated, model, overview, signs: {aries: ...}, subjects: [3], preview, proof: {model, checked,
  blocks: {<key>: {verdict, reason, edited, sha}}}, originals, rejected}`. Keys are the lowercase signs,
  `overview` and `subjects`. **A block is fit to send only when its verdict is `pass` and its `sha` equals the
  sha256 of the block's current text** (for `subjects`: of `JSON.stringify({subjects, preview})`). The builder
  treats anything else as missing: a missing sign or overview means no issue, missing subjects mean a plain
  dated subject.
- **Schedule.** Task `Ishtar-Weekly-Prose`, Sundays 04:30 local, after the nightly daily run. `wscript.exe`
  runs `C:\Users\glenn\Scripts\weekly-prose-hidden.vbs`, which runs `weekly-prose.ps1` hidden: check
  `V:`, write, proofread, build, copy to the VPS, make the MailPoet draft. It no longer touches the local AI server. Log:
  `C:\Users\glenn\Scripts\weekly-prose.log`. Result 0 means the draft exists and
  the test copy was accepted; anything else means it stopped, and the log says where.
- **Repairing a weak week by hand.** Run the writer (it fills only the gaps, including blocks the proofreader
  rejected), then the
  proofreader (it judges only text it has not judged). Read `rejected` first: the reason names the sentence.
- **Why Glimmer went (2026-12-21).** The 12-13 and 12-20 runs failed: Glimmer's 13 GB file was read through
  `N:`, which keeps a copy of what it reads on `C:`, and `C:` filled up part way. Glenn had already moved the
  daily reading to Claude on 2026-12-03.
- **Measured 2026-12-21, with Claude (`opus` writes, `sonnet` proofreads), week 2026-12-28.** Writer: 14 of 14
  blocks passed the code checks first time, 262 s. Proofreader: 7 of 7 planted errors caught (weekday, sector,
  planet, Moon direction, a promise, medical advice, a doom sentence), each reason naming the sentence; 14 of 14
  real blocks passed with one hyphen corrected, 84 s. One week only.
- **Measured 2026-12-21, longer and more varied brief, same week.** 266 to 299 words a sign, 394 s to write, 98 s to
  proofread. Six-word phrases shared by three or more signs: 30 before, 24 after, and the most common went from 12
  signs to 9. The proofreader failed three signs for saying the Moon starts waning on Monday; the brief now rules
  that out, and the rewritten signs passed. `weekly-prose.ps1` repeats write and proofread up to three times, since
  one failed sign stops the issue.
- **Measured 2026-09-18, with Glimmer and Qwen.** Writer: 39 of 42 blocks pass the code checks first time, 42 of 42 written, five to
  eight minutes a week. Proofreader: 6 of 6 seeded errors caught, 12 of 12 readings with a real error caught,
  0 of 49 clean blocks failed, six to eight minutes a week. The code checks exist because the first run passed
  every check while wrong in 24 readings; read the probe file before loosening one.
- **What the reader should be told** (piece 3): one model writes the newsletter and a second proofreads it.

## Pictures

Images live under `assets/newsletter/` on the site and the email hot-links them: `masthead.jpg`,
`moon-arc.jpg`, `signs/<sign>.jpg` (1200×520, shown at 600×260) and `glyphs/<sign>.png`. They are JPG and PNG
because Outlook on Windows shows neither WebP nor CSS background images. To re-roll a banner:
`node tools/make_sign_art.cjs <sign> --force` (needs `OPENAI_API_KEY`; about one image's cost), then
`node tools/compose_sign_banners.cjs <sign>`, look at it, commit, and make a static release. Each banner carries
its sign's **true constellation**, drawn from `tools/data/zodiac-figures.json` (derived from d3-celestial,
BSD-3-Clause; rebuild with `tools/build_zodiac_figures.cjs` from the two source files kept, untracked, in
`output/imagegen/newsletter/`). Masters stay local; `prompts.json` is tracked.

## Private export

From an authorized shell, stream CSV over SSH to a private local destination:

```powershell
ssh vps 'cd /opt/ishtar-app/app && set -a && . /etc/ishtar-app.env && set +a && DJANGO_DB_PATH=/var/lib/ishtar-app/db.sqlite3 sudo -u ishtar-app -E /opt/ishtar-app/venv/bin/python manage.py export_subscribers' > C:/Users/glenn/ishtar-newsletter-private.csv
```

CSV includes an unsubscribe URL. Spreadsheet formula-leading email addresses are prefixed
with an apostrophe for spreadsheet safety; handle that prefix when importing such addresses.
No export was generated during setup. This is not an automated backup service.

## Checks

- `node --test tests/*.test.cjs` covers the builder, the pages and the add-on (it runs `tests/mailpoet-addon.php` when
  PHP is installed).
- `cd server/ishtar && .venv/Scripts/python.exe manage.py test newsletter` covers signup, sign change, leaving and the
  sync.
- Older signup service on port 8137: retired 2026-09-10, kept only for rollback (`docs/deployment.md`).
