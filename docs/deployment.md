# VPS deployment

## 2026-12-21 MailPoet link on, newsletter signup open

Deployed `36411ce` at Glenn's request ("add the names that were in the mailchimp list to mailpoet"; "turn back on the
newsletter signup"; "Confirmed, do both").

- `/etc/ishtar-app.env` has `MAILPOET_URL`, `MAILPOET_ONLY="everyone"` and `MAILPOET_SECRET`. The
  three unused `MAILCHIMP_*` lines were removed later the same day. To turn the link off, empty `MAILPOET_SECRET` and restart `ishtar-app`.
- The Mailchimp audience held the same 5 people as the site's own table. Two were added first and confirmed; the other
  three never confirmed Mailchimp's email and were each sent one MailPoet confirmation email.
- Signup form back on `/charts/`, `/eastern/` and `/numerology/`; newsletter card back on the account page.

**Release.** `/opt/tarot-game/releases/20261221-signup-open-36411ce`, a `cp -al` copy of `20261221-mailpoet-051acd9` with
5 files replaced. Rollback (hides signup again):
`ln -sfn /opt/tarot-game/releases/20261221-mailpoet-051acd9 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `account.js?v=newsletter-open-1` on `/account/`.

**Validation.** Node suite 799 of 799. All 5 served files match the commit; the previous release was confirmed untouched.
A throwaway address signed up through the live form at phone size, was confirmed from its email, and left through the
site's unsubscribe interface; MailPoet followed each step. Not checked: a send to the whole list, unsubscribing from a real issue, and
the account page's newsletter switch while signed in.

## 2026-12-21 MailPoet replaces Mailchimp, link still off

Deployed `051acd9` at Glenn's request ("Install it"; "Merge and publish"). Three parts, in this order:

1. **News site** `https://news.ishtarinsights.com`: WordPress 7.2 with MailPoet 5.48.0, built by
   `server/mailpoet/install.sh`. How it works and how to run it: `docs/NEWSLETTER.md`.
2. **Account service**: `/api/newsletter/sign` added, an unknown unsubscribe link now answers 400, `sync_mailpoet`
   replaces `sync_mailchimp`. No migration. `MAILPOET_SECRET` is **not set**, so nothing is passed to MailPoet. The three
   `MAILCHIMP_*` lines stayed in `/etc/ishtar-app.env` until the release above; no code reads them.
3. **Static files**: `unsubscribe.html` is now "Your newsletter" (change sign or leave); consent version
   `2026-12-21-v3`; privacy wording. Signup stays closed.

**Release.** `/opt/tarot-game/releases/20261221-mailpoet-051acd9`, a `cp -al` copy of
`20261221-longer-readings-d9a3753` with 8 files replaced. Rollback, static files first:
`ln -sfn /opt/tarot-game/releases/20261221-longer-readings-d9a3753 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`,
then the service: `rsync -a --delete /opt/ishtar-app/before-mailpoet-26d2b40/app/ /opt/ishtar-app/app/ && systemctl restart ishtar-app`
and `rm /etc/cron.d/ishtar-app-mailpoet`. Do not put the old Mailchimp cron file back.

**Cache keys.** `newsletter.js?v=5`, `unsubscribe.js?v=4`.

**Validation.** Node suite 799 of 799, Django 102 of 102. All 8 served files match the commit; the previous release was
confirmed untouched; the subscriber count did not change. On the live site an old link gets a clear message for both
changing the sign and leaving. News site: self-check passes for all 13 versions, a failed MailPoet update rolls back, a
missing add-on stops sending, every other site on the server answers as before. **Not checked:** real delivery, and a
sign change by a real reader; both belong to the live test after MailPoet approves the account.

## 2026-12-21 Google Search Console

Deployed `58bc6a8` at Glenn's request ("Set up Google Search Console next"). One file added; no page changed.

- Property `https://ishtarinsights.com/` (URL prefix), in the Castshadow Google account that also holds Odd Seam and
  Whiskey Scene. Reports: <https://search.google.com/search-console?resource_id=https://ishtarinsights.com/>.
- Ownership is proven by `google587b774a7053900d.html` at the site root. **Keep it published**: Google rechecks it. A test
  in `tests/pages.test.cjs` fails if it goes missing.
- `sitemap.xml` submitted and read the same day: status Success, 267 pages found.

**Release.** `/opt/tarot-game/releases/20261221-search-console-58bc6a8`, a `cp -al` copy of
`20261221-sign-titles-7f0c3dd` with that file added. Rolling back removes the file, so put it back afterwards. Rollback:
`ln -sfn /opt/tarot-game/releases/20261221-sign-titles-7f0c3dd /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Validation.** Suite 791 of 791; the served file matches the commit; the previous release was confirmed untouched.

## 2026-12-21 Horoscope in the sign page titles

Deployed `7f0c3dd` at Glenn's request ("Add the horoscope to the sign page titles next"; "Commit, publish and push to
GitHub"). Only the twelve `/sky/signs/<sign>/` pages changed.

- Title: "Leo horoscope today, plus dates, element and ruler". The description leads with today's horoscope, then the
  dates, modality, element and ruler, and is never cut short. Both come from `signPages()` in
  `tools/build_reference_pages.cjs`; a test in `tests/reference-pages.test.cjs` holds them to it.

**Release.** `/opt/tarot-game/releases/20261221-sign-titles-7f0c3dd`, a `cp -al` copy of
`20261221-scroll-to-reading-3fc932c` with 12 files replaced. Rollback:
`ln -sfn /opt/tarot-game/releases/20261221-scroll-to-reading-3fc932c /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Validation.** Suite 790 of 790. All 12 served files match the commit; the previous release was confirmed untouched. On
the live site each page's title matches its preview title, structured data and share button, and its reading loads.

## 2026-12-21 Buttons scroll to the reading they draw

Deployed `3fc932c` at Glenn's request (he reported that **Read my sky** left the page at the form; "Commit, publish and
push to GitHub"). Static files only.

- Read my sky and the other draw, cast, compare, update and sample buttons scroll to their result at every screen size
  (`RESULTS` in `mobile-sections.js`; see "Buttons that draw a reading" in `docs/MOBILE-SECTIONS.md`). A form that only
  shows an error leaves the page where it is.
- `#cx-transits`, `#cx-synastry` and `#cx-bazi` land on the chosen view, not the top of the section.
- Planetary hours no longer redraws when the city is not recognised.

**Release.** `/opt/tarot-game/releases/20261221-scroll-to-reading-3fc932c`, a `cp -al` copy of
`20261221-share-buttons-db6196f` with 12 files replaced. Rollback:
`ln -sfn /opt/tarot-game/releases/20261221-share-buttons-db6196f /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `mobile-sections.js` and `celestial-extras.css` `?v=results-1`, `celestial-extras.js?v=8`,
`planetary-hours.js?v=3`.

**Validation.** Suite 789 of 789. All 12 served files match the commit; the previous release was confirmed untouched. On
the live site every listed button was pressed at 375 and 1366 pixels wide with smooth scrolling on: each result stopped
20px from the top of the screen or the menu, and three form errors left the page still. Not checked: a real phone or
Safari.

## 2026-12-21 Share buttons

Deployed `db6196f` at Glenn's request ("Add the sharing buttons next"; "Commit, publish and push to GitHub"). Static
files only.

- New `share.js`: opens the visitor's own share menu, or copies the link where there is none. Buttons sit on today's
  horoscope (home and sky page), the daily card, today's crystal, the big three on `/charts/` and every single card,
  hexagram, sign and crystal page. No third-party scripts; see "Sharing" in `docs/SITE-STRUCTURE.md`.
- `privacy.html` has a "Sharing" section.
- The link under today's crystal was the browser's default blue; it is now plum.

**Release.** `/opt/tarot-game/releases/20261221-share-buttons-db6196f`, a `cp -al` copy of
`20261221-short-lists-2f554c0` with 276 files replaced and `share.js` added. Rollback:
`ln -sfn /opt/tarot-game/releases/20261221-short-lists-2f554c0 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `share.js?v=1`; `site-shell.css`, `hub.js`, `daily-horoscope.css`, `crystals.css` and `celestial-room.css`
`?v=share-1`; `daily-horoscope.js?v=6`, `tarot.js?v=13`, `crystals.js?v=6`, `natal-room.js?v=13`.

**Validation.** Suite 788 of 788 before the last two stylesheet edits, then the page, share, hub, crystal and shell tests
again. All 277 served files match the commit; the previous release was confirmed untouched. On the live site every kind
of button was pressed at phone and desktop size with a stand-in for the share menu and clipboard: right text and link
each time, no script errors, failed files or sideways scroll. Not checked: a real phone's share menu, Safari, or how
previews look inside other apps.

## 2026-12-21 Shorter lists on phones, square crystal pictures

Deployed `2f554c0` at Glenn's request ("Shorten the long phone lists next"; "Commit, publish and push to GitHub").
Static files only.

- On phones the crystal library starts with 20 of 100, the deck archive with 6 of 32 and the card browser with 12 of 79,
  each with a **Show more** button (`MobileSections.showFirst`; see "Long lists" in `docs/MOBILE-SECTIONS.md`). Desktop
  and print keep the full lists.
- The look-up pages (`/tarot/cards/`, `/divination/i-ching/`, `/sky/signs/`) use two columns on phones.
- Crystal pictures on `/crystals/` were drawn 86x320 instead of square at every screen size: the `height` attribute beat
  `aspect-ratio` until `.crystal-image` got `height: auto`.

**Release.** `/opt/tarot-game/releases/20261221-short-lists-2f554c0`, a `cp -al` copy of `20261221-text-12px-e05906e`
with 272 files replaced. Rollback:
`ln -sfn /opt/tarot-game/releases/20261221-text-12px-e05906e /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `mobile-sections.js` and `.css` `?v=show-more-1`, `crystals.js?v=5`, `crystals.css?v=min12-2`,
`deck-archive.js?v=5`, `tarot.js?v=12`, `reference-pages.css?v=5`.

**Validation.** Suite 784 of 784. All 272 served files match the commit; the previous release was confirmed untouched.
On the live site all three lists were opened to the end at phone size, filtered, and checked on desktop and in print;
closing the card viewer on a later card opens the list that far. No script errors, failed files or sideways scroll. Not
checked: a real phone or Safari.

## 2026-12-21 No page text below 12px

Deployed `e05906e` at Glenn's request ("Raise the smallest text to 12px next"; "Commit, publish and push to GitHub").
Static files only.

- About 240 sizes across 20 stylesheets went up to 12px, and the cards and labels the larger text crowded were refitted.
  The rule and its exceptions (labels drawn inside chart wheels, printed sheets) are in `docs/SITE-STRUCTURE.md`.
- `.cx-phase-toggle` on the Four Pillars chart was being laid out as a grid row; it is a normal pair of buttons now.

**Release.** `/opt/tarot-game/releases/20261221-text-12px-e05906e`, a `cp -al` copy of
`20261221-sign-horoscopes-fcc0587` with 292 files replaced. Rollback:
`ln -sfn /opt/tarot-game/releases/20261221-sign-horoscopes-fcc0587 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `?v=min12-1` on every stylesheet except `account.css`, `hub.css` and `fonts.css`, which did not change.

**Validation.** Suite 780 of 780. All 292 served files match the commit; the previous release was confirmed untouched.
Before release, 122 page views were compared old and new at phone and desktop size. On the live site twelve pages at
phone size and six on desktop had no page text under 12px, no sideways scroll, no script errors and no failed files.
Not checked: a real phone, Safari, or signed-in pages.

## 2026-12-21 Today's horoscope on the sign pages

Deployed `fcc0587` at Glenn's request ("Add today's horoscope to the sign pages next"; "Commit, publish and push to
GitHub"). Static files only.

- Each `/sky/signs/<sign>/` page shows that sign's reading for the visitor's local date under its name, from the same
  `/sky/daily/<day>.json` the home and Sky pages use (`sign-today.js`; see `docs/DAILY-HOROSCOPE.md`).
- With no reading for the day, the page points to the Sky page and hides the credit line.

**Release.** `/opt/tarot-game/releases/20261221-sign-horoscopes-fcc0587`, a `cp -al` copy of
`20261221-header-priority-5388ca7` with 258 files replaced and `sign-today.js` added. Rollback:
`ln -sfn /opt/tarot-game/releases/20261221-header-priority-5388ca7 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `sign-today.js?v=1`, `reference-pages.css?v=4` (which is why every reference page changed).

**Validation.** Suite 779 of 779. All 259 served files match the commit; the previous release was confirmed untouched.
On the live site all twelve pages at phone size, and Leo on desktop, showed the reading in that day's file with no
layout shift, overflow or script errors. Not checked: a real phone or Safari.

## 2026-12-21 Faster phone pages, and HTTP/2 for the whole server

Deployed `ce66bd6`, then `5388ca7`, at Glenn's request ("Speed up the phone loading next"; "Publish the phone changes
and turn on HTTP/2"). Static files plus one nginx change.

- The nine main pages carry the header, nav, footer and notice as HTML, written by
  `tools/build_reference_pages.cjs` (see `docs/SITE-STRUCTURE.md`). Run it after changing `site-shell.js`.
- `mobile-sections.js` runs right after the shell mount, so phones no longer paint every section open and then fold
  them (layout shift 0.47 on `/tarot/`, now 0). See `docs/MOBILE-SECTIONS.md`.
- The logo has 480px and 800px copies (`srcset`); the tarot deck picker uses `picker.webp` thumbnails. Regenerate
  these if the logo or a deck's `cards/00.jpg` changes. `/tarot/` sends about 800 KB on a phone, was 2.8 MB.
- The lotus animation is skipped on data saver or a connection the browser reports as 3g or slower. Safari reports
  neither, so iPhones still fetch the 1 MB file.
- The phone header picture is preloaded with `fetchpriority="high"`.

**nginx.** `/etc/nginx/sites-available/ishtarinsights.com` now has `listen 443 ssl http2` (IPv4 and IPv6). On nginx
1.24 that applies to the shared port, so **every HTTPS site on this server uses HTTP/2**; `nginx -t` prints a harmless
"protocol options redefined" warning. The Ishtar block also sets `http2_max_concurrent_streams 10`: with the default
128 the server split the line across all 59 files on `/charts/` and first paint went from 1.8 s to 2.5-3.4 s. The other
sites keep 128. Rollback: `cp -p /etc/nginx/sites-available/ishtarinsights.com.before-http2
/etc/nginx/sites-available/ishtarinsights.com && nginx -t && systemctl reload nginx`.

**Releases.** `20261221-phone-speed-ce66bd6` (270 files replaced, 7 images added), then
`20261221-header-priority-5388ca7` (266 pages replaced), each a `cp -al` copy of the one before. Rollback to before both:
`ln -sfn /opt/tarot-game/releases/20261221-newsletter-closed-e702d1a /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `site-shell.js?v=25`, `hub.css?v=logo-wait-1`, `mobile-sections.css?v=4`,
`mobile-sections.js?v=fold-first-1`.

**Validation.** Suite 777 of 777. Every served file matches its commit; each previous release was confirmed untouched.
Old and new were compared in a browser on all nine pages at phone and desktop size (folds, nav, section links). All 17
HTTPS names on the server gave the same status and redirect before and after. Final live timings through a relay at
1.6 Mbps, 150 ms and 4x CPU slowdown, main content / fully loaded, HTTP/1.1 then HTTP/2: `/` 2.1/3.1 then 2.2/2.8,
`/charts/` 2.3/4.1 then 1.9/3.6, `/tarot/` 2.1/4.0 then 1.9/3.6, `/sky/` 2.1/4.1 then 1.6/3.9. Not checked: a real
phone, Safari, or signed-in pages.

## 2026-12-21 Newsletter signup closed while sending is suspended

Deployed `e702d1a` at Glenn's request ("Hide the newsletter signup"; "Commit, publish and push to GitHub").
**Static only.** The signup fields on `/charts/`, `/eastern/` and `/numerology/` are hidden, and the account page
shows its newsletter toggle only to a subscriber, who can still leave. Existing signups and the API are unchanged,
so a direct request to `/api/newsletter/subscribe` is still accepted. How to reopen: `docs/NEWSLETTER.md`.

**Release.** `/opt/tarot-game/releases/20261221-newsletter-closed-e702d1a`, a `cp -al` copy of
`20261221-review-fixes-33dfc5e`: 5 files replaced. Rollback:
`ln -sfn /opt/tarot-game/releases/20261221-review-fixes-33dfc5e /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `account.js?v=newsletter-closed-1` on `/account/` only; the changed line runs nowhere else, so the
other pages keep `pages-5`.

**Validation.** Suite 768 of 768 (1 new). The live files matched the previous commit before the switch and the new
one after it. The account page was checked with simulated account replies, not a real sign-in.

## 2026-12-21 Review fixes: current page in the nav, link contrast, chart labels, tarot save button, search metadata

Deployed `33dfc5e` at Glenn's request ("Make the fixes"; "Commit and deploy"). **Static only.**

- `site-shell.css`: the current page has a tinted, outlined pill in the nav; `aria-current` had no style before.
- `daily-horoscope.css`: links in the daily reading are gold. "The Moon right now" was the browser's default blue
  on dark teal, 1.62:1.
- Natal placements table: ASC, MC, DSC and IC are set at 12px so they no longer run into the names beside them.
- Tarot: the save button is drawn once a card is turned over (daily card or spread), clear of the tilted deck.
- `/sky/` title and description name the daily horoscope; the footer links the crystal library; `LASTMOD` is
  2026-12-21; reference pages rebuilt.

**Release.** `/opt/tarot-game/releases/20261221-review-fixes-33dfc5e`, a `cp -al` copy of
`20261203-daily-claude-628c4c7`: 274 files replaced, none added. The tar held file entries only, written from Git
blobs, so `tar --unlink-first` had no directory entries to fail on. Rollback:
`ln -sfn /opt/tarot-game/releases/20261203-daily-claude-628c4c7 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `site-shell.css?v=10` (266 pages), `site-shell.js?v=24` (9), `daily-horoscope.css?v=4`,
`celestial-room.css?v=angle-labels-1`, `natal-chart.js?v=angle-labels-1`, `tarot.js?v=11`,
`tarot-readings.css?v=5`.

**Validation.** Suite 767 of 767; `build_reference_pages.cjs --check` current. All 274 served files match the
commit; the previous release was confirmed untouched. Before the switch 272 of the 274 live files matched
`cc02611`; `tarot.js` and `tarot-readings.css` differed only by CRLF line endings. `/api/health/` 200. The five
fixes were checked in Chromium on the live site. Not checked: Safari, a real phone, a screen reader, and saving a
reading while signed in.

## 2026-12-03 Daily horoscope written by Claude; the reading on the home page

Deployed `628c4c7` at Glenn's request ("the daily horoscope needs to be exposed better on the home page, and
the writing of the horoscope isn't great"; "Deploy"). **Static only**, plus new day files in `daily/`.

The daily reading is now written by Claude through the headless Claude Code CLI on Glenn's subscription login,
100 to 130 words with no invented scene, and the home page shows it in its own block (`#hub-horoscope`) above
the today strip. The sky page disclosure, About and Privacy say so. Design:
`docs/superpowers/specs/2026-12-03-daily-prose-claude-design.md`; how it works: `docs/DAILY-HOROSCOPE.md`.

**Release.** `/opt/tarot-game/releases/20261203-daily-claude-628c4c7`, a `cp -al` copy of
`20261114-book-oracles-fix-5edbf8f`: 7 files replaced (`index.html`, `hub.js`, `hub.css`,
`daily-horoscope.js`, `about.html`, `privacy.html`, `sky/index.html`). Each was removed in the copy first, then
written from its `git show` blob and checked by SHA-256 against the commit; the previous release was confirmed
untouched. `git archive` is not usable from this Windows checkout: it converts line endings, and its `sky/`
directory entry makes `tar --unlink-first` fail.

Rollback:
`ln -sfn /opt/tarot-game/releases/20261114-book-oracles-fix-5edbf8f /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.
A rollback restores the old pages but not the old readings: the Glimmer-written files for 2026-12-03 to
2026-12-09 are kept on GLENNHOMEPC in `output/daily-prose-glimmer-backup/` (gitignored) and can be pushed back
with `ssh vps` the way `tools/write_daily_prose.cjs` does.

**Cache keys.** `hub.js?v=horoscope-1`, `hub.css?v=horoscope-1` on `/`; `daily-horoscope.js?v=5` on `/sky/`.

**Day files.** `/opt/tarot-game/daily/2026-12-03.json` to `2026-12-10.json` rewritten with `--force --push`
after the release went live, so the disclosure was true before any Claude-written reading was served.

**Nightly task.** `C:\Users\glenn\Scripts\daily-prose.ps1` no longer loads Glimmer, restores Qwen or needs
`N:` (previous version beside it as `daily-prose.ps1.bak-20261203`). It needs the CLI signed in
(`claude auth status`); the login made on 2026-12-03 reports an expiry of 2027-01-02.

## 2026-11-14 Oracles of the book on /divination/: the Homer oracle and the Virgilian lots

Deployed `0b28eec`, then `5edbf8f`, at Glenn's request ("add the Homer oracle and bibliomancy to the site";
"deploy once complete"). **Static only.**

A second section on `/divination/` (`#book-oracles`). Three dice, thrown by the page or entered by hand, pick
one of the 216 verses of the Homeromanteion, shown in English and Greek with its reference. The Virgilian lots
draw one of 13,699 lines of Dryden's Aeneid with two lines either side. Sources, the ten lost throws, the six
disputed identifications and the one withheld verse are set out in `docs/DIVINATION.md`; the decisions and who
made them are in `docs/superpowers/specs/2026-11-14-book-oracles-design.md`.

**Releases.**
- `/opt/tarot-game/releases/20261114-book-oracles-0b28eec`, a `cp -al` copy of
  `20261114-time-lords-fix-83d5b0e`: 14 files, 10 replaced (`site-shell.js` and the nine pages that load it)
  and 4 added (`book-oracles.js`, `book-oracles.css`, `homer-oracle-data.js`,
  `assets/texts/aeneid-dryden.json`; `assets/texts/` is a new directory, 755).
- `/opt/tarot-game/releases/20261114-book-oracles-fix-5edbf8f`, a copy of the above: 3 files replaced. The
  withheld verse's note repeated its own heading, and an incomplete throw left the previous answer on screen
  beside the request to finish choosing.

Both built from `git show` blobs with `tar --unlink-first`. Rollback to before the feature:
`ln -sfn /opt/tarot-game/releases/20261114-time-lords-fix-83d5b0e /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `site-shell.js?v=23` (9 pages); `book-oracles.js?v=2`, `homer-oracle-data.js?v=2`,
`book-oracles.css?v=1` on `/divination/`. `aeneid-dryden.json?v=1` is served `no-cache`, 298 KB gzipped.

**Caught before release.** The first build of the Aeneid text had 13,702 lines: three long lines are wrapped
in the Gutenberg text and their tails ("wine.", "lies.", "besmear'd;") were being counted as lines. A test
failed on the five-character line; `tools/build_aeneid_text.cjs` now rejoins a line that does not begin with a
capital, giving 13,699.

**Validation.** Suite 757 of 757 (10 new). Served files match the commits; previous releases verified
untouched; `/api/health/` `{"ok": true}`. In a browser on the live `/divination/`: a thrown 4-5-1 gave
Odyssey 11.443 in English and Greek; entering 4-1-5 gave Iliad 4.101 and 1-1-1 gave Iliad 24.369; 2-2-3 shows
"The verse for this throw is lost"; 6-2-1 shows the withheld note and no verse; an incomplete throw clears the
answer and asks for three numbers; opening the book gave Aeneid V.761 with its neighbours, and a second
opening did not fetch the text again; the six-practice room above is unchanged; the section is in the On this
page row and is a phone fold; at 375px nothing is wider than 350px and every control is at least 44px tall.
Not checked: Safari, a real phone, a screen reader on the dice selects, and the 205 translations against a
published translation.

## 2026-11-14 The seven lots, firdaria and zodiacal releasing on /charts/

Deployed `5c97eea`, then `83d5b0e`, at Glenn's request ("add zodiacal releasing, firdaria and the lots to the
site"). **Static only.**

Nested at the end of the natal report's "Traditional techniques" section: a table of the seven Hermetic lots,
firdaria with the current period and sub-period, and zodiacal releasing from Spirit and from Fortune to two
levels with peaks and the loosing of the bond flagged. Conventions, and exactly what was and was not confirmed
against sources, are in `docs/NATAL-CHART.md`; the picks and who made them are in
`docs/superpowers/specs/2026-11-14-time-lords-design.md`.

**Releases.**
- `/opt/tarot-game/releases/20261114-time-lords-5c97eea`, a `cp -al` copy of `20261114-lunar-mansions-6f57d82`:
  5 files, 2 replaced (`chart-depth.js`, `charts/index.html`) and 3 added (`time-lords-engine.js`,
  `time-lords.js`, `time-lords.css`).
- `/opt/tarot-game/releases/20261114-time-lords-fix-83d5b0e`, a copy of the above: 11 files replaced. Three
  tidy-ups seen on the live page: a full stop trailed the "peak" and "loosing of the bond" labels; the lots
  table was 503px in a 343px box on phones (the planet column is now hidden there and formulas wrap); the phone
  fold's subtitle did not mention the new content (`mobile-sections.js`, so its eight pages were rekeyed).

Both built from `git show` blobs with `tar --unlink-first`. Rollback to before the feature:
`ln -sfn /opt/tarot-game/releases/20261114-lunar-mansions-6f57d82 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `chart-depth.js?v=3`, `time-lords-engine.js?v=1`, `time-lords.js?v=2`, `time-lords.css?v=2` on
`/charts/`; `mobile-sections.js?v=data-fold-6` on its eight pages.

**Validation.** Suite 747 of 747 (13 new, one of which reproduces Brennan's published dates for Al Gore's
loosing of the bond). Served files match the commits; previous releases verified untouched; `/api/health/`
`{"ok": true}`. In a browser on the live `/charts/`, with the sample chart 15 July 1990, 14:30, New York: seven
lots (Fortune 11°00′ Leo, Spirit 2°52′ Aquarius); the Moon's firdar, ages 31 to 40, Sun sub-period to 19 Dec
2027; Spirit releasing in Pisces with a Leo sub-period marked "peak"; Fortune releasing in Virgo with a Pisces
sub-period marked "loosing of the bond"; six current markers; the section sits inside `.chart-depth`. At 375px
the fold opens, the lots table is 343px in 343px and nothing overflows. Not checked: a night chart in the
browser (unit tests only), the profection year selector re-rendering the section, Safari, a real phone.

## 2026-11-14 Mansions of the Moon on /sky/

Deployed `6f57d82` at Glenn's request ("add lunar mansions to the site"). **Static only.**

A fourth section on `/sky/` (`#lunar-mansions`): the Moon's mansion now with the moments it entered and
leaves, the mansion of a saved birth Moon, and all twenty-eight with a short note each. Agrippa II.33 in the
1651 translation; equal division from tropical 0° Aries. See `docs/SKY.md` for the convention and exactly what
was and was not checked against the source, and `docs/superpowers/specs/2026-11-14-lunar-mansions-design.md`.

**Release.** `/opt/tarot-game/releases/20261114-lunar-mansions-6f57d82`, a `cp -al` copy of
`20261114-planetary-hours-fix-a855bdf`: 12 files, 10 replaced (`site-shell.js` and the nine pages that load it)
and 2 added (`lunar-mansions.js`, `lunar-mansions.css`). Built from `git show` blobs with
`tar --unlink-first`. Passed first time. Rollback:
`ln -sfn /opt/tarot-game/releases/20261114-planetary-hours-fix-a855bdf /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `site-shell.js?v=22` (9 pages); `lunar-mansions.js?v=1` and `lunar-mansions.css?v=1` on `/sky/`.

**Validation.** Suite 734 of 734 (6 new). Served files match the commit; the previous release was verified
untouched; `/api/health/` `{"ok": true}`. In a browser on the live `/sky/`: the card reads mansion 23 of 28,
Zabadola, with the Moon at 22°24′ Capricorn, the same position the "Moon now" tab gives; 28 list items, one
marked current; the section is in the On this page row and is a phone fold; opened at 375px nothing is wider
than 354px. Not checked in a browser: the birth Moon card (unit test only), Safari, a real phone. The
modifier letters in a few Arabic names (ʿ, ʾ) come from a fallback font and sit slightly high.

## 2026-11-14 Planetary hours on /sky/

Deployed `259dcd7`, then `a855bdf`, at Glenn's request ("add planetary hours to the site"). **Static only.**

A third section on `/sky/` (`#planetary-hours`): the hour now with its ruler and span, the day's ruler, sunrise
and sunset, and all twenty-four hours for a chosen city and date. See `docs/SKY.md` and
`docs/superpowers/specs/2026-11-14-planetary-hours-design.md`. It reuses `ClassicalEngine.planetaryHours` and
`BirthplaceSearch`, starts from the saved birthplace or New York, and stores nothing.

**Releases.**
- `/opt/tarot-game/releases/20261114-planetary-hours-259dcd7`, a `cp -al` copy of `20261114-review-fixes-e74c75a`:
  12 files, 10 replaced (`site-shell.js` and the nine pages that load it) and 2 added (`planetary-hours.js`,
  `planetary-hours.css`). `docs/` and `tests/` do not ship.
- `/opt/tarot-game/releases/20261114-planetary-hours-fix-a855bdf`, a copy of the above: 3 files replaced. Two faults
  found on the live page within minutes of the first release. Choosing a city while viewing today kept the old
  zone's date, so a city already on the next date (Tokyo, from New York) lost its "hour now" card; the date now
  follows today into the new zone. At 375px the table was 391px in a 333px box and the Ends column was clipped;
  the Day or night column is hidden on phones and night hours carry a moon.

Both built from `git show` blobs with `tar --unlink-first`. Rollback to before the feature:
`ln -sfn /opt/tarot-game/releases/20261114-review-fixes-e74c75a /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `site-shell.js?v=21` (9 pages); `planetary-hours.js?v=2` and `planetary-hours.css?v=2` on `/sky/`.

**Validation.** Suite 728 of 728 (8 new). Served files match the commits; the previous release was verified
untouched each time; `/api/health/` `{"ok": true}`. In a browser on the live `/sky/`: New York shows 24 rows, one
marked current, and the hour card; typing "Tokyo", arrow down, Enter, Enter selects the city, moves the date to the
15th and shows "Hour of Moon, night hour 9 of 12" under Saturday, Saturn's day (02:30 Sunday there, before sunrise);
a December date shows the table with no hour card; "Planetary hours" appears in the On this page row and as a
phone fold; at 375px the table is 333px wide with no page overflow. Not checked: Safari, a real phone, a saved
birthplace as the starting place (covered by a unit test only), and a polar date in the browser (unit test only).

## 2026-11-14 Review fixes: gold text contrast, skip link, tap targets, metadata, 404 page

Deployed `e74c75a` at Glenn's request ("fix the remaining issues from the review"). **Static, plus one nginx line.**

- `--gold-ink` (`#935a28`, 5.4:1 on cream) in `styles.css` for gold text on light backgrounds: `.section-kicker`,
  `.filter span`, `.deck-meta`, `.detail-copy dt`, and `.ref-facts dt` in `reference-pages.css`. `--gold` (2.9:1)
  stays for borders, outlines and decoration. Dark sections already override to `--gold-light`.
- Skip link: `site-shell.js` puts `<a class="skip-link" href="#content">` first in both mastheads and an empty
  `#content` anchor after the nav bar; styles in `site-shell.css`. One new test.
- Hub: the four small links in the today strip and `#hub-sign` have 44px hit areas (`hub.css`).
- `cookie-policy.html` gains a description and canonical; it and `newsletter-privacy.html` use "·" in the title.
- `og:image` on the 76 pages that used `celestial-hero.webp` is `assets/celestial-hero-og.jpg` (1200x630).
- `index.html` carries `WebSite` JSON-LD. New `404.html` in the policy pages' layout, `noindex`.

Reviewed and left alone: the section pages' JS-rendered `<h1>`; the newsletter form's Mailchimp wording (still
accurate until listmonk ships); the homepage nav below the hero and the collapsed phone folds (deliberate).

**Release.** `/opt/tarot-game/releases/20261114-review-fixes-e74c75a`, a `cp -al` hardlink copy of
`20261114-favicon-logo-contrast-f8332f3`. 278 files: 276 replaced, 2 added (`404.html`, the JPG). The delta was
built from `git show` blobs and extracted with `tar --unlink-first`, which removes each destination before
writing so the previous release's hardlinks are not written through. Rollback:
`ln -sfn /opt/tarot-game/releases/20261114-favicon-logo-contrast-f8332f3 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**nginx.** `error_page 404 /404.html;` added after the `root` line of the 443 server block in
`/etc/nginx/sites-available/ishtarinsights.com`; `nginx -t` passed, reloaded. Backup beside it as
`ishtarinsights.com.before-404-page`. Rolling back the release without removing this line still works: nginx
falls back to its built-in 404 when `/404.html` is missing.

**Cache keys.** `styles.css?v=site-shell-3` (265 pages), `policy-3` (5, and `404.html`), `round-decks-3` (1);
`site-shell.css?v=9` (266); `site-shell.js?v=20` (9); `hub.css?v=paths-3`; `reference-pages.css?v=3` (257).

**Validation.** Suite 720 of 720; `build_reference_pages.cjs --check` current. All 278 served files match the
commit. Before the switch, 274 of the 276 live files matched `fcdb958` byte for byte; `about.html` and
`styles.css` differed only by CRLF line endings. `/api/health/` `{"ok": true}`. In a browser on the live site: at
375px the hub's four links are 47px tall and the sign picker 44px, with no overflow; kickers and reference fact
labels compute to `rgb(147, 90, 40)`; on `/tarot/` the only remaining `--gold` text is the decorative
`.empty-symbol`; Tab shows "Skip to content" top left and Enter moves focus to `#content`; an unknown URL
returns 404 with the new page. Not checked: Safari, a screen reader, and how link previewers render the new JPG.

## 2026-11-14 Favicon, lighter hero video, readable hub labels

Deployed `f8332f3` at Glenn's request after a site review. **Static only.**

- `favicon.ico` (16/32/48) and `apple-touch-icon.png` (180px, lotus on `#20152b`) at the site root, cropped from
  `layer_flower.png` in `ishtar-logo-anim.zip`. No `<link>` tags: browsers and iOS request both root paths unasked.
- `assets/ishtar-logo-animated.webm` re-encoded from the shipped file (libvpx-vp9, `-crf 48 -b:v 0`, yuva420p):
  1785 KB to 749 KB, 193 frames, alpha kept, SSIM 0.95 against the old file. The Safari HEVC file is unchanged.
- `.hub-today .section-kicker` is `#935a28` instead of `var(--gold)`: 5.4:1 on cream, was 2.9:1. Other gold text
  on light backgrounds (`.section-kicker` in `styles.css`, the reference pages) was not measured or changed.

**Release.** `/opt/tarot-game/releases/20261114-favicon-logo-contrast-f8332f3`, a `cp -al` hardlink copy of
`20260925-look-closer-8d72f0b`. Three files replaced, each removed first (`hub.css`, `index.html`, the WebM), two
added and asserted absent from the previous release. The delta was built from `git show` blobs. Rollback:
`ln -sfn /opt/tarot-game/releases/20260925-look-closer-8d72f0b /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache key.** `hub.css?v=paths-2` on `/`. The WebM keeps its URL (served `no-cache`, so it revalidates).

**Validation.** Suite 719 of 719. All five served files are byte-identical to the commit; the previous release's
three files still match `7404d48`; `/api/health/` `{"ok": true}`; the WebM answers a range request with 206. In
a browser on the live homepage the hero video plays the new WebM and the four labels compute to `rgb(147, 90, 40)`.
The favicon was not looked at in a real tab, and Safari was not tested.

## 2026-09-25 Footer motto: "Look closer."

Deployed `8d72f0b` at Glenn's request: the footer's line under the lotus changes from "Built for looking closely."
to "Look closer." Release `/opt/tarot-game/releases/20260925-look-closer-8d72f0b` from
`20260925-footer-motto-9c4b79e`: 267 files (`site-shell.js?v=19`, its nine pages, the 257 generated pages rebuilt).
Passed first time; all 267 served files match the commit; suite 719 of 719.
Rollback: `ln -sfn /opt/tarot-game/releases/20260925-footer-motto-9c4b79e /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

## 2026-09-25 Footer drops the image-reuse line

Deployed `9c4b79e` at Glenn's request ("I don't feel like this is necessary"). The footer keeps "Built for looking
closely." on its own; the sentence "Read the catalog notes and sources before reusing an image." is gone. The catalog
notes (`/tarot-decks/README.md`, each archive deck's source and rights) stay linked from the About page's "Drawn."
paragraph. Release `/opt/tarot-game/releases/20260925-footer-motto-9c4b79e` from `20260925-night-folds-55adae4`:
267 files (`site-shell.js?v=18`, its nine pages, and the 257 generated pages rebuilt with
`tools/build_reference_pages.cjs`). Passed first time; all 267 served files match the commit; suite 719 of 719.
Rollback: `ln -sfn /opt/tarot-game/releases/20260925-night-folds-55adae4 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

## 2026-09-25 Phone section folds join the night sky

Deployed `55adae4`, at Glenn's request after the paths redesign ("should this UI match now?"). **Static only,
phones only.** The top-level section folds on the eight topic pages (`.main-fold`, built by `mobile-sections.js`)
now run edge to edge as one band of night sky. Each is headed by a gold-ringed star with the section's own mark and a
soft glow, with a ringed caret that turns on open; the star fills with gold when open or pressed. Nested folds inside
readings and the desktop layout are unchanged. `#crystal-room` drops its 28px grid gap on phones so its folds stack
flush like every other page's.

The Phosphor marks moved from `hub.js` into `site-shell.js` (`ICONS`, `PATH_MARKS`, `FOLD_MARKS`, `mark`), so the
hub and the folds share one set of 22. A new test fails if any hub path, or any top-level `[data-fold]` on the
seven fold pages, lacks a mark (checked by removing `horary`'s).

**Release.** `/opt/tarot-game/releases/20260925-night-folds-55adae4`, a `cp -al` hardlink copy of
`20260925-paths-footer-7dc2705`, by `/tmp/ishtar-night-folds.sh`. 13 files replaced (`mobile-sections.css`,
`mobile-sections.js`, `site-shell.js`, `hub.js` and the nine shell pages); the test file does not ship. Passed first
time. Rollback:
`ln -sfn /opt/tarot-game/releases/20260925-paths-footer-7dc2705 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `mobile-sections.css?v=3`, `mobile-sections.js?v=data-fold-5` (8 pages), `site-shell.js?v=17`
(9 pages), `hub.js?v=paths-2`. The generated pages do not load these; `build_reference_pages.cjs --check` is current.

**Validation.** Suite 719 of 719. All 13 served files are byte-identical to the commit; `/api/health/`
`{"ok": true}`. At 375px, every page's folds are flush (0px apart), 375px wide with no overflow, and carry their
mark; opening a fold fills the star and flips the caret. The Impeccable detector reports nothing.

## 2026-09-25 Hub paths as a constellation, night-sky footer

Deployed `7dc2705`, at Glenn's request after an iPhone screenshot ("this UI needs to be more creative"). **Static only.**

- **Hub paths** (`hub.js`, `hub.css`): the eight plain cream cards became one night-sky panel continuing the hero,
  headed "Where would you like to begin?". Each path is a gold-ringed star with its own mark and a dotted
  constellation line to the next; one column on phones (full-bleed like the hero), two on desktop. The marks are
  Phosphor Icons 2.1.1, Light weight (MIT, notice in `hub.js`): cards-three, moon-stars, compass, yin-yang,
  number-nine, hand-eye, diamond, user-circle, arrow-right. Path data is inlined; nothing is fetched at runtime.
- **Footer, site-wide** (`site-shell.js` `renderFooter`, `site-shell.css`): the same night band, with the lotus,
  "Built for looking closely.", the three lookup links as an index with arrows, and the site links in two columns
  (46px tap rows on phones). Same links and the same `data-storage-settings` button as before. Colours are the
  masthead's; no new fonts or colours.
- Footer markup lives in `site-shell.js`, so the 257 generated pages were rebuilt with
  `node tools/build_reference_pages.cjs` (their diff is the footer and the stylesheet key only; `--check` passes).

**Release.** `/opt/tarot-game/releases/20260925-paths-footer-7dc2705`, a `cp -al` hardlink copy of
`20260925-hero-lotus-1c99e88`, by `/tmp/ishtar-paths-footer.sh`. 270 files replaced (266 pages, `hub.css`,
`hub.js`, `site-shell.css`, `site-shell.js`), none added. Same gates, 810 hashes. Passed first time. Rollback:
`ln -sfn /opt/tarot-game/releases/20260925-hero-lotus-1c99e88 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `site-shell.css?v=8` on all 266 pages; `site-shell.js?v=16` on its nine; `hub.css?v=paths-1` and
`hub.js?v=paths-1` on `/`.

**Validation.** Suite 718 of 718. All 270 served files are byte-identical to the commit; `/` 200, `/api/health/`
`{"ok": true}`. Browser: no horizontal overflow at 375px, all eight rings in one column, rows 78-114px tall with
the line meeting at every height; desktop at 1280px (headless Edge) shows two columns and a three-column footer;
a generated crystal page shows the new footer. The Impeccable detector reports nothing on the changed files.

## 2026-09-25 Homepage hero lotus animation

Deployed `1c99e88`. **Static only.** The hub's logo now plays once on arrival (8 s): the bud opens and shimmers,
then the wordmark forms from mist, ending on the static logo. It was rendered on the ComfyUI box
(`ishtar-logo-anim.zip`, see its `HANDOFF.md`) and chosen after Glenn's iPhone test of four encodings: HEVC with
alpha kept its transparency in Safari, so the site uses a plain `<video>` with two sources and no WebGL player.

- `assets/ishtar-logo-animated-hevc.mp4` (1.0 MB, `hvc1`, x265 alpha layer) for Safari; `assets/ishtar-logo-animated.webm`
  (1.7 MB, VP9 alpha) for Chrome, Edge and Firefox. Both 620x450 at 24 fps.
- `site-shell.js` `animateHeroLogo` swaps the static `<img>` for the video on the hub only. The static logo stays
  for `prefers-reduced-motion`, and comes back if `play()` is refused (iOS Low Power Mode, a background tab), no
  source plays, or nothing has started within 4 s. It also takes over again on `ended`, being sharper than the video.
- The video's box and glow are in `hub.css` (homepage only), since `site-shell.css` is keyed on 266 pages.

**Release.** `/opt/tarot-game/releases/20260925-hero-lotus-1c99e88`, a `cp -al` hardlink copy of
`20260925-link-color-cf34d82`, by `/tmp/ishtar-hero-lotus.sh`. 11 files replaced (`site-shell.js`, `hub.css` and
the nine pages that load `site-shell.js`), 2 videos added and asserted absent from the previous release. Same gates
as before; the delta was built from `git show` blobs. Passed first time. Rollback:
`ln -sfn /opt/tarot-game/releases/20260925-link-color-cf34d82 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `site-shell.js?v=15` on its nine pages; `hub.css?v=lotus-1` on `/`. The videos are new URLs.

**Validation.** Suite 718 of 718, including a fake-DOM test of every fallback path that fails with the fallbacks
removed. All 13 served files are byte-identical to the commit; both videos are served as `video/mp4` and
`video/webm` with `Accept-Ranges: bytes` and answer a range request with 206 (Safari needs this). In headless
Edge the hub plays the WebM (at 4.0 s after 4 s) in the static logo's exact box (260x189 at phone width, same
drop-shadow); the live homepage still shows the video 3 s after load. The HEVC path was verified on Glenn's iPhone
from the test page, not yet on the live homepage. The videos come back with `Cache-Control: no-cache` (nginx's
long-cache rule does not match `.mp4`/`.webm`), so repeat visits revalidate with a 304 rather than skip the request.

## 2026-09-25 Readable birthstone links in the sky facts

Deployed `cf34d82`. **Static only.** The birthstone names in "Your sky at a glance" are links, and they showed in
the browser's visited purple on the dark card. They now take the card's text colour with a soft underline. The rule
first went into `styles.css` (`429e1a2`) and was moved to `celestial-room.css` (`cf34d82`) before release:
`styles.css` is served `immutable` for a year under `?v=site-shell-2` on 273 pages, so changing it would have meant
rekeying all of them. The sky facts render only on the three pages that load `celestial-room.css`. `styles.css`
at `cf34d82` is byte-identical to the live copy (after CR stripping), so it did not ship.

**Release.** `/opt/tarot-game/releases/20260925-link-color-cf34d82`, a `cp -al` hardlink copy of
`20260925-crystals-fix-e1a946a`, by `/tmp/ishtar-link-color.sh`. Four files replaced, each removed first:
`celestial-room.css`, `charts/index.html`, `eastern/index.html`, `numerology/index.html`. Same gates as the
crystals release. The delta tar was built from `git show` blobs, not `git archive`: with `core.autocrlf=true` the
archive converts to CRLF and its hashes no longer match the commit. Passed first time. Rollback:
`ln -sfn /opt/tarot-game/releases/20260925-crystals-fix-e1a946a /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache key.** `celestial-room.css?v=link-color-1` on `/charts/`, `/eastern/` and `/numerology/`.

**Validation.** Suite 717 of 717. The three pages and the stylesheet are served byte-identical to the commit;
`/` 200, `/api/health/` `{"ok": true}`. In a browser on the live `/charts/`, with a December birthday the
birthstone link computes to the card's cream (`rgb(255, 246, 232)`) and the sign-stone links to the caption's
grey-blue.

## 2026-09-25 Crystals: chakra links spread, saved-birthday cue

Deployed `e1a946a`, at Glenn's request after the keepsake release. **Static only.** Stones sharing a chakra now
link to the stones after them, wrapping, so no page carries more than 14 chakra links (the earliest names had
52). "Your stones" says when it is using the birth date saved in this browser. The per-page SEO tests in the
same commit do not ship.

**Release.** `/opt/tarot-game/releases/20260925-crystals-fix-e1a946a`, a `cp -al` hardlink copy of
`20260925-keepsake-7eeac3f`, by `/tmp/ishtar-crystals-fix.sh`. 95 files replaced (`crystals.js` and 94 crystal
pages), each removed first; nothing added. Same gates as the keepsake release: `current`, the 95 live files
matching the `5b00e69` baseline before and after, the sha256 of all 95 new files, a link count of 1 for each,
and the previous `crystals.js` still lacking "From the birth date saved". The script's removals use
`${NEW:?}/${f:?}` so an empty variable stops the script instead of reaching `/`. Passed first time. Rollback:
`ln -sfn /opt/tarot-game/releases/20260925-keepsake-7eeac3f /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache key.** `crystals.js?v=4` on the crystals pages.

**Validation.** Suite 717 of 717. All 95 served files are byte-identical to the commit; the keepsake's
`natal-chart.js` is unchanged; `/charts/` 200, `/api/health/` `{"ok": true}`. In a browser,
`/crystals/amethyst/` has one `h1`, its canonical URL, 14 crystal links and no broken image; the only console
errors are the signed-out account check's 401s.

## 2026-09-25 Natal chart keepsake print edition

Deployed `7eeac3f`. **Static only.** Glenn asked for the "Print chart & report" button to become a polished,
bigger save-and-print feature. The print buttons now print a five-page keepsake edition (cover with wheel and
big three, placements, houses, aspect grid with balance, reflection prompts), and a panel below the natal report
offers an Ivory or Midnight wheel, print or save as PDF, and the SVG download. Design and mechanics are in
`docs/NATAL-CHART.md`.

**Release.** `/opt/tarot-game/releases/20260925-keepsake-7eeac3f`, a `cp -al` hardlink copy of
`20260924-crystal-images-5b00e69-lf`, by `/tmp/ishtar-keepsake.sh`. Seven files replaced (`celestial-room.css`,
`natal-chart.js`, `natal-room.js`, and the Charts, Eastern, Numerology and Sky pages for their cache keys), each
`rm -f`'d first; nothing added. Tar from `git -c core.autocrlf=false archive`, all seven hashed against the
commit's blobs before shipping. Gated on `current`, on the seven live files matching the `5b00e69` baseline
before and after, on the sha256 of the seven new files, on a link count of 1 for each, and on the previous
`natal-chart.js` still lacking `keepsake`. Passed first time. Rollback:
`ln -sfn /opt/tarot-game/releases/20260924-crystal-images-5b00e69-lf /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Not in this release.** `e1a946a` (crystals: chakra links, per-page SEO checks, saved-birthday cue) was
committed after the crystal-images release and has not been deployed; none of its files overlap this release.

**Cache keys.** `celestial-room.css?v=keepsake-1` on Charts, Eastern and Numerology; `natal-chart.js?v=keepsake-1`
on Charts; `natal-room.js?v=12` on Charts, Eastern and Sky.

**Validation.** Suite 717 of 717 (three new keepsake tests). Headless Chrome print-to-PDF gave exactly five
pages on Letter and A4 for both palettes, including the densest reference chart with minor aspects. Live: the
seven served files are byte-identical to the commit with the right content types; `/` 200, `/api/health/`
`{"ok": true}`. In a browser at ishtarinsights.com/charts/, the print button built the five pages, set the title
to "Natal chart · August 14, 1990 · Ishtar Insights" and restored everything after printing; at 390px the
panel is one column with no horizontal overflow. The only console error is the signed-out account check's 401.

## 2026-09-24 Crystal specimen images

Deployed `5b00e69` from `main` as
`/opt/tarot-game/releases/20260924-crystal-images-5b00e69-lf`. This static release adds
100 generated crystal specimen images in two WebP sizes (800 and 320 px), uses thumbnails
on the crystals hub, and uses the larger images on each crystal page. The 10 x 10 labeled
contact sheet is `crystal-art/contact-sheet.jpg`; prompts and build instructions are in
`crystal-art/`. The site labels the images as AI-generated illustrations.

The release changed 303 site files (200 new images, 103 replacements). It was copied from
`20260924-crystals-8a92b2b` using hardlinks, with each replacement unlinked before writing.
All target hashes and replacement link counts passed, and the previous release retained
its original bytes. An initial archive converted line endings on text files; a corrected
archive made with `git -c core.autocrlf=false archive` was verified against Git blobs and
deployed as the `-lf` release. The earlier archive is not live.

Validation: 712 Node tests passed, the reference-page drift check and `git diff --check`
passed, and eight public HTTPS responses (hub, two detail pages, CSS, JS, and three sample
images) matched Git blob hashes and expected content types. The live `current` symlink
points to the `-lf` release. Rollback:
`ln -sfn /opt/tarot-game/releases/20260924-crystals-8a92b2b /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

## 2026-09-24 Crystals reference section

Deployed `8a92b2b` from `main` as `/opt/tarot-game/releases/20260924-crystals-8a92b2b`, a
hardlink copy of `20260919-round-decks-ef7db9c`. **Static only:** no backend, nginx or database
change. The delta contains 275 site files (104 new, 171 replaced), including the `/crystals/` hub,
100 crystal detail pages, regenerated reference pages, navigation, and a 267-URL sitemap. Every
replaced file has link count 1 in the new release; all 171 files in the previous release retained
their original bytes. The archive came from `git -c core.autocrlf=false archive`.

The first preflight found that the previous release's `tarot/index.html` uses CRLF, while its Git
blob uses LF. Its text was identical after line-ending normalization, so the baseline manifest
used the verified live hash for that one file. A subsequent preparation attempt stopped before
the symlink switch because the uploaded path lists had CRLF. After converting them to LF, all
275 target hashes, 171 baseline hashes and replacement link counts passed; the release was
switched atomically. Neither stopped attempt changed the live symlink or previous release.

Cache keys include `crystals.css?v=2`, `crystals.js?v=2`, `crystal-data.js?v=2`,
`site-shell.js?v=14` and `birth-lore.js?v=3`. The keyword text on the crystals hub now uses plum,
with an 11.9:1 contrast ratio on cream (previous gold: 2.89:1).

Validation: 713 Node tests passed, the reference-page drift check was clean, and live HTTPS
responses for `/`, `/crystals/`, `/crystals/amethyst/`, `crystal-data.js`, `crystals.css` and
`sitemap.xml` were byte-identical to the archive. `/crystals/` on `www` and `/api/health/` also
returned 200. Rollback:
`ln -s /opt/tarot-game/releases/20260919-round-decks-ef7db9c /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

## 2026-09-19 Two round reading decks: Arcana and Día de los Muertos

Deployed `ef7db9c`. **Static only.** Codex generated two circular decks with its built-in image tool
(`deck-art/arcana-round`, `deck-art/dia-de-los-muertos-round`: 78 fronts and a back each, 1254 x 1254, the circle
painted on a cream square). Glenn asked how to put them in the Tarot section, approved the plan, then said
merge and deploy.

**Build.** `python tools/build_round_decks.py`. The circle drifts about 20 px and is up to 28 px elliptical from
card to card, so each card is cropped to its own bounding box and resized to an exact square: 600 px cards,
1200 px large views, 59 MB and 63 MB. The build fails if a deck is incomplete, a source repeats, or cream shows
on the ring just inside the circle's edge; that check was run against an uncropped card and a crop shifted
30 px and failed on both.

**Wiring.** `readingDecks` entries with `shape: "round"` set `data-shape="round"` on the reading room and the
card dialog; CSS makes every card box 1:1 with `border-radius: 50%`, so JPEG is enough. The daily card is wider
for round decks at each breakpoint (310 / 184 / min(72vw, 280) px). In the Celtic Cross a round crossing card
turned 90 degrees covers card 1 exactly, so round decks move the crossing place to the right instead. About and
the Tarot page's descriptions say five decks (About had still said four reading decks).

**Review.** Two agents counted the suit objects on all 80 pip cards. Arcana's Nine of Cups showed ten (nine on
the arch, one in her hand) after Codex's own review had passed it; corrected with
`tools/edit_card_art.cjs --square` (new flag, 1024 x 1024), so that one card is 1024 px native where the rest
are 1254. Día de los Muertos needed nothing; its Seven of Cups has four small candle holders in the suit's
pattern and still reads as seven. The Arcana back is reversible. The Día de los Muertos back is not: its two
side candles both stand flame-up. That does not show on the site and matters for print.

**Release.** `/opt/tarot-game/releases/20260919-round-decks-ef7db9c`, a `cp -al` hardlink copy of
`20260919-newsletter-position-f4461e0`, by `/tmp/ishtar-round-decks.sh`: 321 files, 316 new under the two deck
folders and 5 replaced (`about.html`, `styles.css`, `tarot-readings.css`, `tarot.js`, `tarot/index.html`), each
`rm -f`'d first. Gated on `current`, on the five live files matching the `f4461e0` blobs before and after, on the
sha256 of all 321 files, on a link count of 1 for the five replaced files, on 78 cards, 79 large views and a
back per deck, and on the previous release lacking both folders and the needle `arcana-round`. Passed first
time. Rollback:
`ln -sfn /opt/tarot-game/releases/20260919-newsletter-position-f4461e0 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `styles.css?v=round-decks-2`, `tarot-readings.css?v=4`, `tarot.js?v=10` on `/tarot/`.

**Validation.** Suite 692 of 692. Locally at 1280 and 390 px: picker, daily card and flip, reference grid, large
view, Celtic Cross, no horizontal overflow, portrait decks unchanged. Live: the five replaced files and six
sampled images are byte-identical to the commit with the right content types; in a browser,
`/tarot/?deck=dia-de-los-muertos-round` selects the deck, the 310 px round daily card turned over to the Page of
Pentacles, five deck buttons, no broken image. The only console error is the signed-out account check's 401.

## 2026-09-19 Newsletter signup after the chart

Deployed `f4461e0`, static only, at Glenn's request to fix the newsletter position.
`charts/index.html` now keeps **Read my sky** directly after the birth inputs and puts
the optional newsletter in its own form after `#birthday-output`. The existing input
IDs, form associations, consent handling and newsletter script are unchanged. The
form stays within the Birth sky section on mobile and is capped at 680px on desktop.
`celestial-room.css` also keeps the newsletter out of printed chart reports; the Charts
page uses `celestial-room.css?v=newsletter-position-1`.

Release: `/opt/tarot-game/releases/20260919-newsletter-position-f4461e0`, a hardlink copy
of `20260919-earth-warden-116f7bb`. Only `charts/index.html` and `celestial-room.css`
were replaced, unlinked before extraction. Baseline hashes, replacement hashes,
replacement link counts and the unchanged previous files were checked before an
atomic symlink switch. Both live HTTPS files then matched the commit's bytes.

Validation: 26 existing newsletter UI, site-shell and chart-room tests passed. Local
browser checks at 1440px and 390px confirmed input/button, result, signup order and
that an invalid newsletter email does not prevent a birth reading. Live mobile
verification regenerated the sample natal chart and confirmed signup below the result.
No signup email was sent. No backend or subscriber-data changes.

Rollback: `ln -sfn /opt/tarot-game/releases/20260919-earth-warden-116f7bb /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

## 2026-09-19 The Earth Warden reading deck

Deployed `116f7bb`. **Static only.** Glenn's brief: a new original deck, "earth warden", "feminine aspect",
art made through the API; he chose luminous mythic fantasy, an all-women cast and one generation run, approved
the design and its cost in chat, saw the contact sheets, and said deploy.

**The deck.** 78 fronts and a back generated with `tools/make_deck_art.cjs` (OpenAI images API, `gpt-image-2`,
1024x1536, medium quality, 1,372 output tokens each) from `deck-art/earth-warden/scenes.json`: one style
preamble, 78 scenes written for an all-women cast with exact object counts, per-suit object definitions
(living staves, stone-and-shell chalices, obsidian swords, flower-carved gold discs) and a reversible back. No
artist is named in any prompt, label or description, and the scenes file says none may be added. The Ten of
Swords is a cloak on a dawn shore with ten blades and no body, written that way so the API would not refuse it.
Card names are standard, so the site's meanings apply unchanged.

**Review.** Every image looked at by eye (two count-audit agents died on the Claude spend limit before
counting anything). Majors, courts and the back were clean: all women, no lettering, right symbols. Eleven
numbered cards had the wrong number of suit objects (Wands 6, 8, 9, 10; Cups 3, 9, 10; Swords 8; Pentacles 6,
8, 9) and were corrected with `tools/edit_card_art.cjs --quality medium`, each recounted from a zoomed crop.
What the Ten of Wands taught over seven attempts: asking this model to add or remove one object moves the
count by two; asking for small countable groups ("five, a gap, then five") works; and chained edits darken and
grain the image, so an instruction that works should be re-applied near the original. The Five of Wands reads
as five or six staves depending on the eye and was left. Originals and attempts are in
`deck-art/earth-warden/raw-fronts/rejected/` (git-ignored natives); prompts and usage are in
`deck-art/earth-warden/generation-records/`.

**Build and wiring.** `python tools/build_companion_decks.py --deck earth-warden --web-only` (the builder no
longer lists the two decks removed this morning, so a rebuild cannot restore them): titles typeset in a footer
below the uncropped art, 360-wide cards and 1080-wide large views, 49 MB. `readingDecks` gains `earth-warden`;
the chooser shows Ishtar Insights, Earth Warden, Arts & Crafts; the Tarot page's descriptions and `about.html`
say three decks. Print canvases were not built.

**Release.** `/opt/tarot-game/releases/20260919-earth-warden-116f7bb`, a `cp -al` hardlink copy of
`20260919-ishtar-counts-70413c6`, by `/tmp/ishtar-earth-warden.sh`: 161 files, 158 new under
`assets/earth-warden-deck/` and 3 replaced (`tarot.js`, `tarot/index.html`, `about.html`), each `rm -f`'d first.
Gated on `current`, on the previous release having no deck folder, on the sha256 of all 161 files, on a link
count of 1 for the three replaced files, on 78 cards and 79 large views being present, and on the previous
release still lacking the folder and the needle `earth-warden`. Passed first time. Rollback:
`ln -sfn /opt/tarot-game/releases/20260919-ishtar-counts-70413c6 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache key.** `tarot.js?v=9` on `/tarot/`.

**Validation.** Pages and sample card, large and back images 200 with `image/jpeg`; nine sampled large images
hash-identical to the commit; the served `tarot.js` and Tarot page carry the deck. In a browser at
ishtarinsights.com, `/tarot/?deck=earth-warden` selects the deck, the back loads, the daily card turned over
to the deck's Page of Pentacles, no image is broken and the content-security policy blocks nothing. Suite 692
of 692.

**Also this night.** The 03:30 `Ishtar-Daily-Prose` run ended `rc=1`: llama.cpp did not become healthy within
180 seconds while loading Glimmer from `N:`, and the server was healthy a few minutes later. No visitor
impact, the live site held prose through 2026-09-24; the off-site backup step ran. If it recurs, raise the
wait in `%LOCALAPPDATA%\hermes\llama-server\start.ps1` or keep the Glimmer file on local disk.

## 2026-09-19 Ishtar deck: the number of suit objects corrected on 13 cards

Deployed `70413c6`. **Static only, images only.** Glenn: "some cards don't have correct number of totems",
then "fix unattended".

**Audit.** All 56 suit cards counted at full size by four independent counters, one per suit, each listing
every object by position before totalling; every card flagged was then counted again by eye from a zoomed
crop. Wrong, as shown to visitors: Five of Wands 6, Ten of Wands about 15; Six of Cups 7, Eight 9, Nine 10,
Ten 13; Six of Swords 5, Eight 10, Nine 10; Six of Pentacles 5, Seven 8, Eight 14 (eight on the arch and six
more on the workbench), Nine 8. All 16 court cards show one object. Judgement calls left as they are: the Four
of Wands' two outer garland posts (counted as wands), the Six of Wands' banner pole (not counted), the Queen of
Wands' forked staff (one), the King of Pentacles' engraved aureole (not a coin). Not a count defect but noted:
the Two and Three of Pentacles' discs carry an eight-point star, not the lotus the rest of the suit uses.

**Fix.** The repo holds no prompts for this deck, so each card was corrected with `tools/edit_card_art.cjs`:
the image edit API (`gpt-image-2`, high quality) is given the existing raw illustration and an instruction, and
repaints only what the instruction names. What was learned: "remove one" overshoots (the first Seven of
Pentacles lost three coins); naming each object by position ("the fourth coin from the top", "the outermost
sword at the far left") works, and adding to a too-small count is more reliable than removing from a
too-large one. 27 edits for 13 cards. Every result was counted before it was accepted, and the 13 were checked
again after typesetting because the builder crops about 5% off each side and lays the title over the bottom:
the first corrected Nine of Pentacles had its ninth coin under the title, so the coin was moved into her hand.
Originals and failed attempts are kept in `deck-art/ishtar-insights/raw-fronts/rejected/` with their counts in
the file names; instructions and usage are in `deck-art/ishtar-insights/generation-records/`. Only the 13 cards
were typeset (`build_ishtar_print.build_card`) and exported; the print sheet layouts under
`print-ready/sheets/` still hold the old art and need `python tools/build_ishtar_print.py` before any printing.

**Release.** `/opt/tarot-game/releases/20260919-ishtar-counts-70413c6`, a `cp -al` hardlink copy of
`20260919-remove-two-decks-b2e92ab`, by `/tmp/ishtar-counts.sh`: 26 files replaced (13 cards at 360 and 900
wide), each `rm -f`'d first. Gated on `current`, on the previous release not already serving the corrected
Nine of Pentacles, on the sha256 of all 26 against the commit's blobs, on a link count of 1 for each, and on
the previous release's copy being unchanged afterwards. Passed first time. Rollback:
`ln -sfn /opt/tarot-game/releases/20260919-remove-two-decks-b2e92ab /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Validation.** All 26 images downloaded from ishtarinsights.com hash-identical to the commit; pages 200.
Images are cached for seven days since this morning's nginx change, so a visitor who viewed one of these
cards in the hour before this release may see the old art until then; nobody else will.

## 2026-09-19 The two artist-named reading decks removed

Deployed `b2e92ab`. **Static only.** Glenn's decision ("remove both decks that could be a problem") after the
About page made the decks' AI origin explicit: "Moebius-inspired" and "Francis Bacon-inspired" used two real
artists' names as product labels for AI-generated art. The Arts & Crafts deck names a movement, not a person,
and stays.

**Release.** `/opt/tarot-game/releases/20260919-remove-two-decks-b2e92ab`, a `cp -al` hardlink copy of
`20260919-privacy-backup-6897e95`, by `/tmp/ishtar-remove-decks.sh`. Thirteen files replaced (`tarot.js`,
`tarot/index.html`, `styles.css`, `site-shell.js`, `tarot-reference.js`, `about.html` and the other seven
pages' HTML for the shell key), each `rm -f`'d first. **First release that removes files:** after extraction
the script `rm -rf`s `assets/light-minimal-deck` and `assets/expressive-figures-deck` (316 files, 66 MB) in
the new release only, which drops that release's hardlinks; gated on the previous release holding the same
316 files before and after. Other gates: `current`, sha256 of the thirteen files, link count 1, no "moebius"
in the new `tarot.js` or Tarot page, and the previous `tarot.js` still naming it. Passed first time. Rollback
restores the decks:
`ln -sfn /opt/tarot-game/releases/20260919-privacy-backup-6897e95 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.
Older release folders on the VPS still hold the art on disk, unserved. In the repo the art is in git history;
the source material under `deck-art/` was not touched.

**Change.** Two entries out of `readingDecks` and two buttons out of the chooser, which is now
`repeat(auto-fit, minmax(240px, 1fr))` so two decks fill the row. The ids `moebius` and `bacon` no longer
exist, so an old `?deck=` link, a saved browser choice or a journal reading made with a removed deck falls
back to the Ishtar deck through the `Object.hasOwn(readingDecks, …)` guards that were already there; the
reading itself still opens. Copy that counted four decks corrected: the Tarot page's descriptions and
`about.html` say two, the hero strip says "A daily card, full spreads, every card explained".

**Cache keys.** `tarot.js?v=8`, `tarot-reference.js?v=2` (a comment only), `styles.css?v=two-decks-1` on
`/tarot/`; `site-shell.js?v=12` on all eight pages. The reference pages are unaffected (drift check clean).

**Validation.** Pages and the two remaining decks' images 200; the removed decks' images 404;
`/tarot/?deck=moebius` 200. No served page or script names either artist. In a browser on the live site,
`/tarot/?deck=bacon` opens on the Ishtar deck, switching to Arts & Crafts loads its back, no image is broken
and the content-security policy blocks nothing. Suite 692 of 692. Images are now cached for seven days, so a
visitor who opened one of those decks in the hour between the cache change and this release may see its cards
from their own browser cache until then.

## 2026-09-19 Hardening: self-hosted fonts, security headers, cache lifetimes, off-site backup

Four changes Glenn approved as one pass. **Static (two releases), nginx, and one script on GLENNHOMEPC.**

**Self-hosted fonts, `5ab933c`.** `/opt/tarot-game/releases/20260919-self-hosted-fonts-5ab933c`, from
`20260919-trust-pages-f02a27e`, by `/tmp/ishtar-self-fonts.sh`: 183 files, 170 replaced and 13 new under
`assets/fonts/` (eight woff2 files, latin and latin-ext, 164 KB; `fonts.css`; three OFL texts; a README).
Usual gates plus "the previous release has no `assets/fonts`" and "no shipped page still links
`fonts.googleapis.com`". The font blobs were checked byte-identical to the downloaded files. Every page and
the reference-page generator now link `/assets/fonts/fonts.css?v=1`; the five policy pages, which loaded no
fonts at all to avoid the Google request, get the typefaces too. `privacy.html` and `cookie-policy.html` no
longer name Google as a third party. In a browser on the live site, home, Charts, Tarot and a reference page
made no request to any other origin.

**nginx, `server/harden-nginx.sh`.** Touches only this site's server block, one snippet
(`/etc/nginx/snippets/ishtar-security-headers.conf`) and one map file (`/etc/nginx/conf.d/ishtar-cache.conf`);
the other sites on the VPS are untouched and were checked to still answer. Backs the site file up beside
itself, runs `nginx -t`, restores all three files on failure. Dry-run locally against a copy of the live file
first. A location with its own `add_header` inherits none from the server, so the snippet is included at
server level and in each such location.
- Headers: HSTS six months (no `includeSubDomains`, no preload), `nosniff`, `X-Frame-Options DENY`,
  `Referrer-Policy strict-origin-when-cross-origin`, a `Permissions-Policy` denying geolocation, camera,
  microphone, payment and usb, `server_tokens off`, and a content-security policy:
  `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self'
  data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self';
  frame-ancestors 'none'`. `'unsafe-inline'` stays because every page has a small inline script and the cards
  set inline custom properties. Run first as Report-Only: eleven surfaces (the eight pages, a reference page,
  the unsubscribe page, the Django admin login) produced no violation, and a deliberate probe proved
  violations were being captured. Then enforced; inline scripts, inline styles, sign-in and the charts still
  work and the console shows no "Refused". To go back: `sh /tmp/harden-nginx.sh report-only`, or copy
  `/etc/nginx/sites-available/ishtarinsights.com.bak-20260919073340` over the site file and reload.
- Cache: a `.css` or `.js` asked for with a `?v=` key is `public, max-age=31536000, immutable`; fonts 30 days;
  images 7 days; HTML, unversioned scripts and data stay `no-cache`; `/sky/daily/` and the API are unchanged.
  Checked per type with `curl -I`, including that `/?v=1` stays `no-cache`. Consequence: a changed image now
  takes up to a week to reach a returning visitor unless its URL changes.

**Off-site backup.** `tools/pull_vps_backup.ps1` pulls the newest `/var/backups/ishtar-app/db-*.sqlite3` to
`N:\backups\ishtar-app` over SSH, verifies its sha256 against the server, and keeps 14, matching the server so
the privacy page's "about two weeks" stays true. Called from `C:\Users\glenn\Scripts\daily-prose.ps1` (the
03:30 task's wrapper) in its `finally`, inside a try/catch that cannot change the prose job's exit code; no new
scheduled task. First pull: 249,856 bytes, sha256 verified, `pragma integrity_check` ok, 18 tables. Not
encrypted at rest on the NAS (Claude proposed "encrypted" and did not build it; the transfer is encrypted).

**Privacy wording, `6897e95`.** `/opt/tarot-game/releases/20260919-privacy-backup-6897e95`, from the fonts
release, by `/tmp/ishtar-privacy-backup.sh`: `privacy.html` only, saying a second set of fourteen copies is
kept on a private storage device of ours in the United States. Rollback for either static release:
`ln -sfn /opt/tarot-game/releases/<previous> /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Validation.** All pages 200; `fonts.css?v=1` immutable, a woff2 30 days, HTML `no-cache`, the API `no-store`;
the enforced policy header present; `privacy.html` carries the new sentence and no mention of Google; the home
page has no `fonts.googleapis` link. Suite 692 of 692.

## 2026-09-19 About and privacy pages, footer links, and three corrections

Deployed `f02a27e`. **Static only.**

**Release.** `/opt/tarot-game/releases/20260919-trust-pages-f02a27e`, a `cp -al` hardlink copy of
`20260918-reference-pages-dbe3640`, by `/tmp/ishtar-trust-pages.sh`. 174 files: 172 replaced (the 157
generated reference pages, whose static footer changed; the eight pages' HTML; `site-shell.js`,
`storage-preferences.js`, `styles.css`, `sitemap.xml`; `cookie-policy.html`, `newsletter-privacy.html`,
`unsubscribe.html`), each `rm -f`'d before extraction, and 2 new (`about.html`, `privacy.html`). File list from
`git diff --name-status dbe3640 HEAD` without `docs`, `tools`, `tests`. Tar built with
`git -c core.autocrlf=false archive`, extracted locally and all 174 files hashed against the commit's blobs;
the 172 live files confirmed byte-identical to `dbe3640`; needles `about.html` (in `site-shell.js`) and
`ishtar-sun-sign-v1` (in `storage-preferences.js`) confirmed absent from the live release. Gated on `current`,
on the previous release having no `about.html`, on the sha256 of all 174 files, on a link count of 1 for every
shipped file, on the previous release still lacking both new files and both needles, and on the sitemap
holding 166 `<loc>` entries. Passed first time. Rollback:
`ln -sfn /opt/tarot-game/releases/20260918-reference-pages-dbe3640 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Change (competitive brief, finding 3: no about page, no named person, no general privacy policy).**
- `about.html`, in Genevieve's first person (Glenn: "gen is ishtar"): what the site is, how it is calculated,
  written and drawn, what it is for, contact. Candid that the daily horoscope and newsletter are model-written
  on our own hardware and that the reading decks and divination art are AI-made (Glenn chose "fully candid").
- `privacy.html`, written from an inventory of the backend with every claim traced to code: what the server
  stores and only when asked, Resend / Mailchimp / Google Fonts as the whole third-party list, IPs in rate
  limits only, Bluehost VPS in the United States, nightly backups with fourteen kept, deletion routes. Claude
  added three commitments Glenn accepted by proceeding: not directed to children under 13, data requests
  honoured wherever the visitor lives, and notice on the site before a change affecting saved data. Not
  reviewed by a lawyer.
- Footer on every page: About · Contact · Privacy. Both pages are in the sitemap (166 URLs).
- Declining browser storage now also clears `ishtar-sun-sign-v1` (added 2026-09-18 and missed by
  `clearSaved()`); test written first and seen to fail.
- `cookie-policy.html` said birth details and names are never sent to the server, untrue since account chart
  saving; corrected, Sun sign listed, linked to the privacy page.
- Policy-page headings were white with a shadow on the paper background (the global hero `h1` style), live on
  the cookie and newsletter-privacy pages since they were written; fixed in `styles.css`.

**Cache keys.** `site-shell.js?v=11` and `storage-preferences.js?v=sun-sign-1` on all eight pages and, through
the generator, on the 157 reference pages; `styles.css?v=policy-2` on the five policy pages only, since no
other page uses `.policy-page`.

**Validation.** All eight pages, `/api/health/`, the five policy pages, three reference pages, the sitemap
(166 `<loc>`, `about.html` present) and the three assets return 200; six needles confirmed on served files. In
a browser at ishtarinsights.com: the About heading is dark with no shadow, its mail link is
`hello@ishtarinsights.com`, the cookie page's heading is dark, and the home footer reads "About · Contact ·
Privacy · Cookies & browser storage · Cookie settings". Suite 692 of 692.

**Open.** Genevieve has not read the About page's words; "Genevieve" versus "Gen", and whether the operator
line should name Glenn, were left at Claude's defaults. `hello@` relies on the ImprovMX catch-all recorded in
`docs/NEWSLETTER.md`; not tested with a real message. How the card, hexagram and rune texts were written is
stated only as "written for this site".

## 2026-09-18 Reference pages: 78 cards, 64 hexagrams, 12 signs, and a full sitemap

Deployed `dbe3640`. **Static only.** How the pages are built and when to rebuild them: `docs/REFERENCE-PAGES.md`.

**Release.** `/opt/tarot-game/releases/20260918-reference-pages-dbe3640`, a `cp -al` hardlink copy of
`20260918-critique-fixes-2b2969b`, by `/tmp/ishtar-reference-pages.sh`. 169 files: 11 replaced (the eight
pages' HTML, `site-shell.js`, `site-shell.css`, `sitemap.xml`), each `rm -f`'d before extraction, and 158 new
(`reference-pages.css` and 157 `index.html` files under `tarot/cards/`, `divination/i-ching/`, `sky/signs/`).
The file list came from `git diff --name-status 2b2969b HEAD`, excluding `docs`, `tools` and `tests`, which the
release does not serve. The tar was built with `git -c core.autocrlf=false archive`, extracted locally and all
169 files hashed against the commit's blobs before shipping; the 11 live files were confirmed byte-identical
to `2b2969b` and the needle `masthead-title` absent from the live shell. Gated on `current`, on the previous
release having no `tarot/cards`, on the sha256 of all 169 files, on a link count of 1 for the 11 replaced
files, on the previous release still lacking `tarot/cards`, `reference-pages.css` and the needle afterwards,
and on the new `sitemap.xml` holding 164 `<loc>` entries. Passed first time. Script written locally, shipped
and run as three separate commands. Rollback:
`ln -sfn /opt/tarot-game/releases/20260918-critique-fixes-2b2969b /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Change (from the competitive brief: all content sat inside 8 pages and the sitemap listed 7 URLs).**
`tools/build_reference_pages.cjs` generates one static page per tarot card, I Ching hexagram and zodiac sign,
three indexes and the sitemap, from the site's own data modules; the output is committed and a drift test
fails when it is stale. Each page has its own `<h1>` (the shared header's title is demoted through the new
`SiteShell.render({heading: 'p'})`), canonical, Open Graph and Twitter tags, and `WebPage` + `BreadcrumbList`
JSON-LD. The footer on every page links the three indexes. No new interpretive prose was written. Built by
subagent-driven development from `docs/superpowers/plans/2026-09-18-reference-pages.md`; the whole-branch
review changed a false "in a sentence" heading on the sign pages, shortened the sign and hexagram titles
(longest 64 characters before the site name), and added a sweep for "undefined" in generated output and a
check of `src` as well as `href`.

**Cache keys.** `site-shell.js?v=10` and `site-shell.css?v=7` on all eight pages; `reference-pages.css?v=1`.

**Validation.** All eight pages, `/api/health/`, the three indexes, five sample pages, `/sitemap.xml` (164
`<loc>`), the three assets, one sign banner and one card image return 200; `/tarot/cards` without the slash
returns 301 to the slashed URL. In a browser at ishtarinsights.com: The Star has one `<h1>`, its image, a
working sign-in dialog, `twitter:card` `summary` and both JSON-LD types; hexagram 11 draws three broken lines
over three solid, labelled "Hexagram 11: Earth over Heaven"; Aries shows "Aries in brief", its banner, and the
button to `/sky/?sign=aries#daily-horoscope`. Suite 691 of 691. Not done: the schema.org validator, and
submitting the sitemap in Google Search Console (needs Glenn's Google account).

**Open.** The hexagram pages state 64 times that the line texts are original reflections and not a
translation; Glenn to confirm `iching-lines.js` had an originality review. Sign pages carry about 100 words
each until per-sign copy is written.

## 2026-09-18 First-visit critique fixes

Deployed `2b2969b`. **Static only.**

**Release.** `/opt/tarot-game/releases/20260918-critique-fixes-2b2969b`, a `cp -al` hardlink copy of
`20260918-lotus-eye-0739216`, by `/tmp/ishtar-critique-fixes.sh`. Thirteen files replaced (`site-shell.js`,
`site-shell.css`, `hub.js`, `hub.css`, `daily-horoscope.js` and all eight pages' HTML), each `rm -f`'d before
extraction. The tar was built with `git -c core.autocrlf=false archive` and its contents hashed against the
commit's blobs before shipping; the thirteen live files were confirmed byte-identical to `0739216` and free of
the needle `ishtar-sun-sign-v1`. Gated on `current`, on the sha256 of the thirteen files, on a link count of 1
for each, and on the previous release still lacking the needle. Passed first time. Rollback:
`ln -sfn /opt/tarot-game/releases/20260918-lotus-eye-0739216 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Change (from a first-visit walk of the live site, at Glenn's "let's fix").**
- The hero subline states the offer ("Free tarot readings, a real birth chart and a daily horoscope. No ads,
  nothing to install.") and the strip names Tarot, Astrology and Older traditions with one fact each. The copy
  is Claude's; the headline is unchanged. On phones the strip is near-opaque so it reads over the moon arc.
- Hero and hub links carry the section hash (`/tarot/#tarot-readings`, `/charts/#birthday-room`,
  `/sky/#sky-calendar`), which `mobile-sections.js` already follows, so a phone lands on an open fold.
- The hub's "Your Sun sign" is an inline picker when no birth profile exists. The choice is kept under the
  `IshtarStorage` key `ishtar-sun-sign-v1` (memory only unless optional saving is allowed) and travels to the
  Sky page as `/sky/?sign=<name>#daily-horoscope`; the Sky widget honours `?sign=`, then the stored key, and
  "Use my birth sign" clears it.
- The horoscope's Moon line says its snapshot is 12:00 UTC and links to the live Moon below, since the two can
  show different signs on the same page.

**Cache keys.** `site-shell.js?v=9` and `site-shell.css?v=6` on all eight pages; `hub.js?v=2`,
`hub.css?v=sign-1` on `/`; `daily-horoscope.js?v=4` on `/sky/`.

**Validation.** All eight pages, `/api/health/` and the five assets return 200; needles confirmed on the served
`hub.js`, `site-shell.js` and `daily-horoscope.js`; every page serves `site-shell.js?v=9`. In a browser at
ishtarinsights.com: picking Sagittarius on the hub produced the Sky link, and `/sky/?sign=sagittarius` opened
on Sagittarius with the new Moon line. Locally at 375px before the deploy: "Begin a reading" opened the Tarot
fold with the deck on screen (lotus eye 59px wide), no horizontal overflow. Suite 677 of 677.

## 2026-09-18 The lotus eye on the Ishtar card back

Deployed `0739216`. **Static only.**

**Release.** `/opt/tarot-game/releases/20260918-lotus-eye-0739216`, a `cp -al` hardlink copy of
`20260918-newsletter-assets-9443f6c`, by `/tmp/ishtar-lotus-eye.sh`. Three files replaced (`styles.css`,
`tarot.js`, `tarot/index.html`), each `rm -f`'d before extraction. Before the run, the three live files were
confirmed byte-identical to `8f70053` and free of the needle `lotus-eye`. Gated on `current`, on the sha256 of
the three files against the commit's blobs, on a link count of 1 for each, and on the previous release still
lacking `lotus-eye`. The first run aborted at the hash gate with the site untouched: the tar had been built
without `-c core.autocrlf=false` (see the 2026-09-17 entry); rebuilt, the second run passed. Rollback:
`ln -sfn /opt/tarot-game/releases/20260918-newsletter-assets-9443f6c /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Change (Glenn's request: the lotus on the card back opens as an eye occasionally).** `cardVisual` in
`tarot.js` adds an inline SVG eye over the back image, Ishtar deck only (the other backs have no lotus). CSS
only, a 16s cycle: closed about 10s, then open, glance, blink, close. The daily card first opens about 4s after
load; spread cards are staggered 5s apart through `--eye-delay`. It stays closed under
`prefers-reduced-motion`. Size (27% of the card width) and cycle length are single values in `styles.css`.

**Cache keys.** `styles.css?v=lotus-eye-1` and `tarot.js?v=7`, on `/tarot/` only; no other page draws the eye.

**Validation.** `/`, `/tarot/`, `/sky/`, `/api/health/` and both assets return 200; the served `tarot.js`
carries `class="lotus-eye"` and the served CSS `@keyframes lotus-eye-open`. In a browser at
ishtarinsights.com/tarot/ the eye was open in the lotus heart 5.5s after load. Suite 677 of 677. Not checked
at phone width.

## 2026-09-21 The weekly newsletter sends itself

Deployed `5940d2e`. **Backend only** (no static release; the builder and the Sunday job run on Glenn's box).

**What changed.** `manage.py draft_campaign` gains `--send`. It sends the campaign to the whole audience only
when Mailchimp's own `send-checklist` reports ready, the manifest's `signs_missing` is empty, and the audience
would not take the month past the free plan's 500 sends. That last one is a hard refusal here where the
non-sending path only warns: unattended, a growing list would otherwise blow the quota mid-month. Each refusal
leaves the draft in place. `existing()` still refuses any campaign not in `save` status, so a re-run cannot
send twice. `deploy-app.sh` now also writes `/usr/local/bin/ishtar-draft-campaign`, whole on every run like the
two cron entries, so the Sunday job's remote command needs no quotes, no `&&` and no environment of its own.

Off-repo: `C:\Users\glenn\Scripts\weekly-prose.ps1` grows a tail that runs only when the proofreader returned
0 — `build_newsletter.cjs --push`, then `ssh vps ishtar-draft-campaign <week> --send`. It never passes
`--allow-missing`, so a weak week (proofreader 3) or an unfit sign (builder 5) means no issue that week rather
than a degraded one. The Monday is read back from the builder's own push line, never recomputed here. The
task's Last Result is now "did the newsletter go out".

**This reverses the rule** that nothing in the repo may send a campaign. Glenn's decision, 2026-09-21;
`docs/NEWSLETTER.md` records it as his and marks the spec above it out of date.

**Validation.** `manage.py test newsletter`: 55 of 55, including five new tests for the send gates and the
existing `test_never_sends_or_schedules`, which now proves `--send` is the only path that can send. Deploy
health check `{"ok": true}`. Wrapper installed 755 root:root. The full remote chain was rehearsed from Windows
through `cmd /c ssh`: `ishtar-draft-campaign 2026-09-21 --send` answered `a campaign titled 'Ishtar Insights
2026-09-21' is already sent; not touching it` and returned 1 to PowerShell, so every link was exercised with
nothing sent. The builder was rehearsed the same way: rc 0, 42.3 KB, 12 of 12 signs, pushed, and the tail's
regex parsed `2026-09-21` out of its real output. `weekly-prose.ps1` parses clean.

**Not yet proven:** a real unattended send. The first is Sunday 2026-09-27 04:30, for the week of 09-28.

## 2026-09-18 Newsletter issue builder, images and the draft command

Deployed `34e78f2`. **Static (new files only) and backend.**

**Static release.** `/opt/tarot-game/releases/20260918-newsletter-assets-9443f6c`, a `cp -al` hardlink copy of
`20260918-newsletter-mailchimp-8a638d9`, by `/tmp/ishtar-newsletter-assets.sh`. Twenty-six new files under
`assets/newsletter/` (masthead, moon arc, twelve sign banners, twelve glyph PNGs, about 1.6 MB); nothing
existing was replaced. Gated on `current`, on the previous release having no `assets/newsletter`, on the sha256
of all 26 files against the commit's blobs, and on the previous release still having none afterwards. Rollback:
`ln -sfn /opt/tarot-game/releases/20260918-newsletter-mailchimp-8a638d9 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`
(a drafted or sent issue would then show its styled alt text in place of images).

**Backend.** The documented `git archive` path and `sh /tmp/deploy-app.sh`. No migration. Adds
`manage.py draft_campaign`, the setting `NEWSLETTER_ISSUE_DIR` (default `/var/lib/ishtar-app/newsletter`), and
lets `mailchimp._request` take an empty reply. Health check `{"ok": true}`.

**Validation.** All 26 image URLs return 200 with `image/jpeg` or `image/png`; `/`, `/sky/`, `/tarot/` and
`/api/health/` return 200. `sync_mailchimp` by hand after the deploy: `pushed=0 removed=0 deleted=0 failed=0`.
First real `build_newsletter.cjs --push` for the week of 2026-09-21: 40.5 KB, 12 of 12 signs, files on the VPS
root-owned 644, sha256 equal to the manifest's. First `draft_campaign 2026-09-21 --test <owner>`: draft created
(Mailchimp web id 15063169), test sent, and the checklist reported what was true: scheduling is unavailable on
the free plan, and **the audience had no subscribed member** (two pending confirmation, none with a sign), so
Mailchimp would not send. Nothing in the repo can send a campaign; Glenn sends in Mailchimp.

**After the test sends (no deploy; the builder runs locally, and only the issue files and the draft changed).**
Test 1, new Outlook in dark mode: solid backgrounds arrived washed out and the filled gold button brown.
`c386c4f` locks every solid background with a same-colour gradient and outlines the buttons. Test 2: the
backgrounds and button held, but the two dark borders (panel `#3d5a5a`, footer rule `#3a2a47`) arrived as a
pale line, and the overview read "the Moon is Full moon in Aries". `4d5aaf0` drops the dark borders (a border
colour cannot be locked; the light gold ones survive) and makes the writer reject a pasted moon-phase label.
The Scorpio and overview sentences were corrected through `review_weekly_prose.cjs --accept`. The draft was
updated with `draft_campaign 2026-09-21 --replace` (43360 bytes, 12 of 12 signs); two of the campaign's
twelve tests are used.

## 2026-09-18 Newsletter audience sync to Mailchimp

Deployed `8a638d9`. **Backend and static**, in that order and within minutes of each other: the consent
version moves to `2026-09-18-v2` on both sides and the backend rejects a mismatched version.

**Backend.** The documented `git archive` path and `sh /tmp/deploy-app.sh` (see "Accounts service").
Migration `newsletter.0002_subscriber_sun_sign` applied; health check `{"ok": true}`. The deploy wrote
`/etc/cron.d/ishtar-app-mailchimp` (reconcile every ten minutes, errors to `/var/log/ishtar-mailchimp.err`).

**Key.** Glenn pasted the API key himself through `/root/set-mailchimp-key.sh` on the VPS, which reads it
without echo, checks the format, asks Mailchimp for the audience with it (HTTP 200 required) and only then
rewrites the three `MAILCHIMP_*` lines in `/etc/ishtar-app.env`, keeping mode 600. Re-run it to rotate the key.

**Static release.** `/opt/tarot-game/releases/20260918-newsletter-mailchimp-8a638d9`, a `cp -al` hardlink
copy of `20260918-prose-phone-dd29b65`, by `/tmp/ishtar-newsletter-mailchimp.sh`. Eleven files replaced
(`index.html`, `newsletter.js`, `account-core.js`, `newsletter-privacy.html`, `account/index.html` and the
six topic pages for the `account-core.js?v=newsletter-sign-1` cache key), each `rm -f`'d before extraction.
Gated on `current`, on the sha256 of all eleven files against the commit's blobs, and on the previous
release's `newsletter.js` still lacking `sunSign`. Rollback:
`ln -sfn /opt/tarot-game/releases/20260918-prose-phone-dd29b65 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.
A static rollback alone breaks signups (the old page sends consent v1); roll the backend back with it, or
empty `MAILCHIMP_API_KEY` to stop only the Mailchimp calls.

**Validation.** `/`, `/tarot/`, `/charts/`, `/sky/`, `/account/`, `/newsletter-privacy.html` and
`/api/health/` return 200; the served `newsletter.js` carries `sunSign` and the v2 consent version; the
home page carries `#newsletter-sign`. First `sync_mailchimp` by hand: `pushed=1 removed=0 deleted=0
failed=0`; afterwards the database held 2 rows and the audience 2 members (1 `subscribed`, 1 `pending`).
Both sending domains showed Authenticated in Mailchimp before the key went in.

**Follow-up the same afternoon.** `8e682e9`, backend only. Glenn's live signup reached Mailchimp with
`SIGN` and `SITEUNSUB` empty: Mailchimp answers 200 and drops the whole `merge_fields` update when the
member's other merge data fails its validation, and the account owner's contact carries a malformed
`ADDRESS` from account signup. `push` now sends `skip_merge_validation=true` (both values are generated
here). Checked live afterwards: `subscribed`, `SIGN` `sagittarius`, `SITEUNSUB` ending in the row's token.
The reconcile only pushes absent members, so it would not have repaired this; the row was pushed by hand.

## 2026-09-18 Daily reading at 250 to 300 words, in three paragraphs

Deployed `17b7bb7`. **Static only.**

**Release.**
- Released as `/opt/tarot-game/releases/20260918-prose-length-17b7bb7`, a `cp -al` hardlink copy of
  `20260917-home-label-3a57392`, by `/tmp/ishtar-prose-length.sh`.
- Three files were replaced (`daily-horoscope.css`, `daily-horoscope.js`, `sky/index.html`), each `rm -f`'d
  before extraction. The tar was built with `git -c core.autocrlf=false archive`.
- The deploy was gated on `current`, on the sha256 of the three extracted files against the commit's blobs,
  and on the previous release's `daily-horoscope.css` still lacking `pre-line` after the extraction (a
  hardlink that had been written through would have changed it).
- The previous release is retained for rollback:
  `ln -sfn /opt/tarot-game/releases/20260917-home-label-3a57392 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.
  A rollback leaves the long day files in place; the older CSS shows them as one block of text.

**Change.** Glenn asked for the model-written reading to run 250 to 300 words. The writer's brief now asks
for three paragraphs (the sky, a scene, the advice) separated by a blank line, and `.dh-prose` renders the
breaks with `white-space: pre-line`; `.dh-main:has(.dh-prose)` top-aligns the sign glyph beside the taller
text. The disclosure says "the reading", not "the paragraph". Details and measurements are in
`docs/DAILY-HOROSCOPE.md`.

**Follow-up release the same morning.** `dd29b65`, released as
`/opt/tarot-game/releases/20260918-prose-phone-dd29b65` (a hardlink copy of the release above, two files
replaced: `daily-horoscope.css`, `sky/index.html`; same gates, by `/tmp/ishtar-prose-phone.sh`). Measured on
the live page at 390px, the reading sat in a 219px column beside the sign glyph and ran 1259px tall; the
follow-up stacks the glyph above a model-written reading on screens up to 700px, which gives it 274px and
1033px. Rollback to the first release of the day:
`ln -sfn /opt/tarot-game/releases/20260918-prose-length-17b7bb7 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Cache keys.** `daily-horoscope.css?v=3` (`v=2` in the first release), `daily-horoscope.js?v=3`.

**Day files.** 2026-09-18 to 2026-09-24 were regenerated at the new length with
`node tools/write_daily_prose.cjs --from 2026-09-18 --days 7 --force --push`, after the static release so
that no three-paragraph file was served to the older CSS. A day of twelve signs takes about eight minutes.
The 2026-09-23 Taurus paragraph that had been written by hand earlier the same morning (Glimmer had omitted
it under the old 120-word ceiling) was replaced by this run along with the rest of that day. The run
wrote 83 of 84 readings (2026-09-20 Aquarius omitted after three "will" rejections); a second run over the
same window without `--force`, using the gap-filling added the same morning, asked for that one sign only
and pushed the completed day. Served files afterwards: 12 of 12 signs on all seven days, every reading in
three paragraphs, daily medians 269 to 284 words, extremes 221 and 338. The local server was returned to the
Qwen profile afterwards.

**Validation after the switch.** The served `/sky/` carries both cache keys; the CSS contains `pre-line`
and, after the follow-up, the stacked-glyph rule; `daily-horoscope.js?v=3` contains the new disclosure
sentence; `/`, `/tarot/`, `/charts/` and `/sky/` return 200. In the built-in browser on the live page:
Aries for 2026-09-18 shows 278 words in three paragraphs with `white-space: pre-line` computed, no
`.dh-lenses`; at 1400px the reading is 943px wide and 327px tall with the glyph top-aligned; at 390px it is
274px wide, `flex-direction: column`, and `scrollWidth <= innerWidth` at both sizes.

## 2026-09-17 Daily prose horoscope

Deployed `c71543f`. **Static plus one nginx location and a new directory.**

**Release.**
- Released as `/opt/tarot-game/releases/20260917-daily-prose-c71543f`, a `cp -al` hardlink copy of
  `20260916-floating-nav-3928834`.
- Four files were replaced (`daily-horoscope.js`, `daily-horoscope-engine.js`, `sky-calendar-engine.js`,
  `sky/index.html`). Because the release is a hardlink copy, each file was `rm -f`'d before being written, or
  the previous release would have changed too (memory: `tar --unlink-first` breaks the same way on
  directories).
- On Windows, `git archive` with the repo's default `core.autocrlf=true` rewrites LF to CRLF on the way into
  the tar, so the first extraction failed all four sha256 checks (sizes and hashes both off). Re-running with
  `git -c core.autocrlf=false archive ...` produced byte-identical files and all four checks passed.
- The deploy was gated on `current`, on the sha256 of the four replaced files (all matched the live release),
  and on the config gate below (`nginx -t` before any reload).
- The previous release is retained for rollback:
  `ln -sfn /opt/tarot-game/releases/20260916-floating-nav-3928834 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Config change.** Before the release switch, one nginx `location` block was inserted into
`/etc/nginx/sites-available/ishtarinsights.com`, ahead of the existing `location / {` (the file had exactly
one such line, confirmed by grep before editing). The prior file is backed up at
`/etc/nginx/sites-available/ishtarinsights.com.before-daily-prose`. `nginx -t` passed and `systemctl reload
nginx` was run only after that. Verbatim:

```
    location ^~ /sky/daily/ {
        alias /opt/tarot-game/daily/;
        default_type application/json;
        add_header Cache-Control "max-age=600";
        add_header X-Content-Type-Options nosniff;
    }
```

**Change.** `/opt/tarot-game/daily/` is a new directory on the VPS, served at `/sky/daily/<day>.json` by the
block above. It holds one JSON file per day of model-written daily-horoscope prose (twelve signs each,
written by the local Muse Glimmer model per `tools/write_daily_prose.cjs`, design at
`docs/superpowers/specs/2026-09-17-daily-prose-design.md`). The directory is written only by
`tools/write_daily_prose.cjs --push`, run from GLENNHOMEPC; nothing on the VPS or in the release writes to
it. The `/sky/` page's client-side `daily-horoscope.js`/`-engine.js` fetch today's file and render the
model's paragraph (`.dh-prose`) when it exists, falling back to the template reading when it does not; no
lens cards are rendered on that path. Three day files were pushed this run: 2026-09-17 (generated fresh,
11/12 signs — Aquarius omitted after three failed attempts, all "more than one paragraph" or truncated
output; the page falls back to the template reading for that sign until it is retried), 2026-09-18 and
2026-09-19 (already reviewed, pushed unchanged).

**Cache keys.** `daily-horoscope-engine.js?v=2`, `daily-horoscope.js?v=2`, `sky-calendar-engine.js?v=4`.

**Validation after the switch.**
- All four replaced files return 200 and the served `/sky/` page carries the three cache keys above;
  `daily-horoscope.js?v=2` contains `dh-prose`.
- `https://ishtarinsights.com/sky/daily/1999-01-01.json` returns 404; `2026-09-18.json` returns 200 with
  `Content-Type: application/json` and `Cache-Control: max-age=600`.
- In the built-in browser at `https://ishtarinsights.com/sky/`: no console errors other than the usual
  signed-out `/api/account/` 401; the default sign (Aries) shows the `dh-prose` paragraph for today
  (2026-09-17, now that the file exists), no `.dh-lenses` cards, the Moon-phase line and the reflection
  question both present. Changing the sign to Taurus produced a different paragraph. At 390px width,
  `document.documentElement.scrollWidth <= window.innerWidth` (390 <= 390, no horizontal overflow).

## 2026-09-16 Floating nav bar with section links

Deployed `3928834`. **Static only.**

**Release.**
- Released as `/opt/tarot-game/releases/20260916-floating-nav-3928834`, a `cp -al` hardlink copy of
  `20260916-iching-polish-ef8e428`.
- Eleven files were replaced (`site-shell.js`, `site-shell.css`, `styles.css` and all eight pages' HTML).
- The deploy was gated on `current`, on the sha256 of the eleven files (all matched the live release), and on
  one must-be-absent check (the old `.section-nav { position: sticky` rule gone from the served CSS).
- The previous release is retained for rollback:
  `ln -sfn /opt/tarot-game/releases/20260916-iching-polish-ef8e428 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Change (Glenn's request: the top nav should float; Charts is a long page).** The nav was written to stick
(`position: sticky; top: 0`) but sat inside a `[data-shell="nav"]` wrapper of its own height, so it scrolled
away. The mount point is now `display: contents` and one `.page-nav` bar sticks at the top on screens over
700px, carrying the page links and, on a page with two or more top-level `[data-fold]` sections, a row of
in-page links built at mount (`SiteShell.collectSections`): Charts gets five, Eastern three, Sky and Tarot two,
the single-section pages none. Sections scroll in under the bar (`scroll-margin-top: 112px`, replacing the
old 170px on the five ids in `styles.css`). Phones keep the bar in the flow, since the folds and their
"↑ Sections" button navigate there. Two tests added to `tests/site-shell.test.cjs`. Suite 568 to 570.

**Cache keys.** `site-shell.js?v=7`, `site-shell.css?v=5` and `styles.css?v=site-shell-2` on all eight pages.

**Validation after the switch.**
- All eight pages and the three assets return 200; keys and needles confirmed on the served files.
- In a browser at ishtarinsights.com, 1400px: `/charts/` shows the bar with Birth sky · Astrocartography ·
  More astrology charts · Chart in time · Horary; after scrolling the bar sits at the top; a section link
  lands with the heading below the bar. Locally at 375px the bar is static and the section row hidden.

## 2026-09-16 I Ching line-text polish

Deployed `ef8e428`. **Static only.**

**Release.**
- Released as `/opt/tarot-game/releases/20260916-iching-polish-ef8e428`, a `cp -al` hardlink copy of
  `20260916-chart-polish-007bae5`.
- Two files were replaced (`iching-lines.js`, `divination/index.html`).
- The deploy was gated on `current`, on the sha256 of both files (matched the live release), and on four
  must-be-absent checks against the served `iching-lines.js` ("At this threshold", "From the position of
  authority", "At the end,", "at the summit").
- The previous release is retained for rollback:
  `ln -sfn /opt/tarot-game/releases/20260916-chart-polish-007bae5 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Change.** 204 of the 384 line texts lose their stock position phrase ("At this threshold", "From the
position of authority", "At the end", "At the beginning" and their variants); only that clause changed in
each, everything else byte-identical. The kicker above each text already names the position and the study
card shows all six lines together, so the phrases read as a template. Four writer rounds were needed because
each sweep exposed the next variant; every round had an originality and fidelity review against the
published translations. A new test refuses the whole phrase family (it would have failed on 204 texts before
this change). The image-naming device ("The image is …") was left as house style. Suite 567 to 568.

**Cache keys.** `iching-lines.js?v=2` on `/divination/` only.

**Validation after the switch.**
- All eight pages and both assets return 200; the keys and needles are confirmed on the served files.
- In a browser at ishtarinsights.com: the I Ching library card for hexagram 3 lists six lines with no stock
  phrase; `IChingLines` holds 64 hexagrams; the only console error is the signed-out session check.

**Also today.** GitHub Pages on the repository was building the whole repo as a Jekyll site on every push to
`main` and failing on `{{ }}` in a plan document. The site is served from the VPS, not Pages; Glenn disabled
Pages in the repository settings (the API now returns 404 for the Pages site).

## 2026-09-16 Chart-saving polish pass

Deployed `007bae5`. **Static only.** No backend change.

**Release.**
- Released as `/opt/tarot-game/releases/20260916-chart-polish-007bae5`, a `cp -al` hardlink copy of
  `20260916-chart-saving-b-ef6f6f5`.
- Fifteen files were replaced (`horary.js`, `celestial-extras.js`, `jyotish.js`, `chart-in-time.js`,
  `natal-room.js`, `account.css`, `account.js` and all eight pages' HTML); nothing was added.
- The deploy was gated on `current`, on the sha256 of the fifteen replaced files (all matched the live
  release), and on two must-be-absent checks (`typeof ChartRooms` gone from `chart-in-time.js`; the stale
  "Three of the six category chips" comment gone from `account.js`).
- The previous release is retained for rollback:
  `ln -sfn /opt/tarot-game/releases/20260916-chart-saving-b-ef6f6f5 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Change.** The items the C5a and C5b reviews parked: horary restores the form and status line when a
reopened cast fails; Two skies keeps the restored banner while the partner form is edited, and composite
and Davison reopens check their own engine; Jyotish resets the chart format on reopen and shows the Gochar
banner above the date controls, clearing it when the saved chart is dismissed from another tab; chart in
time returns to today's defaults on "Use my chart" and invalidates cached models when the birth changes;
three unreachable guards removed; the natal room's two click listeners folded into one; the save control
and restored banner hidden in print; a stale journal comment corrected. Nine tests added, each shown to
fail without its fix. Suite 558 to 567.

**Cache keys.** `horary.js?v=3`, `celestial-extras.js?v=7`, `chart-in-time.js?v=3` on charts;
`jyotish.js?v=4` on eastern; `natal-room.js?v=10` on charts, eastern and sky; `account.css?v=c5-2` and
`account.js?v=pages-5` on all eight pages.

**Validation after the switch.**
- All eight pages and the seven changed assets return 200; every key and needle confirmed on the served
  files (each checked with `git show 007bae5:<file> | grep -cF` first).
- In a browser at ishtarinsights.com: on `/eastern/` a reopened chart on the Gochar tab shows its banner
  as the section's first child, and "Use my chart" from the rashi tab clears it; on `/charts/` "Use my
  chart" after a reopened lunar return returns the offset to 0; the only console error is the signed-out
  session check.
- Signed-in saving and reopening through the journal were not exercised (they need Glenn's login).

## 2026-09-16 Chart saving, part B, and the hero line

Deployed `ef6f6f5`. **Static only.** The `composite` and `davison` kinds shipped server-side with C5a.

**Release.**
- Released as `/opt/tarot-game/releases/20260916-chart-saving-b-ef6f6f5`, a `cp -al` hardlink copy of
  `20260916-chart-saving-a57e863`.
- Fourteen files were replaced (`chart-rooms.js`, `celestial-extras.js`, `jyotish.js`, `site-shell.js`,
  `site-shell.css`, `deck-archive.js` and all eight pages' HTML); nothing was added.
- The deploy was gated on `current`, on the sha256 of the fourteen replaced files (taken from `main`
  before the merge; all matched the live release), and on the backend's `kinds.py` containing `davison`.
  Two must-be-absent checks confirmed the served `site-shell.js` no longer contains "Visual research
  library" and `deck-archive.js` no longer references `archive-total`.
- The previous release is retained for rollback:
  `ln -sfn /opt/tarot-game/releases/20260916-chart-saving-a57e863 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Change (C5b).** Synastry, composite and Davison charts and a Four Pillars reading save from `/charts/`,
and a Jyotish chart from `/eastern/`, and reopen from the journal as the chart they were. The Two skies
save button follows the method in view; reopening a two-person chart fills the partner form with the saved
second person, and "Use my chart" keeps that partner. Every kind in `readings/kinds.py` now has a
registered room, which completes Part B (universal saving) of the site-expansion program. See
`docs/ACCOUNTS.md` "Saved charts".

**Also.** The "Visual research library · 32 decks" line is gone from the home page hero (Glenn's
request), with its CSS rule and the guarded count update in `deck-archive.js`.

**Final-review fixes worth noting.** The partner form's privacy line still said the second person's
details "are not saved"; it now reads "saved only if you save the chart", pinned by a test. A partner
swap on a reopened chart used to save the old partner; the submit handler now clears the saved partner
from the restored gate.

Suite 555 to 558.

**Cache keys.** `chart-rooms.js?v=2` on charts and eastern; `celestial-extras.js?v=6`; `jyotish.js?v=3`;
`site-shell.js?v=6` and `site-shell.css?v=4` on all eight pages; `deck-archive.js?v=4` on tarot.

**Validation after the switch.**
- All eight pages and the six changed assets return 200; every key and needle is confirmed on the
  served files (each needle checked with `git show ef6f6f5:<file> | grep -cF` first).
- In a browser at ishtarinsights.com: the hero renders without the eyebrow; `/charts/` registers nine
  rooms, the Four Pillars summary reads "Day pillar 辛巳 · Xin Si", the partner privacy line reads
  "saved only if you save the chart", and a reopened Davison chart shows both people in its banner;
  `/eastern/` registers `jyotish`, shows the save control on the rashi tab, and a reopened chart lands
  on its saved navamsa tab with its banner; the only console error is the signed-out session check.
- Signed-in saving and reopening through the journal were not exercised (they need Glenn's login).

## 2026-09-16 Chart saving, part A

Deployed `a57e863` in two stages, backend first. The frontend posts two new kinds, so the server
had to accept them before the pages could send them.

**Stage 1, backend.**
- The wrapper `/tmp/ishtar-backend-c5a.sh` (the C4b wrapper with the kind and migration names
  changed) checked health, backed up the live database through SQLite's backup API to
  `/var/backups/ishtar-app/db-predeploy-20260916-184903.sqlite3` and integrity-checked the copy,
  refused an archive whose `kinds.py` lacked `davison` or lacked migration 0006, ran
  `/tmp/deploy-app.sh`, then verified `readings.0006_reading_kind_c5` applied, the service
  restarted after the run began, and health returned `ok`.
- The archive is `git archive a57e863 server/ishtar`, re-packed on the server so `manage.py` is
  at its root, which the wrapper checks.
- New kinds: `composite` and `davison` (category `charts`). No rollback is needed for the
  backend: the old frontend never sends them.

**Stage 2, static.**
- Released as `/opt/tarot-game/releases/20260916-chart-saving-a57e863`, a `cp -al` hardlink copy
  of `20260916-iching-lines-616d428`.
- Fourteen files were replaced (`rooms.js`, `natal-engine.js`, `account.css`, `chart-in-time.js`,
  `horary.js`, `natal-room.js`, `charts/index.html` and the seven other pages' HTML) and one added
  (`chart-rooms.js`).
- The deploy was gated on `current`, on the sha256 of the fourteen replaced files (taken from
  `main` before the merge; all matched the live release), and on the deployed backend's
  `kinds.py` containing `davison`, so the frontend cannot precede the backend.
- The previous release is retained for rollback:
  `ln -sfn /opt/tarot-game/releases/20260916-iching-lines-616d428 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Change (C5a).** A signed-in reader can save a birth chart, a solar or lunar return, a
progressed chart or a horary chart (with its question) from `/charts/`, and reopen it from the
journal as the chart it was. Each saved chart embeds the inputs it was cast from; reopening shows
a "Saved chart, cast for …" banner with "Use my chart", and the live profile never overwrites a
reopened chart. `chart-rooms.js` is the shared contract; see `docs/ACCOUNTS.md` "Saved charts".

Suite 546 to 555; Django 18. C5b (two-person charts, BaZi, Jyotish) is static only.

**Cache keys.** `rooms.js?v=c5-kinds-1` and `account.css?v=c5-1` on all eight pages;
`natal-engine.js?v=c5-1` on five; `chart-rooms.js?v=1`, `chart-in-time.js?v=2`, `horary.js?v=2`
on `/charts/`; `natal-room.js?v=9` on charts, eastern and sky.

**Validation after the switch.**
- All eight pages and the seven changed assets return 200; every key and needle is confirmed on
  the served files (each needle was checked with `git show a57e863:<file> | grep -cF` first).
- In a browser at ishtarinsights.com: the five rooms register; `Rooms.pageFor('composite')` is
  `/charts/`; the save controls and note render on the birth chart and the solar return; a
  reopened solar return for another birth shows its banner and "Solar return 2025 · Ascendant
  Libra"; a reopened horary chart shows "Saved question · 16 September 2026 at 14:02, London,
  United Kingdom"; the only console error is the signed-out session check (401).
- Signed-in saving and reopening through the journal were not exercised (they need Glenn's login);
  the local stand-in-DOM tests cover the save and reopen round trips.

## 2026-09-16 I Ching line texts

Deployed `616d428`. **Static only.** No backend change and no migration.

**Release.**
- Released as `/opt/tarot-game/releases/20260916-iching-lines-616d428`, a `cp -al` hardlink copy of `20260916-playing-cards-654214a`.
- Three files were replaced (`divination/index.html`, `divination.js`, `divination.css`) and one added (`iching-lines.js`).
- The deploy was gated on `current` and on the sha256 of the three replaced files. The hashes were taken from `main` before the merge and matched the live files.
- The previous release is retained for rollback:
  `ln -sfn /opt/tarot-game/releases/20260916-playing-cards-654214a /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Change (C4d).** All 384 lines of the 64 hexagrams have an original reflection in `iching-lines.js`. A reading shows each changing line's text, and the library study card lists all six lines. The texts are not translations; see `docs/DIVINATION.md` "Line texts".

Suite 542 to 546.

**Cache keys.** `divination.js?v=c4d-2`, `divination.css?v=c4d-2` and `iching-lines.js?v=1`, all on `/divination/` only.

**Validation after the switch.**
- All eight pages and the four assets return 200.
- The keys are confirmed on `/divination/`, and the served files carry the module, the wiring and the new practice note. Every gate needle was checked against the merged files before the run.
- In a browser at ishtarinsights.com:
  - a coin cast gave hexagram 9 with lines 5 and 6 changing, and both line texts showed;
  - the study card for hexagram 1 listed six lines;
  - `IChingLines` held 64 hexagrams;
  - the only console error was the signed-out session check (401).

## 2026-09-16 Playing-card cartomancy

Deployed `654214a`. **Static only.** The `cartomancy` kind shipped server-side with C4b.

**Release.**
- Released as `/opt/tarot-game/releases/20260916-playing-cards-654214a`, a `cp -al` hardlink copy of `20260916-divination-layouts-a6d39bf`.
- Three files were replaced (`divination/index.html`, `divination.js`, `divination.css`) and one added (`playing-cards.js`).
- The deploy was gated on `current` and on the sha256 of the three replaced files.
- The previous release is retained for rollback:
  `ln -sfn /opt/tarot-game/releases/20260916-divination-layouts-a6d39bf /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**Change (C4c).** A sixth divination practice, tab 06, reads an ordinary 52-card deck.
- Draws: one card or three, all upright.
- Copy: original reflective copy for every card.
- Faces: original SVG faces, and no card image is ever requested.
- Saving: readings save as `cartomancy`.

**Shared fixes.**
- A saved reading must use a layout its practice offers. A two-card cartomancy reading used to break the tab.
- The status line now pluralises correctly, including for oracle and runes.

Suite 538 to 542. Conventions are in `docs/DIVINATION.md`.

**Cache keys.** `divination.js?v=c4c-1`, `divination.css?v=c4c-1` and `playing-cards.js?v=1`, all on `/divination/` only.

**Deploy gate correction.** Before the run, one gate needle was replaced because it would have rolled back a correct release: card names such as "Queen of Spades" are built from a template, so the literal never appears in the served script. The needle now checks a literal suit entry instead.

**Validation after the switch.**
- All eight pages and the three assets return 200.
- The keys are confirmed on `/divination/`.
- The served scripts carry the deck and the practice.
- In a browser at ishtarinsights.com:
  - the header reads "Six ways to listen closely";
  - a three-card deal shows three SVG faces and saves as `cartomancy`, with summary "Two of Clubs · Jack of Spades · Eight of Diamonds";
  - no card image was requested, and there were no console errors.

## 2026-09-16 Divination layouts: the Grand Tableau and the geomantic house chart

Deployed `a6d39bf` in two stages, backend first. The frontend posts the new kinds, so the server
had to know them before any page could send them.

**Backend.**
- `server/ishtar` went to `/tmp/ishtar-app-src.tar` by `git archive`. The fresh `deploy-app.sh`,
  service unit, nginx snippet and backup script were uploaded alongside it.
- The wrapper `/tmp/ishtar-backend-c4b.sh` first checked health. It then backed up the live
  WAL-mode database through SQLite's backup API to
  `/var/backups/ishtar-app/db-predeploy-20260916-140028.sqlite3` and ran `integrity_check` on the
  copy.
- It extracted and CR-stripped the archive, confirming the archive carried `grand-tableau` and
  migration `0005`, then ran `deploy-app.sh`.
- Migration `readings.0005_reading_kind_c4` applied. It changes `choices` only, so it is a no-op
  in SQL.
- The wrapper confirmed `0005` shows applied and that `ishtar-app` restarted after the deploy began
  (14:00:31 UTC). `/api/health/` returns `{"ok": true}`. The restart matters: workers read `KINDS`
  at import.
- `deploy-app.sh`'s own first health probe hit the port before gunicorn was listening, then
  succeeded on retry.

**Frontend.**
- Released as `/opt/tarot-game/releases/20260916-divination-layouts-a6d39bf`, a `cp -al` copy of
  `20260916-numerology-depth-fb1d616` with thirteen files replaced: the four divination files,
  `rooms.js`, and the eight pages that load `rooms.js`.
- The script refused to run unless the deployed backend's `kinds.py` contained `grand-tableau`. It
  was also gated on `current` and on the sha256 of all thirteen files.
- Previous release retained for rollback:
  `ln -sfn /opt/tarot-game/releases/20260916-numerology-depth-fb1d616 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.
  The backend change needs no rollback, because the old frontend never sends the new kinds.

**Change (C4b).**
- The Lenormand Grand Tableau, with 8×4+4 houses, an optional significator, one-ring nearness,
  knighting, the corners and the closing row.
- A geomantic house chart view, with quesited house, passage, perfection and aspects in the
  historical voice.
- New kinds: `grand-tableau`, `geomancy-houses`, and `cartomancy` (its room arrives with C4c).
- The save button now takes its kind from the current draw.
- Suites: node 529 to 538, Django readings 14 to 16. Conventions are in `docs/DIVINATION.md`.

**Cache keys.**
- `rooms.js?v=c4-kinds-1` on all eight pages.
- `divination.js`, `divination-engine.js`, `divination-data.js` and `divination.css` at `?v=c4b-1`
  on `/divination/`.

**Validation after the switch.**
- All eight pages and the five assets return 200.
- Every key is confirmed on its pages.
- The served scripts carry the new kinds, the tableau and house-chart code, and the copy tables.
- In a browser at ishtarinsights.com: the tableau lays 36 cells and its save button carries
  `grand-tableau`. The house view shows twelve houses, saves as `geomancy-houses` with summary
  "House chart · house 7, Partners and Agreements: Fortuna Minor", and a signed-out save opens
  sign-in. No console errors.

**Not yet exercised:** a signed-in save and reopen of either new kind through the live API. That
needs an account login. The server round-trip is covered by the Django test, and the client
save/load by the Node test.

## 2026-09-16 Numerology depth: karmic debt, lessons, passion and saving

Deployed `fb1d616`. **Static only** — no backend change; the server already accepts the
`numerology` kind.

Released as `/opt/tarot-game/releases/20260916-numerology-depth-fb1d616`, a `cp -al` hardlink copy
of `20260914-eastern-depth-3c225dd` with four files replaced: `numerology/index.html`,
`numerology-engine.js`, `numerology.js` and `numerology.css`. Gated on `current` and on the sha256
of all four. Previous release retained for rollback:
`ln -sfn /opt/tarot-game/releases/20260914-eastern-depth-3c225dd /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

Change (C4a):
- **Karmic debt:** 13, 14, 16 and 19 in a number's reduction chain, shown for Life Path and Birth
  Day and for the three Pythagorean name numbers.
- **Karmic lessons and hidden passion:** Pythagorean only, with Hans Decoz's World Numerology pages
  cited.
- **Saving:** numerology readings now save to the journal (`Rooms.register('numerology')`). The
  name is saved only when a valid name reading is open, and the other person's birth date only
  when compared. A note beside the save button says which is stored. The summary never contains
  the name.

Suite 518 to 529. Conventions: `docs/NUMEROLOGY.md`.

Cache keys: `numerology-engine.js?v=3`, `numerology.js?v=5` and `numerology.css?v=3`, on
`/numerology/` only. The engine key was missed by the plan and caught by the whole-branch review
before deploy.

Validation after the switch:
- All eight pages and the three assets return 200 over HTTPS.
- The keys are confirmed on `/numerology/`.
- The served engine carries the karmic functions, and the served studio registers the room and
  cites the karmic debt source.

In a browser at ishtarinsights.com, a guest profile born 9 October 1989 shows Life Path 19/1 karmic
debt. The numerology room is registered, the summary is "Life Path 1", the save button reads "Sign
in to save this reading", and there were no console errors. A signed-in save was not exercised,
since that needs an account login; the save and load paths were checked locally against the room
API.

## 2026-09-14 Eastern depth: the Chinese year, the annual pillar and Gochar

Deployed `3c225dd`. **Static only** — no backend change, no migration, no service restart.

Released as `/opt/tarot-game/releases/20260914-eastern-depth-3c225dd`, a `cp -al` hardlink copy of
`20260914-relationship-charts-43804ea` with twelve files replaced and one added (`chinese-year.js`).
Gated on `current` and on the sha256 of all twelve replaced files. Previous release retained for
rollback:
`ln -sfn /opt/tarot-game/releases/20260914-relationship-charts-43804ea /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

Change, the last of C3 astrology depth:
- the Chinese year under the Chinese zodiac portrait on `/eastern/` — how a chosen lunar year's
  animal relates to the birth animal, every traditional relation that applies;
- the BaZi annual pillar (流年) in the Four Pillars tab on `/charts/` — the sexagenary year from
  Li Chun, its Ten God and hidden stems (BaZi stays on `/charts/`, where `rooms.js` already routes it);
- Gochar, a fifth Jyotish tab on `/eastern/` — the day's sidereal grahas at 12:00 UTC counted
  whole-sign from the natal Moon, the classical supportive table, no Vedha, a Sade Sati note.

Fixes to live content: five Ten God descriptions stated polarity the wrong way round; Jyotish tables
on `/eastern/` ran off-screen on phones (the shared `.cx-table-wrap` overflow rule is not loaded
there, now re-declared in `jyotish.css`). Suite 500 to 518. Conventions: `docs/BIRTHDAY-INSIGHTS.md`,
`docs/EXTENDED-ATLAS.md`, `docs/JYOTISH.md`.

Cache keys: `celestial-room.css?v=chinese-year-1` (`/charts/`, `/eastern/`, `/numerology/`);
`celestial-extras-engine.js?v=3`, `celestial-extras.js?v=5`, `celestial-extras.css?v=4` (`/charts/`);
`jyotish-engine.js?v=2`, `jyotish-text.js?v=2`, `jyotish.js?v=2`, `jyotish.css?v=3`,
`chinese-room.js?v=3`, `chinese-year.js?v=1` (`/eastern/`).

The deploy gate first carried a check that would have rolled back a correct release: it looked for
the Gochar tab markup in `/eastern/`'s HTML, but `jyotish.js` renders it. Caught by checking every
needle against the commit before running; the needle moved to `/jyotish.js`.

Validation after the switch: all eight pages and the ten assets return 200 over HTTPS; every key
confirmed on its pages; the served scripts carry the relations, the annual pillar, the Gochar
engine and tab, the corrected polarity text and the table overflow rule. In a browser at
ishtarinsights.com with a guest profile born 21 July 1990 in London: the Chinese year for 2026
reads Horse against Horse (same animal and self-punishment); Gochar for 2026-09-14 counts from a
Mithuna Moon with Saturn in Meena in the 10th; the annual pillar for a Ding Day Master reads 丙午,
Rob Wealth, Li Chun 3 February 2026 20:01 UTC. No console errors.

## 2026-09-14 Composite and Davison relationship charts

Deployed `43804ea`. **Static only** — no backend change, no migration, no service restart.

Released as `/opt/tarot-game/releases/20260914-relationship-charts-43804ea`, a `cp -al` hardlink
copy of `20260914-chart-depth-8e09eac` with three files replaced (`charts/index.html`,
`celestial-extras.js`, `celestial-extras.css`) and two added (`relationship-charts-engine.js`,
`relationship-charts.js`). Gated on `current` and on the sha256 of the three replaced files.
Previous release retained for rollback:
`ln -sfn /opt/tarot-game/releases/20260914-chart-depth-8e09eac /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

Change: a Synastry / Composite / Davison switch in the Two skies tab, reusing the same partner.
The composite is a chart of midpoints; the Davison is the sky at the midpoint of the two UTC birth
instants, from the mean latitude and the near-midpoint longitude, in the house system the reader
chose. Conventions and tests: `docs/EXTENDED-ATLAS.md`. Suite 480 to 500.

Cache keys: `celestial-extras.js?v=4`, `celestial-extras.css?v=3`, both new files at `?v=1`; only
`/charts/` loads them.

Validation after the switch: all eight pages and the four assets return 200 over HTTPS; the four
keys confirmed on `/charts/`; the served scripts carry the switch, the engine and the sources. In a
browser at ishtarinsights.com with the sample pair, Composite and Davison each render a wheel and
twelve placement rows with no lunar nodes, the Davison names 1991-09-09 11:52 UTC at 46.11° N,
37.07° W, and switching back to Synastry restores the two-ring view; no console errors beyond the
guest account 401s.

## 2026-09-14 Chart depth: profections, the Lot, minor aspects and patterns

Deployed `8e09eac`. **Static only** — no backend change, no migration, no service restart.

Released as `/opt/tarot-game/releases/20260914-chart-depth-8e09eac`, a `cp -al` hardlink copy of
`20260914-tarot-draws-80328c0` with fifteen files replaced and two added (`chart-depth-engine.js`,
`chart-depth.js`). Gated on `current` pointing at the expected previous release and on the sha256
of all fifteen replaced files, which matched `main` before the merge with CRs stripped. Previous
release retained for rollback:
`ln -sfn /opt/tarot-game/releases/20260914-tarot-draws-80328c0 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

Change: a Traditional techniques section under the natal report on `/charts/` — the annual
profection for a chosen year with its time lord, the sect-sensitive Part of Fortune, and aspect
patterns read from majors and minors together. Minor aspects in a separate `chart.minorAspects`,
with toggles on the report's aspect list and on the explorer wheel. `ClassicalEngine.sect` now
tests the Sun above the horizon rather than houses 7–12, which was wrong on Whole Sign charts
near the angles. Suite 456 to 480. Methods: `docs/NATAL-CHART.md`.

Replaced: `index.html`, `charts/`, `eastern/`, `numerology/`, `sky/`, `account/`, `divination/`
and `tarot/index.html`, `natal-engine.js`, `natal-chart.js`, `natal-room.js`, `sky-chart.js`,
`classical-engine.js`, `mobile-sections.js`, `celestial-room.css`. Most pages changed only for
cache keys: `natal-engine.js?v=chart-depth-1` (five pages), `mobile-sections.js?v=data-fold-4`
(seven pages), `celestial-room.css?v=chart-depth-2` (three), `natal-room.js?v=8` (three),
`natal-chart.js` and `sky-chart.js` at `?v=chart-depth-2`, `classical-engine.js?v=2`,
`chart-depth-engine.js?v=1`, `chart-depth.js?v=2`.

Validation after the switch: all eight pages and the nine changed or new assets return 200 over
HTTPS; every bumped key confirmed on every page that loads the file; the served scripts carry the
minor aspects, the three techniques, the year selector, the Valens source line, the horizon sect
test and the phone fold. In a browser at ishtarinsights.com, a guest profile born 1 December 1990
14:30 London renders the section on 14 September 2026 as age 35 (the 2025 profection, since the
birthday is still to come), 12th house Aries with Mars, the day formula, and Sagittarius and
Capricorn stelliums plus a T-square; no console errors beyond the guest account 401s.

## 2026-09-14 Tarot draws and reading options

Deployed `80328c0`. **Static only** — no backend change, no migration, no service restart.

Released as `/opt/tarot-game/releases/20260914-tarot-draws-80328c0`, a `cp -al` hardlink copy of
`20260914-card-reference-1b778e8` with four files replaced: `tarot/index.html`, `tarot.js`,
`tarot-readings.js` and `tarot-readings.css`. Gated on `current` pointing at the expected previous
release and on the sha256 of all four. Previous release retained for rollback:
`ln -sfn /opt/tarot-game/releases/20260914-card-reference-1b778e8 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

Change: three new spreads and two reading options. A one-card draw with a clarifier, a seven-card
relationship layout, and a thirteen-card year wheel whose months begin with the month after the
reading. Toggles for reversals and Major Arcana only, page-only with no storage, applying to the
next deal and deliberately not to the date-seeded daily card. Suite 439 to 456.

Cache keys: `tarot.js?v=6`, `tarot-readings.js?v=accounts-5`, `tarot-readings.css?v=3`.
`tarot-reference.js` is unchanged at `?v=1`.

**No journal kind was added, and that is why this is a one-stage deploy.** The program spec
assigned the one-card draw a kind `tarot-yesno`, which would have needed a fifth migration and a
backend-first release. Building the draw as a two-position spread rather than a room removed the
need: it saves as an ordinary `tarot-spread` whose `layout` is `question`, and `layout` is an
unconstrained `CharField`, so the server needed no change at all. Nothing under `server/`, in
`readings/kinds.py`, in the migrations or in `rooms.js` was touched.

**The year spread stores the date it was dealt.** Its twelve month labels are computed from that
rather than from the clock, so a reading saved in March and reopened in September still shows the
months it was dealt for. `validDraw` requires the field on a year draw and rejects it on every
other spread, which is the half that mattered: every tarot reading already saved predates the
field, and a validator demanding it generally would have made all of them unreplayable. That was
proven by mutation before release — forcing the rule onto every spread fails four tests, two of
which predate this work.

Validation after the switch: all eight pages and the four tarot assets return 200 over HTTPS; the
three bumped cache keys confirmed on `/tarot/`; the served engine carries all three new spreads,
the options and the deal-date field; the served section script passes the options and labels the
wheel. In a browser at ishtarinsights.com the picker offers six spreads with the Celtic Cross
still default, the year wheel deals thirteen cards labelled October 2026 through September 2027,
and the month reaches the accessible label as well as the visible one. Only console error is the
signed-out 401 from `/api/account/`. Conventions: `docs/FULL-READINGS.md`.

## 2026-09-14 The tarot card reference

Deployed `1b778e8`. **Static only** — no backend change, no migration, no service restart.

Released as `/opt/tarot-game/releases/20260914-card-reference-1b778e8`, a `cp -al` hardlink copy
of `20260914-void-brief-69f02a5` with four files replaced and one added: `tarot/index.html`,
`tarot.js`, `tarot-readings.js`, `tarot-readings.css`, and the new `tarot-reference.js`. Gated on
`current` pointing at the expected previous release and on the sha256 of all four replaced files.
Previous release retained for rollback:
`ln -sfn /opt/tarot-game/releases/20260914-void-brief-69f02a5 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

Change: every one of the 78 cards now carries a standalone reference paragraph and its
traditional attribution, shown in the card detail dialog. The reading room's third tab is renamed
from "Explore deck" to "Card reference", an About disclosure names the Golden Dawn and cites
*Book T*, and every card has a URL at `/tarot/?card=<slug>`. Suite 420 to 439.

Cache keys: `tarot-reference.js?v=1`, `tarot.js?v=5`, `tarot-readings.js?v=accounts-4`,
`tarot-readings.css?v=2`.

**`tarot-reference.js` ships at `?v=1` deliberately.** It is a new path that production had never
served, so there is no cached response to bust and no earlier `?v=` value a client could hold. The
release script asserts the file is absent from the previous release before switching, so a
surprise existing copy would stop the deploy rather than ship a stale key.

**One failure, caught by the gate.** The first run aborted and rolled back with
`the served tarot-reference.js has 79 REFERENCE entries, expected 78`. The release was correct and
the assertion was wrong: `grep -c 'REFERENCE\['` counts every line mentioning the object, which
includes the `entry()` accessor that reads it, not only the 78 assignment lines. Narrowing the
pattern to `REFERENCE\[[0-9]*\] =` fixed it. The rollback worked exactly as intended — `current`
returned to the previous release and the site stayed up throughout — but the aborted release
directory survives a rollback and has to be removed by hand before re-running, because the script
refuses to overwrite an existing release. Worth recording twice over: a verification gate can fail
on the passing path, and a gate that is wrong costs a deploy cycle rather than a broken site.

Validation after the switch: all eight pages and the four tarot assets return 200 over HTTPS; the
four bumped cache keys are confirmed on `/tarot/`; the string "Explore deck" is absent from the
served page; the served `tarot-reference.js` carries exactly 78 assignments plus the decan
derivation and the slug lookup; the served `tarot.js` reads the reference and carries the
card-URL handling. In a browser at ishtarinsights.com the module resolves with all 78 entries
filled, `?card=the-star` opens The Star directly with its attribution and a 527-character entry,
the header reads card-centrically, the About cites *Book T*, and there is no horizontal overflow
at 390px with the dialog fitting the viewport. Only console errors are the signed-out 401s from
`/api/account/`. Conventions and sources: `docs/TAROT-REFERENCE.md`.

## 2026-09-14 A short void framing for the month tab

Deployed `69f02a5`. **Static only** — no backend change, no migration, no service restart.

Released as `/opt/tarot-game/releases/20260914-void-brief-69f02a5`, a `cp -al` hardlink copy of
`20260914-nav-scale-5384daf` with three files replaced: `sky-calendar-text.js`, `sky-calendar.js`
and `sky/index.html`. Gated on `current` pointing at the expected previous release and on the
sha256 of all three live files, not just one. Previous release retained for rollback:
`ln -sfn /opt/tarot-game/releases/20260914-nav-scale-5384daf /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

Change: the void strip on the month tab opened with the same 1078-character passage the Moon tab
carries, which is an essay in front of a table on a tab whose job is to list what happens this
month. It now opens with a 358-character `brief` that stands alone for a reader who never opens
the Moon tab: what void of course means, that two traditions count different planets, and which
way the containment runs. The Moon tab still renders the full passage and is named as the place
the reasoning lives.

Cache keys: `sky-calendar-text.js?v=2` and `sky-calendar.js?v=7` on `/sky/`.

Validation: all eight pages and the four sky assets return 200 over HTTPS; both bumped cache keys
confirmed on `/sky/`; the served text module contains the brief and the served section script
reads `T.voidFraming.brief`. In a browser at ishtarinsights.com the month tab's intro measures 358
characters above 14 void rows and does not contain the full passage, while the Moon tab does. Only
console error is the signed-out 401 from `/api/account/`.

## 2026-09-14 Void bar scaling and a centred nav

Deployed `5384daf`. **Static only** — no backend change, no migration, no service restart.

Released as `/opt/tarot-game/releases/20260914-nav-scale-5384daf`, a `cp -al` hardlink copy of
`20260914-void-bands-75a182d` with eleven files replaced: `site-shell.css`, all eight page
`index.html` files (for the shell cache key), `sky-calendar.js` and `sky-calendar.css`. Gated on
the live `site-shell.css` sha256 and on `current` pointing at the expected previous release.
Previous release retained for rollback:
`ln -sfn /opt/tarot-game/releases/20260914-void-bands-75a182d /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

Change: the month view's void bars are drawn to length against the displayed month's longest
period rather than all being full width, with the scale stated above the list and floors of 2%
and 12px keeping the briefest legible. The section nav is centred rather than flush left, which
is one property on the shared shell stylesheet and therefore lands on all eight pages.

Cache keys: `site-shell.css?v=3` on all eight pages, `sky-calendar.css?v=6` and
`sky-calendar.js?v=6` on `/sky/`.

**One failure, caught by the gate.** The first run aborted with
`LIVE_SKY_SHA: parameter not set` — the release script was adapted from the previous one and two
references to the old gate variable survived the edit. Nothing had been written: `set -eu` and
the explicit `fail` stopped it before `cp -al`, no release directory existed afterwards, and
`current` still pointed at the previous release. Worth noting only as evidence the gate earns its
place even when the thing that breaks is the deploy script rather than the site.

Validation: all eight pages and the three changed assets return 200 over HTTPS;
`site-shell.css?v=3` confirmed on every one of the eight pages, which is what stops a returning
reader keeping the old left-aligned nav from cache; the served stylesheet contains
`justify-content: center`. In a browser at ishtarinsights.com the nav on `/charts/` sits with 96px
of equal space each side and still marks the current page, and `/sky/` renders 14 void bands with
14 distinct widths, the widest 706px against a stated 25.0-hour scale and the narrowest 18px at
the floor. Only console error is the signed-out 401.

## 2026-09-14 Month void bands

Deployed `75a182d`. **Static only** — no backend change, no migration, no service restart.

Released as `/opt/tarot-game/releases/20260914-void-bands-75a182d`, a `cp -al` hardlink copy of
`20260914-sky-e8fe95c` with four files replaced: `sky/index.html`, `sky-calendar.js`,
`sky-calendar-engine.js` and `sky-calendar.css`. Script `/tmp/ishtar-voidbands.sh` gated on the
live `sky/index.html` sha256 and on `current` pointing at the expected previous release, switched
with `mv -Tf`, and rolled back on any failed check. Previous release retained for rollback:
`ln -sfn /opt/tarot-game/releases/20260914-sky-e8fe95c /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**This release used the corrected extraction form** recorded in the entry below: the regular
files are unlinked by hand and then extracted, rather than with `tar --unlink-first`, which fails
on the page directories now that they exist. It ran first time.

Change: the month view gains a void-of-course strip below the grid and the day detail — one row
per period with the sign the Moon is crossing, both traditions' starts, the shared closing
ingress, and a proportional bar with the modern stretch inside the classical one. `monthEvents`
returns a `voids` key beside `events`, as a lazy memoised getter so the month view is not charged
for bands it does not read. The four day-cell marks and their legend are unchanged. This closes
the deferral the sky branch's whole-branch review recorded.

Cache keys: `sky-calendar.css?v=5`, `sky-calendar-engine.js?v=3`, `sky-calendar.js?v=5`.
`sky-calendar-text.js` is unchanged and stays at `?v=1`.

Validation: all eight pages and all five sky assets return 200 over HTTPS; `/sky/` references the
three new cache keys; the served JavaScript and CSS contain the strip's own markup, `voidBands`
and the strip styles; `/api/health/` is unaffected. In a browser at ishtarinsights.com the month
tab opens in 907 ms, renders 14 bands with both ends carrying their date and the reader's offset,
the day detail sits 24 px below the grid with the strip after it, and the grid still shows its
original 24 cell marks and 4 legend items. Only console error is the signed-out 401.

## 2026-09-14 Sky calendar and the transit-calendar reading kind

Deployed `e8fe95c` (the squash of the sky branch) in two stages, backend first so the new
reading kind existed before any page could post it.

**Backend.** `server/ishtar` shipped with `git archive` to `/tmp/ishtar-app-src`, CRs stripped,
then `sudo sh /tmp/deploy-app.sh`. Migration `readings.0004_alter_reading_kind` applied; all four
readings migrations now show applied. The database was copied to
`/var/backups/ishtar-app/db-predeploy-20260914-010840.sqlite3` first. `ishtar-app` restarted at
01:08:59 UTC, confirmed by `ActiveEnterTimestamp` against the clock, and `/api/health/` returns
`{"ok": true}`. The restart is the part that matters: `KINDS` is read into module scope at
import, so an unrestarted worker answers `Unknown reading kind.` for every save. This exact
failure was reproduced in development before the deploy, which is why the check is explicit here.

**Frontend.** Released as `/opt/tarot-game/releases/20260914-sky-e8fe95c`, a `cp -al` hardlink
copy of `20260913-site-foundation-bf30483` with thirteen changed or added runtime files replaced.
Script `/tmp/ishtar-sky.sh` gated on the live `sky/index.html` sha256 and on `current` pointing at
the expected previous release, and additionally refused to run unless the deployed backend's
`kinds.py` already contained `transit-calendar`, so the frontend cannot precede the backend even
by mistake. It asserted a link count of 1 on every replaced file before editing it, re-checked
the previous release afterwards, switched `current` with `mv -Tf`, then curl-checked and rolled
back on any failure. Previous release retained for rollback:
`ln -sfn /opt/tarot-game/releases/20260913-site-foundation-bf30483 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

**One correction during the deploy.** The first run failed at extraction: `tar --unlink-first`,
which the two previous releases used safely, tries to unlink directory entries as well as files,
and the seven page directories now exist and are non-empty. The gate worked exactly as intended,
the run aborted before the symlink switch, the live site was untouched and the previous release
was verified byte-identical afterwards. The script now unlinks the regular files by hand, which
is what breaks the hardlink, and then extracts normally. **Any future delta release that touches
files inside an existing directory needs this form, not `--unlink-first`.**

Change: `/sky/` gains the `#sky-calendar` section below the daily horoscope, with four tabs —
Moon now, this month, retrogrades, and a personal transit calendar saveable to the journal.
New files `sky-calendar-engine.js`, `sky-calendar-text.js`, `sky-calendar.js`, `sky-calendar.css`.
Changed: `sky/index.html`, `account/index.html` (the Sky filter chip), `rooms.js`, and the
`rooms.js` cache key on all eight pages. No nginx, DNS or storage change; the `try_files` rule and
the `Cache-Control: no-cache` header from the site-foundation deploy already cover this release.

Validation: all eight pages plus the four new files and `rooms.js` return 200 over HTTPS;
`rooms.js?v=sky-1` confirmed present on every one of the eight pages, which is what keeps the
journal's Open working for a saved calendar; `/sky/` serves `id="sky-calendar"`,
`data-room="transit-calendar"` and the new scripts; `/account/` serves the Sky chip; `rooms.js`
maps `transit-calendar` to `/sky/` with its label. In a browser at ishtarinsights.com all four
tabs render, the Moon headline reads the current phase and sign with the instant in the reader's
own zone, and the only console error is the signed-out `/api/account/` 401.

**Deferred, recorded in the spec:** month void bands. `voidPeriods` is implemented and tested but
has no product caller; the Moon tab shows the current void state, the month grid does not.

## 2026-09-13 Site foundation: hub, seven topic pages, registry-driven journal

Deployed `bf30483` (the squash of the site-foundation branch) in two stages, backend first so
the schema was ready before any page could post to it.

**Backend.** `server/ishtar` shipped with `git archive` to `/tmp/ishtar-app-src`, CRs stripped,
then `sudo sh /tmp/deploy-app.sh`. Migration `readings.0003_reading_summary_category` applied
(widens `kind` to 32 characters, adds `summary` and `category`, backfills `category` for existing
rows); `showmigrations readings` now shows 0001-0003 all applied. `createcachetable` was already
present. The database was copied to `/var/backups/ishtar-app/db-predeploy-20260913-190818.sqlite3`
first. `ishtar-app` restarted and `/api/health/` returns `{"ok": true}`.

**Frontend.** Released as `/opt/tarot-game/releases/20260913-site-foundation-bf30483`, a `cp -al`
hardlink copy of `20260912-celestial-hero-b49d472` with only the 34 changed or added runtime files
replaced. Script `/tmp/ishtar-site-foundation.sh` gated on the live `index.html` sha256 and on
`current` pointing at the expected previous release, extracted the delta with `tar --unlink-first`,
asserted every replaced file had a link count of 1 before editing it (so the previous release was
never written through), deleted `app.js`, re-checked the previous release's `app.js` and
`index.html` afterwards, switched `current` with `mv -Tf`, then curl-checked and rolled back on any
failure. Previous release retained for rollback:
`ln -sfn /opt/tarot-game/releases/20260912-celestial-hero-b49d472 /opt/tarot-game/current.new && mv -Tf /opt/tarot-game/current.new /opt/tarot-game/current`.

Change: the single page becomes a hub plus `/tarot/`, `/sky/`, `/charts/`, `/eastern/`,
`/numerology/`, `/divination/` and `/account/`, each with its own title, description and Open
Graph tags; `site-shell.js` renders the shared masthead, nav, footer and storage notice;
`app.js` is deleted and replaced by `birth-lore.js`, `deck-archive.js`, `tarot.js`,
`natal-room.js`, `chinese-room.js` and `birth-form.js`; `birth-profile.js` owns the birth profile
for every page; the journal is registry-driven with category chips and a text filter. New root
files `robots.txt` and `sitemap.xml`.

**Nginx: no change was needed.** The site's `location /` already read `try_files $uri $uri/ =404;`
and already sent `Cache-Control "no-cache"`. The first meant the seven directory pages resolved
immediately; the second meant no browser could serve a stale `index.html` referencing the deleted
`app.js` without revalidating, which was the one new failure mode this release introduced.
`deploy-app.sh` ran `nginx -t` and reloaded as part of the backend stage.

Validation: all eight pages, `robots.txt`, `sitemap.xml` and `cookie-policy.html` return 200 over
HTTPS; every URL in `sitemap.xml` returns 200; `/tarot` and `/eastern` without a trailing slash
return 301 to the slashed form, confirming `try_files` rather than a per-path fluke; `/app.js`
returns 404; every script referenced by `/charts/` returns 200; `www.ishtarinsights.com` serves
the same release. In a browser, `/charts/` renders all five sections with `SiteShell`, `Rooms`,
`BirthProfile` and `BirthRoom` present and "Charts" marked `aria-current`, and the hub renders
seven category cards and a today strip reading the Moon phase in the browser. The only console
error is the signed-out `/api/account/` 401.

## 2026-09-12 Celestial hero layout

Deployed `b49d472` as `/opt/tarot-game/releases/20260912-celestial-hero-b49d472`, a hardlink
copy (`cp -al`) of `20260912-birth-saving-480e650` with index.html and styles.css unlinked and
replaced, plus three new files under assets: celestial-hero.webp (desktop background),
celestial-hero-900.webp (phone background) and ishtar-insights-logo-hero.webp (white-wordmark
lotus with the plum background keyed out). Script `/tmp/ishtar-hero-b49d472.sh` gated on the
live index.html and styles.css hashes, checked the copies were no longer hardlinked before
stripping CRs, switched `current` atomically and curl-checked the page plus the three assets,
rolling back on failure. Previous release retained for rollback:
`ln -sfn /opt/tarot-game/releases/20260912-birth-saving-480e650 /opt/tarot-game/current`.

Change: the paper masthead is replaced by the "02 / Celestial" hero (Codex's sky artwork as a
cover background, centered logo, new headline and calls to action, three-item strip). The
sticky section nav, account button and deck-count span are unchanged. Cache keys:
styles.css?v=celestial-hero-1, account.css?v=celestial-hero-1. No backend, nginx or storage change.

Validation: all five deployed files hash-match the commit over HTTPS (CRs stripped); both
hostnames return 200; browser at 1440px shows the hero with the moon phases between the calls
to action and the strip; the only console error is the signed-out `/api/account/` 401.

## 2026-09-12 Birth-detail saving fix and account preference

Deployed `480e650` as `/opt/tarot-game/releases/20260912-birth-saving-480e650`, retaining
`20260912-newsletter-6dfc54a` for frontend rollback. Updated accounts/models.py, views.py,
urls.py and migration `0004_user_save_birth_details` in `/opt/ishtar-app/app` and restarted
the account service. Migration applied successfully. Verified database backup and previous
backend modules are in `/opt/ishtar-app/rollback/20260912-birth-saving-480e650` (private).
Backend rollback can restore the three old modules and restart; the additive column may remain.
Do not restore the database snapshot over subsequent user activity for a code-only rollback.

Fixes: `returnLocation` from the current birth form was rejected by the account profile API;
guest details held only in memory were skipped when reconciling after sign-in. Both now save.
Added a persistent account-saving switch, immediate-save button, edit link, and account-area
browser-preference control. Turning account saving off deletes the cloud profile and blocks
new saves server-side; it does not turn off account sessions or subscribe/unsubscribe emails.
Saving defaults to on to retain existing account behavior. Details rejected before this fix
must be entered again if they are no longer on the reader's open page.

Validation: 317 JS tests and 60 Django tests pass; migrations check clean. Browser with an
isolated local Django database exercised decline browser saving → guest birth date/time and
confirmed Portland birthplace → account creation → reload with all fields restored, saving
off → reload empty with toggle off, then saving on → newly entered details restored. Mobile
390px had no overflow; the browser-saving prompt can be reopened from the account area.
Both HTTPS hostnames match all seven committed frontend files; all four backend files match;
live health returns 200 and the page loads without console errors. No real account details or
subscription preferences were changed by testing.

## 2026-09-12 Newsletter signup visibility

Deployed `6dfc54a` to `/opt/tarot-game/releases/20260912-newsletter-6dfc54a`; previous
`20260912-daily-horoscope-fc1a2bd` retained for rollback. Seven runtime files updated.
The signup fieldset hides and disables for subscribed accounts or after a successful signup.
Account preference changes restore it when unsubscribed. Guest signup success stores only
`arcana-newsletter-subscribed-v1` through the consent-aware IshtarStorage wrapper. Turning off
optional saving removes the persisted flag; the unsubscribe page clears it after success.
Existing anonymous subscribers from before this change need to sign in or complete the
idempotent signup again for the browser to recognize them. Account preferences remain authoritative.

Validation: 315 JS tests pass; local browser with mock account API verified already subscribed,
unsubscribe, and resubscribe flows, with the confirmation outside the hidden form. Both live
hostnames serve all seven files matching the commit; API health 200 and no live console errors.
No actual subscriptions were created or removed during testing. No backend changes.

## 2026-09-12 Daily horoscope deployment

Deployed frontend commit `fc1a2bd` as `/opt/tarot-game/releases/20260912-daily-horoscope-fc1a2bd`.
Previous release `/opt/tarot-game/releases/20260912-chart-colours` is retained for rollback.
The six changed runtime files were archived from the commit and overlaid on a hardlink copy
using `tar --unlink-first`, preserving the old release's files. Baseline hashes were checked
before deployment, and `current` was replaced atomically. No backend or nginx changes.

New section `#daily-horoscope` offers all twelve signs, a dated daily reading, lunar theme,
relationships/work/growth prompts, and a reflection question. It follows the birth-profile
sign unless manually overridden, refreshes at local midnight, and works in mobile disclosures.
See `docs/DAILY-HOROSCOPE.md` for calculation and repeat-theme conventions.

Validation: 310 JavaScript tests pass. Browser checks covered automatic sign selection,
manual override across profile changes, restoring the birth sign, and no horizontal overflow
at 390px. All six runtime files match the committed bytes on both HTTPS hostnames; account
health returns 200 with `{"ok":true}`. Live horoscope rendered without browser console errors.

Rollback: create a temporary symlink to `/opt/tarot-game/releases/20260912-chart-colours`,
then use `mv -Tf` to atomically replace `/opt/tarot-game/current`.

Live URLs: https://ishtarinsights.com/ and https://www.ishtarinsights.com/

Deployed 2026-09-09 from clean commit e11196f. SSH alias: `vps` (129.121.126.72).
Hover is the registrar; authoritative DNS is ns1.bluehost.com / ns2.bluehost.com.
Both hostnames have A records pointing to the VPS.

Nginx site: `/etc/nginx/sites-available/ishtarinsights.com`.
Web root: `/opt/tarot-game/current`, symlink to `/opt/tarot-game/releases/20260909-e11196f`.
The release contains index.html, root JavaScript/CSS, assets, tarot-decks, and vendor from Git.
No build step or application service is needed.

TLS is managed by Certbot for both names, with HTTP redirected to HTTPS.
Initial certificate expires 2026-12-08; certbot.timer is active for renewal.

For updates, archive the runtime paths from the desired clean Git commit, upload and extract
into a new release directory, then atomically replace the current symlink. Retain the previous
release for rollback. Never deploy the repository metadata, secrets, or source art directory.
Nginx configuration changes require `nginx -t` before reload.

Validation: both HTTPS hostnames return 200; all local assets referenced by the homepage,
the city index, and sample deck front/back images return 200. HTTP redirects to HTTPS.

## 2026-09-09 divination release

Current web root now points to `/opt/tarot-game/releases/20260909-divination`.
This release copies the prior live runtime (including consent and newsletter UI) and adds
Lenormand/oracle/runes/geomancy. Previous runtime is retained at
`/opt/tarot-game/releases/20260909-e11196f` for rollback. The Python newsletter service and
private subscriber database are outside both releases and were not changed by this update.

## 2026-09-09 GPT Image 2 artwork release

Current web root: /opt/tarot-game/releases/20260909-divination-art-v2.
Previous release /opt/tarot-game/releases/20260909-divination is retained for rollback.
Overlaid index.html, styles.css, divination.js/css, divination-art.js and
assets/divination-v2 (206 WebP files: 103 thumbnails and 103 detail images).
Generated masters and prompt files remain local. No newsletter service/database changes.
Validation: all 210 checked live page/script/art URLs returned successful responses;
all 206 WebP files decoded at expected dimensions. 72 existing tests pass.
Browser QA: reveals, artwork Face/Back dialog, rune symbols, geomancy shield,
and 320/390px responsive layouts. Removed the root 320px minimum width to avoid
scrollbar-induced overflow at a 320px viewport. Changes deployed from the working tree;
not committed or pushed by this release operation.

## 2026-09-09 Resend transactional email

Login codes for the accounts service (docs/superpowers/plans/2026-09-09-accounts.md) are sent
through Resend. Account team `castshadow`, owner glenn@castshadow.com, signed up via GitHub.
Free tier: 3,000 emails/month, 100/day, 3 domains. The 100/day cap is the limit that would
force a Pro upgrade; nothing else about the tier constrains this project.

Sending domain is the apex `ishtarinsights.com` (Resend domain id
b754ed9e-a723-41a0-9a68-2f16530a6bd5, region us-east-1 to match the Ashburn VPS). The apex was
chosen over a `send.` subdomain because the domain carried no existing mail at all, so there was
no sending reputation or SPF conflict to isolate, and `hello@ishtarinsights.com` is a better
sender for a login code. Verified 2026-09-09 16:19.

DNS is edited only through the Bluehost account panel: My Account > Domains > ishtarinsights.com
> Manage Advanced DNS Records. Neither shared cPanel account can reach this zone -- `cpapi2
ZoneEdit fetchzone` from both box2042 (vegbycmy) and box5508 (gkdesig2) returns "You do not
possess permission to read the zone". The zone lives at Bluehost account level. Records added:

    TXT    resend._domainkey   p=MIGfMA0G...lPiQIDAQAB   (DKIM)
    CNAME  rsend               rsend.forge.rmta.net      (sending)
    CNAME  send                send.forge.rmta.net       (sending)
    TXT    _dmarc              v=DMARC1; p=none;         (monitoring only)

Both A records for @ and www were left untouched. There is no classic `v=spf1` TXT record --
Resend delegates sending through the two CNAMEs, so adding a mail provider later will not
collide. Resend's "Enable Receiving" MX record (inbound-smtp.us-east-1.amazonaws.com) was
deliberately NOT added: it would route all inbound mail for the domain into Resend and block
real mailboxes on the domain. Add it only if inbound mail is ever wanted.

Credentials live in `/etc/ishtar-app.env`, mode 600, owned by root, holding `RESEND_API_KEY` and
`DJANGO_FROM_EMAIL`. The remaining variables from the accounts plan (DJANGO_SECRET_KEY,
DJANGO_ALLOWED_HOSTS, DJANGO_CSRF_TRUSTED_ORIGINS, NEWSLETTER_ORIGINS) are added when the
Django service is deployed. Values containing spaces must stay quoted so the file can be sourced
by a shell as well as read by systemd `EnvironmentFile`. The key is a sending-only key scoped to
ishtarinsights.com named `ishtar-app-vps`; it cannot create domains or read account data.

Validation: a live message was sent from the VPS with
`set -a; . /etc/ishtar-app.env; set +a` and a curl POST to https://api.resend.com/emails,
returning HTTP 200 and id 7cb8ee77-8c69-48c8-97d1-d2cf7a14e226, which Resend recorded as Sent
and then Delivered at 16:22.

## 2026-09-10 Accounts service

Django account service at /opt/ishtar-app (unit `ishtar-app`, gunicorn on 127.0.0.1:8138, SQLite at
/var/lib/ishtar-app/db.sqlite3, env /etc/ishtar-app.env with all six variables). Nginx proxies
/api/account/, /api/readings/, /api/health/, /_allauth/, /admin/ and /static/ to it; the pre-change
site file is kept at /etc/nginx/sites-available/ishtarinsights.com.before-accounts. Nightly backups
run from /etc/cron.d/ishtar-app-backup at 03:17 into /var/backups/ishtar-app (first backup taken
by hand on deploy day: 18 tables, integrity ok). Superuser glenn@castshadow.com was created with a
one-time password handed over in chat; change it in /admin/.

Deploy path from Windows (no local rsync): ship the committed tree with `git archive`, then strip
CRLF on the VPS because this repo stores CRLF blobs and `sh` rejects them:

```bash
ssh vps 'rm -rf /tmp/ishtar-app-src && mkdir -p /tmp/ishtar-app-src'
git archive --format=tar HEAD server/ishtar | ssh vps 'tar -xf - -C /tmp/ishtar-app-src --strip-components=2'
git archive --format=tar HEAD server/ishtar-app.service server/deploy-app.sh server/nginx-ishtar-app.conf server/backup-ishtar-app.sh | ssh vps 'tar -xf - -C /tmp --strip-components=1'
ssh vps 'sed -i "s/
$//" /tmp/deploy-app.sh /tmp/backup-ishtar-app.sh /tmp/ishtar-app.service /tmp/nginx-ishtar-app.conf && find /tmp/ishtar-app-src -type f -exec sed -i "s/
$//" {} +'
ssh vps 'sh /tmp/deploy-app.sh'
```

The deploy's final health check must send the real Host header (fixed in deploy-app.sh); Django
answers 400 DisallowedHost to a bare `127.0.0.1:8138` request, which is not a service failure.

Newsletter cutover: the existing subscriber row was imported with `manage.py import_subscribers`
(idempotent; re-run it after the nginx switch to catch signups that landed in the old database in
between). The nginx `/api/newsletter/` block is switched to `location ^~ /api/newsletter/` proxying
8138 (see docs/ACCOUNTS.md, "Newsletter cutover"); the pre-cutover site file is saved as
ishtarinsights.com.before-cutover. After a live 200/403/200 contract check the old unit is stopped
with `systemctl disable --now ishtar-newsletter`; its database stays at
/var/lib/ishtar-newsletter/subscribers.sqlite3 for rollback.

Frontend release for this change: /opt/tarot-game/releases/20260910-accounts, created as a
hardlink copy (`cp -al`) of 20260909-divination-art-v2 with the committed runtime files extracted
over it from `git archive HEAD` (index.html, the four root html pages, root js/css, vendor, assets,
tarot-decks). Cache keys: styles.css?v=accounts-2, account.js/app.js/tarot-readings.js/
divination-engine.js/divination.js ?v=accounts-3, storage-preferences.js ?v=accounts-1.

Rollback: `systemctl stop ishtar-app`, restore the nginx site from
ishtarinsights.com.before-accounts (or .before-cutover to undo only the newsletter switch),
`nginx -t && systemctl reload nginx`, `systemctl start ishtar-newsletter`, and point
/opt/tarot-game/current at /opt/tarot-game/releases/20260909-divination-art-v2.

## 2026-09-11 Chart in time release

Current web root: /opt/tarot-game/releases/20260911-chart-in-time, a hardlink copy (`cp -al`) of
20260910-accounts with the committed runtime files from main 6701c14 extracted over it
(`git archive` of index.html, the root html pages, root js/css, vendor, assets, tarot-decks).
Previous release 20260910-accounts is retained for rollback (point the `current` symlink back at it).
New files: bi-wheel.js, chart-in-time-engine.js, chart-in-time-text.js, chart-in-time.js,
chart-in-time.css. Rekeyed: natal-engine.js?v=chart-in-time-1, app.js?v=chart-in-time-1,
celestial-extras.js?v=2, mobile-sections.js?v=divination-2. No server-side or account-service
change; the Django service and nginx are untouched. Validation: every new asset and the rekeyed
scripts return 200 over HTTPS, /api/health/ still answers, the section renders with the sample
chart, and the node suite is 134 passing. Conventions and independent validation are in
docs/CHART-IN-TIME.md.

## 2026-09-11 Chinese traditions release

Deployed 2026-09-11 from main f3461d7 as /opt/tarot-game/releases/20260911-chinese-traditions
(hardlink copy of 20260911-chart-in-time with the committed runtime files extracted over it);
previous release retained for rollback. Glenn ran `sh /tmp/deploy-app.sh` for the service step
(migration readings.0002_reading_kind_iching applied, ishtar-app restarted, /api/health/ ok), then
the frontend symlink was swapped. Live checks: all ten rekeyed files return 200 over HTTPS, the
divination room lists I Ching as the fifth practice, node suite 197 passing, Django 56 passing.
Originally planned on branch `chinese-traditions`, merged to main before deploy. Deepens the Four Pillars tab
(hidden stems, Ten Gods, luck pillars) and adds I Ching as a fifth divination practice.
Conventions and validation are in docs/EXTENDED-ATLAS.md ("BaZi conventions") and
docs/DIVINATION.md ("I Ching").

Ten rekeyed frontend files, cache-bust `?v=` bumped on each: `celestial-extras.css?v=2`,
`divination.css?v=iching-1`, `account.js?v=iching-1`, `celestial-extras-engine.js?v=2`,
`celestial-extras.js?v=3`, `divination-data.js?v=2`, `divination-engine.js?v=iching-1`,
`divination-art.js?v=iching-1`, `divination.js?v=iching-1`, `mobile-sections.js?v=iching-1`.
No other root JS/CSS files changed. New development-only files that do not ship:
`tools/build_bazi_fixtures.py`, `tests/fixtures/bazi-reference.json`, `tests/bazi.test.cjs`,
and the new cases in `tests/divination.test.cjs`.

Django change: `readings` app migration `0002_reading_kind_iching` adds `('iching', 'I Ching')`
to `Reading.KINDS`, which the view derives its allowed kinds from. Deploying this release
therefore needs, in addition to the usual frontend release copy, a `manage.py migrate` on the
VPS and a restart of the `ishtar-app` service to run the updated code (the existing
`server/deploy-app.sh` flow used for the accounts service handles both). Until that redeploy
happens, the live server is still running the old code and does not recognize `iching` as a
kind, so a signed-in reader who saves an I Ching reading gets the existing "Unknown reading
kind." error; this is expected and acceptable for the interval between merge and deploy, and
resolves itself once the service is redeployed. No other server-side or nginx change is needed.

## 2026-09-12 Jyotish (sidereal chart) release

Merged to main at f2b9c38 and deployed 2026-09-12 in the combined release described under
"2026-09-12 Jyotish + Horary deployment" below. Adds a fourth astrology section to the celestial atlas: a
sidereal (Lahiri) reading of the same calculated birth chart, with rashi/bhava placements,
nakshatras, Vimshottari dashas and a navamsa (D9) chart in South and North Indian formats.
Conventions and independent validation are in docs/JYOTISH.md, cross-linked from
docs/NATAL-CHART.md and docs/CHART-IN-TIME.md.

Five new frontend files, each starting at cache-bust `?v=1` per convention: `jyotish-engine.js`,
`jyotish-chart.js`, `jyotish-text.js`, `jyotish.js` and `jyotish.css`. Two rekeyed files:
`app.js?v=jyotish-1` (attaches the new section) and `mobile-sections.js?v=jyotish-1` (adds it to
the mobile fold). `index.html` gains the new nav link, section markup and script/style tags for
the five new files. No Django or nginx change; the section reads the existing saved birth
profile through `setBirthChart` and adds no storage keys.

Development-only files that do not ship: `tools/build_jyotish_fixtures.py`,
`tests/fixtures/jyotish-reference.json`, `tests/jyotish.test.cjs`, `tests/jyotish-text.test.cjs`
and `tests/jyotish-chart.test.cjs`.

Validation: `node --test tests/*.test.cjs` is 247 passing (43 + 2 + 5 = 50 of them Jyotish-
specific). Browser QA (DOM-verified): all four tabs render with the sample chart, both chart
formats produce all twelve `[data-sign]` house groups in both the rashi and navamsa charts,
dasha mahadasha selection updates the antardasha table, no console errors originate from the
section, no horizontal overflow at 390px, and neighbouring sections are unaffected. Signed-in
state was not exercised, since this section is read-only against the saved profile.

## 2026-09-12 Horary release

Merged to main at 1664713 and deployed 2026-09-12 in the combined release described below. Adds a fifth astrology section to the celestial atlas: a
chart cast for the moment a question is asked, judged by William Lilly's seventeenth-century
method (*Christian Astrology*, 1647) -- considerations before judgment, significators and their
dignities, perfection by aspect/reception/translation/collection, a planetary-hours table, and
a lightweight "Elect a moment" view. Presented throughout as historical practice, never as a
reading of the visitor's actual question. Conventions and independent validation are in
docs/HORARY.md, cross-linked from docs/NATAL-CHART.md (the new Regiomontanus house system,
which the natal chart itself does not default to).

Six new frontend files, each starting at cache-bust `?v=1`: `classical-engine.js`,
`horary-engine.js`, `horary-text.js`, `horary-chart.js`, `horary.js` and `horary.css`. Three
rekeyed files: `natal-engine.js?v=horary-1` (gains the Regiomontanus house system),
`app.js?v=horary-1` (attaches the new section) and `mobile-sections.js?v=horary-1` (adds it to
the mobile fold). `index.html` gains the new nav link, section markup and script/style tags for
the six new files. No Django or nginx change; the section reads the existing saved birth
profile only for its default place and writes nothing back -- the question text stays in page
memory and is never stored or sent.

Development-only files that do not ship: `tools/build_horary_fixtures.py`,
`tests/fixtures/horary-reference.json`, `tests/horary.test.cjs`, `tests/horary-text.test.cjs`
and `tests/horary-chart.test.cjs`.

Validation: `node --test tests/*.test.cjs` is 301 passing (26 classical + 3 horary + 2
horary-text + 8 horary-chart + 12 of `tests/natal-engine.test.cjs`'s 31 are Horary/Regiomontanus-
specific). Browser QA (DOM-verified): casting the default chart renders the wheel (12 cusp
groups, 9 planet groups), the considerations list and the hour line; all four tabs
(question/significators/hours/elect) switch correctly; the significators tab shows exactly 3
cards; the planetary-hours tab shows a 24-row table with exactly one current-hour row; the
elect tab shows a 7-row dignity table; no console errors originate from any horary asset (only
the expected `/api/account/` 404s, absent a running accounts backend); no horizontal overflow
at 390px; and neighbouring sections are unaffected. Signed-in state was not exercised, since
this section only reads the saved birth profile for its default place.

## 2026-09-12 Jyotish + Horary deployment

Deployed 2026-09-12 from main 1664713 as /opt/tarot-game/releases/20260912-jyotish-horary, a
hardlink copy (`cp -al`) of 20260911-chinese-traditions with the committed root html/js/css
extracted over it from `git archive HEAD` (53 files; assets, vendor and tarot-decks unchanged and
shared). Glenn ran `sh /tmp/deploy-20260912b.sh`, which created the release, stripped CRs from
the extracted text files, switched the `current` symlink and curl-checked the new URLs. Previous
release 20260911-chinese-traditions is retained for rollback
(`ln -sfn /opt/tarot-game/releases/20260911-chinese-traditions /opt/tarot-game/current`).

New files, all at `?v=1`: jyotish-engine.js, jyotish-text.js, jyotish-chart.js, jyotish.js,
jyotish.css, classical-engine.js, horary-engine.js, horary-text.js, horary-chart.js, horary.js,
horary.css. Rekeyed: natal-engine.js?v=horary-1 (Regiomontanus houses), app.js?v=horary-1,
mobile-sections.js?v=horary-1. No Django, nginx or storage change; /api/health/ unaffected.
Validation after the switch: every new and rekeyed URL above returned 200 over HTTPS, the current
symlink resolves to 20260912-jyotish-horary, and the node suite on the deployed commit is 302
passing. Conventions and independent validation: docs/JYOTISH.md and docs/HORARY.md.
