# MailPoet Newsletter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every Sunday leaves one finished MailPoet draft that shows each reader only their own sign, with signups still on ishtarinsights.com.

**Architecture:** The builder writes the issue as pieces in one JSON file. A must-use WordPress plugin on `news.ishtarinsights.com` turns that file into one MailPoet draft and fills in the reader's sign as MailPoet sends. Django keeps the subscriber list and mirrors it to the plugin over a small private interface.

**Tech Stack:** Node (`node:test`), PHP 8.3 on the VPS and 8.4 locally, WordPress 7.1+, MailPoet 5.48.0, WP-CLI, Django, nginx, MariaDB.

**Spec:** `docs/superpowers/specs/2026-12-21-newsletter-mailpoet-design.md`. Read both.

## Global Constraints

- Work in a git worktree beside the repo (`V:/tarot_game-mailpoet`, branch `mailpoet`), never by switching branches in `V:/tarot_game`: scheduled jobs run from that checkout.
- Local commits are fine. **Ask Glenn before each: merge to main, push, publish, VPS deploy, real send, DNS or account step.** Tasks 6 and 8 to 11 name their gate.
- Open source dependencies only. No new Node or Python dependency.
- Output, logs and commits show counts, never addresses. Secrets stay on the VPS; Glenn types his own passwords and keys.
- Nothing sends to a list except Glenn pressing Send in MailPoet.
- Everything model-written is HTML-escaped and has `[` and `]` removed.
- MailPoet is pinned to `5.48.0` and never updates itself. `mss_super_sending` stays off. Tracking level is `basic`.
- Sender and reply-to: `Ishtar Insights <newsletter@ishtarinsights.com>`. List name: `Ishtar Insights`. Custom field: `sign`.
- Every request from Django to WordPress times out after 5 seconds and can never fail a signup.
- Keep each file's existing line endings (`core.autocrlf=true`). The repo is on a slow network share: use `git grep` on named folders.

## Review Focus

1. A reading containing `$1`, `\0` or an emoji arrives letter for letter (Task 2).
2. The Sunday job runs again after Glenn has already sent that week: non-zero result, sent issue untouched (Task 3).
3. WordPress answers the sync with an error page or half a reply: the sync stops and deletes nobody (Task 4).
4. Someone opens "Your newsletter" with an old or cut-off link: a clear message, never a silent success (Task 5).
5. The add-on is missing or failed to load when MailPoet's scheduled job runs: nothing is sent with raw codes (Task 6).

## Shared contract: the issue file

`output/newsletter/<monday>/issue.json`, plus `issue.json.sha256` holding the lowercase hex digest of its bytes.

```json
{"week": "2026-12-28", "subject": "…", "preview": "…",
 "frame": "<table …>masthead, week's sky, Moon strip, <tr><td>[ishtar:sign_2026_12_28]</td></tr></table>",
 "signs": {"aries": {"html": "<table …>", "text": "…"}, "…all twelve…": {}},
 "none": {"html": "… href=\"[ishtar:settings]\" …", "text": "…"}}
```

Codes, all in category `ishtar`: `issue_<Y_m_d>` (the marker in the draft), `sign_<Y_m_d>` (HTML half), `signtext_<Y_m_d>` (plain half), `settings` (the reader's private link).

## Files

| File | Responsibility |
|---|---|
| `tools/build_newsletter.cjs` | Build the pieces and the local preview; push them |
| `server/mailpoet/ishtar-newsletter.php` | The add-on: fill in, draft, check, setup, private interface |
| `server/mailpoet/home.html` | The news site's home page |
| `server/mailpoet/install.sh`, `update-mailpoet.sh` | Build the WordPress site; tested MailPoet updates |
| `tests/mailpoet-addon.php`, `tests/mailpoet-addon.test.cjs` | Add-on tests with stand-in WordPress functions, run by the normal suite |
| `server/ishtar/newsletter/mailpoet.py`, `sync_mailpoet.py` | Replace `mailchimp.py`, `sync_mailchimp.py`; `draft_campaign.py` is deleted |
| `unsubscribe.html`, `unsubscribe.js` | "Your newsletter": change sign or leave |

---

### Task 1: The builder writes pieces

**Files:** Modify `tools/build_newsletter.cjs`; Test `tests/newsletter-build.test.cjs`

**Interfaces:**
- Produces: `buildIssue(fit, {subject, preview}) -> object` in the contract's shape; `signText(sign, text) -> string`; `strip(text) -> string` removing `[` and `]`; `previewPage` unchanged in signature. `renderEmail(fit, {subject, only, fonts})` stays for the preview only, with `only` required.
- `push(week, dir)` writes to `/var/lib/ishtar-news/issues/<week>/`, `issue.json` first and `issue.json.sha256` last.

- [ ] **Step 1: Write failing tests.** Replace the Mailchimp chain, merge-tag, footer and manifest tests with:

```js
const issue = week => { const fit = B.fitBlocks(week); return B.buildIssue(fit, B.headline(fit)); };

test('the issue holds the shared frame, twelve signs and the no-sign panel, each apart', () => {
  const i = issue(makeWeek());
  assert.deepEqual(Object.keys(i.signs), KEYS);
  assert.equal(i.frame.split('[ishtar:sign_2026_09_21]').length, 2, 'one place for the sign');
  for (const key of KEYS) {
    assert.ok(i.signs[key].html.includes(`the ${key} week, plainly said`) && i.signs[key].text.includes(`the ${key} week, plainly said`));
    assert.equal(/<[a-z]/i.test(i.signs[key].text), false, 'the plain half is plain');
    for (const other of KEYS) if (other !== key) assert.equal(i.signs[key].html.includes(`the ${other} week`), false);
    assert.equal(i.frame.includes(`the ${key} week`), false);
  }
  assert.match(i.none.html, /Tell us your sign/);
  assert.ok(i.none.html.includes('href="[ishtar:settings]"') && i.none.text.includes('[ishtar:settings]'));
});

test('model text cannot speak MailPoet\'s code language', () => {
  const i = issue(makeWeek(w => { w.signs.aries = 'Calm [link:subscription_unsubscribe_url] week, plainly said <script>x</script>.\n\nNext.';
    w.overview = 'It builds [ishtar:sign_2026_09_21] slowly. The Sun is in Virgo.'; w.subjects[0] = 'A [subscriber:email] week'; w.preview = 'A [x:y] Moon.'; }));
  const all = JSON.stringify(i).replaceAll('[ishtar:sign_2026_09_21]', '').replaceAll('[ishtar:settings]', '');
  assert.equal(/\[\w+:/.test(all), false);
  assert.equal(i.frame.split('[ishtar:sign_2026_09_21]').length, 2);
  assert.equal(/<script/i.test(i.signs.aries.html), false);
  assert.deepEqual([i.subject, i.preview], ['A subscriber:email week', 'A x:y Moon.']);
});

test('no Mailchimp code survives', () => assert.equal(/\*\||\|\*|mailchimp/i.test(JSON.stringify(issue(makeWeek()))), false));
```
In the `main` test assert `issue.json.sha256` equals `B.sha(<issue.json text>)`, `issue.html` is not written, and `preview.html` holds no `[ishtar:`. Point the escaping, mail-client, colour-lock, missing-sign and size tests at `i.frame` and `i.signs[key].html`; the size test asserts `frame + longest section < 30 * 1024`.

- [ ] **Step 2:** `node --test tests/newsletter-build.test.cjs`. Expected: FAIL, `B.buildIssue is not a function`.
- [ ] **Step 3: Implement.** Each section's rows go inside their own 600px `<table>`, since the frame gives them one cell. Apply `lockColours` to every piece. `signText` is the sign's name, a blank line, the reading, a blank line, `Read today's sky: https://ishtarinsights.com/sky/`. The footer leaves the pieces (MailPoet's block carries it, Task 3), but the preview shows the same wording. `--allow-missing` is removed: twelve signs or exit 5. `missingSignSection` goes.
- [ ] **Step 4:** Same command. Expected: all pass. Then `node tools/build_newsletter.cjs --week 2026-12-28` against a copy of the real week file; open `preview.html` and compare with `output/newsletter/2026-12-28/preview.html`: same design apart from the footer.
- [ ] **Step 5: Commit** `feat: build the newsletter as pieces for MailPoet`.

### Task 2: The add-on fills in the email

**Files:** Create `server/mailpoet/ishtar-newsletter.php`, `tests/mailpoet-addon.php`, `tests/mailpoet-addon.test.cjs`

**Interfaces, all global PHP functions:**
- `ishtar_issue(string $week): array` reads option `ishtar_issue_<week>` (`{newsletter_id, issue}`) and throws `RuntimeException` when absent.
- `ishtar_fill_frame(string $html): string` on `mailpoet_rendering_post_process`.
- `ishtar_name_text_half(array $rendered): array` on `mailpoet_sending_newsletter_render_after_pre_process`.
- `ishtar_section(array $issue, string $sign, string $half, string $settings): string`, `$half` being `html` or `text`.
- `ishtar_reader($subscriber): array{sign: string, settings: string}`; its result passes through filter `ishtar_reader` so Task 3's check can stand in readers. `null` gives sign `''` and settings `https://ishtarinsights.com/unsubscribe.html`.
- `ishtar_shortcode($shortcode, $newsletter, $subscriber, $queue, $body, $arguments)` on `mailpoet_newsletter_shortcode`.

- [ ] **Step 1: Write the failing tests.** `mailpoet-addon.php` defines stand-ins for `add_filter`, `add_action`, `apply_filters`, `get_option`, `update_option` and `esc_url`, loads the add-on, and exits non-zero on the first failed check. The `.cjs` file runs it with `php` through `execFileSync` and skips with a message when `php` is absent. Checks:

```php
$html = '<table><tr><td>logo above</td></tr><tr><td class="mailpoet_text">[ishtar:issue_2026_12_28]</td></tr><tr><td>MailPoet logo</td></tr></table>';
$out = ishtar_fill_frame($html);
check(str_contains($out, 'MailPoet logo') && str_contains($out, 'logo above'), 'everything MailPoet added stays');
check(!str_contains($out, 'ishtar:issue_') && !str_contains($out, 'mailpoet_text'), 'the marker and its padded cell are gone');
check(substr_count($out, '[ishtar:sign_2026_12_28]') === 1, 'the sign code waits for the reader');
check(ishtar_fill_frame('<p>another email</p>') === '<p>another email</p>', 'other emails are untouched');
// the fixture's leo reading is: Costs $1 \0 and a 🌙
check(str_contains(ishtar_section($issue, 'leo', 'text', $s), 'Costs $1 \0 and a 🌙'), 'text arrives letter for letter');
check(!str_contains(ishtar_section($issue, 'leo', 'html', $s), 'aries reading'), 'only the reader\'s own sign');
check(str_contains(ishtar_section($issue, '', 'html', $s), $s), 'no sign: the invitation, with the private link');
throws(fn() => ishtar_section($issueWithoutLeo, 'leo', 'html', $s), 'a missing section stops the send');
throws(fn() => ishtar_shortcode('[ishtar:issue_2026_12_28]', null, null, null, '', []), 'an unfilled marker stops the send');
throws(fn() => ishtar_shortcode('[ishtar:typo]', null, null, null, '', []), 'an unknown code of ours stops the send');
check(ishtar_shortcode('[other:thing]', null, null, null, '', []) === '[other:thing]', 'other codes pass through');
check(ishtar_name_text_half(['html' => '[ishtar:sign_2026_12_28]', 'text' => '[ishtar:sign_2026_12_28]'])
  === ['html' => '[ishtar:sign_2026_12_28]', 'text' => '[ishtar:signtext_2026_12_28]'], 'the plain half asks for plain text');
```

- [ ] **Step 2:** `node --test tests/mailpoet-addon.test.cjs`. Expected: FAIL, add-on file missing.
- [ ] **Step 3: Implement.** Replace the marker's nearest enclosing `<tr>…</tr>` with string positions, never `preg_replace`, which would read `$1` and `\0`. After the swap, give MailPoet's own solid `background-color:#rrggbb` the same same-colour gradient lock the builder uses. `ishtar_reader` reads `sign` and `settings` custom fields by subscriber id with `$wpdb`; a sign outside the twelve counts as none.
- [ ] **Step 4:** Same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat: MailPoet add-on shows each reader their own sign`.

### Task 3: The add-on makes the draft and keeps the list

**Files:** Modify `server/mailpoet/ishtar-newsletter.php`, `tests/mailpoet-addon.php`

**Interfaces:**
- Constants from `wp-config.php`: `ISHTAR_SECRET`, `ISHTAR_ADDRESS`, `ISHTAR_TEST_EMAIL`, `ISHTAR_TEST_SIGN`.
- `ishtar_validate_issue(string $dir, string $week): array` returns the issue or throws a `RuntimeException` naming the problem.
- `ishtar_draft_body(string $week, string $address): array` returns MailPoet body JSON: a text block with only the marker, then a `footer` block.
- `ishtar_put_subscriber($api, int $list, array $data): string`, `ishtar_drop_subscriber($api, string $email): void`, with `$api` injected (`\MailPoet\API\API::MP('v1')` in use).
- WP-CLI: `wp ishtar setup`, `wp ishtar draft <monday> [--replace] [--test]`, `wp ishtar check`.
- REST under `/wp-json/ishtar/v1`, header `X-Ishtar-Secret` compared with `hash_equals`; an empty `ISHTAR_SECRET` refuses everything:
  - `POST /subscriber` `{email, sign, settings, resubscribe}` → `{status}`
  - `POST /unsubscribe` `{email}` → `{ok: true}`, also when unknown or already gone
  - `GET /subscribers` → `{total, members: [{email, sign, status, left_at, confirmations}]}`; `status` is one of `subscribed unconfirmed inactive unsubscribed bounced`, `left_at` is ISO 8601 UTC or null

- [ ] **Step 1: Write failing tests** with a fake `$api` recording calls:
  - `ishtar_validate_issue` refuses, each with its own message: wrong checksum; missing checksum file; `week` not matching the argument; a missing sign; an empty `none`, `subject` or `preview`; an empty `ISHTAR_ADDRESS`; a week that is not a Monday.
  - `ishtar_draft_body` contains the marker once, `[link:subscription_unsubscribe_url]`, `[link:newsletter_view_in_browser_url]`, `[ishtar:settings]`, `https://ishtarinsights.com/newsletter-privacy.html`, the address, and "One language model writes each issue".
  - `ishtar_put_subscriber`: a new address is added to the list with both fields; an existing one with `resubscribe` false only has its fields updated; someone who left the list but is `subscribed` overall, with `resubscribe` true, is fully unsubscribed first and then subscribed; one who left, with `resubscribe` false, is not re-added.
- [ ] **Step 2:** `node --test tests/mailpoet-addon.test.cjs`. Expected: FAIL on the first new check.
- [ ] **Step 3: Implement the functions and REST routes.** `GET /subscribers` is one `$wpdb` query over subscribers, list membership, custom fields, `count_confirmations` and the latest `statistics_unsubscribes.created_at`. Someone who left either the list or everything is `unsubscribed`.
- [ ] **Step 4: Implement `wp ishtar setup`,** safe to run again: create the list and the `sign` and `settings` fields if absent; set sender, reply-to, `signup_confirmation.enabled`, `tracking.level` `basic`, `mss_super_sending.enabled` off, `cron_trigger.method` `Linux Cron`, `analytics.enabled` off. Remove the sign, list and status fields from the manage page with `mailpoet_manage_subscription_page_form_fields`.
- [ ] **Step 5: Implement `wp ishtar draft`.** Validate, then `NewsletterSaveController::save` with type `standard`, subject, `preheader`, body and list, then store the option. If the stored newsletter exists with any status but `draft`: error, change nothing. If it is a draft: error without `--replace`. If it was deleted in MailPoet: make a new one. `--test` renders for `ISHTAR_TEST_SIGN`, sends through `MailerFactory::getDefaultMailer()`, and fails the command when MailPoet's result is not accepted; the message never includes the address.
- [ ] **Step 6: Implement `wp ishtar check`** as the spec's Updates section says. It must follow the real send path: `Renderer::render`, both filters, then MailPoet's `Shortcodes` task for thirteen stand-in readers. It uses week `2000-01-03`, deletes its draft and option even when it fails, and prints `check passed: 13 readers, html and text`.
- [ ] **Step 7:** `node --test tests/mailpoet-addon.test.cjs` and `php -l server/mailpoet/ishtar-newsletter.php`. Expected: PASS, no syntax errors. Steps 4 to 6 are proven on the server in Task 6.
- [ ] **Step 8: Commit** `feat: MailPoet drafts, self-check and subscriber interface`.

### Task 4: Django talks to MailPoet

**Files:** Create `server/ishtar/newsletter/mailpoet.py`, `management/commands/sync_mailpoet.py`, `tests/test_mailpoet.py`; Modify `models.py`, `views.py`, `urls.py`, `ishtar/settings.py`, `tests/test_sync.py`, `tests/test_newsletter.py`, `server/ishtar-app.env.example`, `server/deploy-app.sh`; Delete `mailchimp.py`, `sync_mailchimp.py`, `draft_campaign.py`, `tests/test_mailchimp.py`, `tests/test_draft_campaign.py`

**Interfaces:**
- Consumes: Task 3's REST routes.
- Settings: `MAILPOET_URL` (default `https://news.ishtarinsights.com`), `MAILPOET_SECRET` (default empty, every call a no-op), `MAILPOET_ONLY` (comma list to a lowercase set; empty means nobody, `everyone` opens it). `NEWSLETTER_ISSUE_DIR` goes.
- `mailpoet.SIGNS`, `configured()`, `allowed(email)`, `push(subscriber, resubscribe=False)`, `remove(email)`, `members()` yielding `Member(email, sign, status, left_at, confirmations)`, `_request(method, path, body=None)`.
- `views.change_sign(data)` at `POST /api/newsletter/sign` with exactly `{token, sunSign}`; `sunSign` may be `''`.

- [ ] **Step 1: Write failing tests.** Port the Mailchimp tests to a stubbed `mailpoet._request`, then add:

```python
def test_wrong_sign_is_pushed(self):            # site leo, MailPoet aries -> push(row), no resubscribe
def test_signup_after_leaving_is_added_again(self):   # left_at < consent_at -> push(row, resubscribe=True), row kept
def test_leaving_after_signup_deletes_the_row(self):  # left_at > consent_at -> row deleted; left_at None -> deleted
def test_unsent_confirmation_is_retried(self):        # unconfirmed, confirmations 0 -> push(row, resubscribe=True)
def test_sent_confirmation_is_left_alone(self):       # unconfirmed, confirmations 1 -> no call
def test_only_holds_back_everyone_else(self):   # MAILPOET_ONLY={'a@x'}: b@x never pushed, removed or deleted
def test_half_a_reply_deletes_nobody(self):     # total != len(members), HTML body, or missing keys -> raises, rows intact
def test_change_sign_by_token(self):            # sign saved and pushed; '' clears; unknown token 400; bad sign 400
def test_repeat_signup_renews_consent(self):    # consent_at, version and text move forward
```
Output line: `pushed=N repaired=N removed=N deleted=N waiting=N failed=N`, where `waiting` counts unconfirmed members.

- [ ] **Step 2:** `cd server/ishtar && .venv/Scripts/python.exe manage.py test newsletter accounts`. Expected: FAIL, no module `newsletter.mailpoet`. (The worktree needs its own `.venv`; build it from `requirements.txt`.)
- [ ] **Step 3: Implement.** `urllib`, 5 s timeout, `safely` keeps logging only the exception type. `members()` checks the whole reply before yielding anything. `settings` sent to MailPoet is `https://ishtarinsights.com/unsubscribe.html#<token>`. Consent version `2026-12-21-v3`; the text ends `Emails are sent through MailPoet.`
- [ ] **Step 4:** In `deploy-app.sh` write `/etc/cron.d/ishtar-app-mailpoet` (`*/10`, errors to `/var/log/ishtar-mailpoet.err`) and remove `/etc/cron.d/ishtar-app-mailchimp` and `/usr/local/bin/ishtar-draft-campaign`. Update the env example.
- [ ] **Step 5:** Same command. Expected: all pass. `git grep -il mailchimp -- server` lists only `newsletter.py`-era history, no live code.
- [ ] **Step 6: Commit** `feat: mirror subscribers to MailPoet and repair drift`.

### Task 5: "Your newsletter" page and wording

**Files:** Modify `unsubscribe.html`, `unsubscribe.js`, `newsletter.js`, `charts/index.html`, `eastern/index.html`, `numerology/index.html`, `privacy.html`, `newsletter-privacy.html`, `tests/newsletter-ui.test.cjs`; Test: create `tests/newsletter-settings.test.cjs`

- [ ] **Step 1: Write failing tests** in the existing `boot()` style:
  - With a valid token the sign picker shows, the email row hides, and saving posts `{token, sunSign: 'leo'}` to `/api/newsletter/sign`, then says `Saved. Your next issue will be for Leo.`; choosing "No sign" says `Saved. Your next issue will not include a sign.`
  - A 400 says `This link no longer works. Use the link in your latest issue.` and does not claim success.
  - With no token, or one cut short, the picker is hidden and leaving by email works as now.
  - `newsletter-ui` expects consent version `2026-12-21-v3`; the three pages, `newsletter.js` and `settings.py` agree on it and on the consent wording.
  - No served page contains `Mailchimp`.
- [ ] **Step 2:** `node --test tests/newsletter-settings.test.cjs tests/newsletter-ui.test.cjs`. Expected: FAIL.
- [ ] **Step 3: Implement.** Title and `h1`: "Your newsletter". Keep the file name, because old issues link to it. Copy for the two privacy pages: MailPoet (Automattic) delivers; it receives the address, the sign and the private link, never birth details; opens and clicks are not tracked; one confirmation email; leaving in either place takes effect in both within ten minutes. Link MailPoet's privacy notice after checking its address. Update the date. Raise the `?v=` of `newsletter.js` and `unsubscribe.js`. The signup form stays hidden.
- [ ] **Step 4:** Same command, then the full suite `node --test tests/*.test.cjs`. Expected: all pass. View the page at phone and desktop width with and without a token.
- [ ] **Step 5: Commit** `feat: readers can change their newsletter sign`.

### Task 6: The WordPress site

**Gate:** Glenn's go-ahead for server work, and his DNS A record `news` pointing where `ishtarinsights.com` points.

**Files:** Create `server/mailpoet/install.sh`, `server/mailpoet/update-mailpoet.sh`, `server/mailpoet/home.html`

- [ ] **Step 1: Write `install.sh`,** safe to run again and touching no other site:
  - Linux user `ishtar-news`; web root `/var/www/news.ishtarinsights.com`; issues in `/var/lib/ishtar-news/issues` (root-owned, 755).
  - Database and user `ishtar_news`, random password written only to `wp-config.php` (640). WordPress time zone UTC, so `left_at` compares cleanly.
  - PHP pool modelled on `ws-ad-pilot.conf`: `ondemand`, 3 children, 256M, `open_basedir` limited to the web root, `/var/lib/ishtar-news` and `/tmp`.
  - WordPress, MailPoet 5.48.0 with auto-update off, the add-on in `mu-plugins`, a default theme; `DISALLOW_FILE_EDIT`, `DISABLE_WP_CRON`, core minor updates only, registration and comments off, search engines discouraged. Admin email `newsletter@ishtarinsights.com`, random unusable admin password.
  - nginx: `xmlrpc.php` denied, `wp-login.php` limited to 5 a minute, no access log for `/wp-json/ishtar/`, certbot certificate.
  - Cron as `ishtar-news`: MailPoet's `mailpoet-cron.php` every minute, `wp cron event run --due-now` every 5.
  - Nightly dump at 03:35 to `/var/backups/ishtar-news`, keeping 14, refusing an empty dump.
  - `/usr/local/bin/ishtar-newsletter-draft <monday>` runs `wp ishtar draft "$1" --replace --test` as `ishtar-news`; `/usr/local/bin/ishtar-news-password` lets Glenn set his password without it being shown.
- [ ] **Step 2: Home page.** The add-on serves `home.html` at `/` unless the address carries `mailpoet_router` or `mailpoet_page`, and adds the dark palette to MailPoet's confirm and unsubscribe pages. Content: what the weekly issue is, that it is written by one language model and checked by a second, links to the main site and the privacy page. No signup form.
- [ ] **Step 3: Guard for Review Focus 5.** The minute cron line first runs `wp eval 'exit(function_exists("ishtar_shortcode") ? 0 : 1);'` and skips MailPoet's job when it fails.
- [ ] **Step 4: Write `update-mailpoet.sh <version>`:** dump the database, copy the plugin folder, update, `wp ishtar check`, restore both and exit 1 on failure.
- [ ] **Step 5: Install and verify.** Expected:
  - `wp ishtar setup` twice: the same single list and two fields.
  - `wp ishtar check`: `check passed: 13 readers, html and text`; no draft or option left behind.
  - Break one section in a copy of the add-on: the check fails and names the sign.
  - `curl` from outside: `/` 200 with the home page, `/xmlrpc.php` 403, `/wp-json/ishtar/v1/subscribers` 401 without the secret and with a wrong one.
  - With the add-on moved aside, the cron line sends nothing; move it back.
  - `shop.jauntilymacabre.com` and `ishtarinsights.com` still return 200.
  - Run the update script to the same version: passes. Force the check to fail: the old version is restored.
- [ ] **Step 6: Commit** `feat: install the newsletter WordPress site`.

### Task 7: The Sunday job

**Files:** Modify `C:\Users\glenn\Scripts\weekly-prose.ps1` (back it up first), `docs/NEWSLETTER.md`

- [ ] **Step 1:** After a clean build: `node tools\build_newsletter.cjs --week $week --push`, then `ssh vps ishtar-newsletter-draft $week`, each logged with its result, stopping at the first failure. `$week` comes from `nextMonday` in `write_weekly_prose.cjs`. Correct the header comment: result 0 means the draft exists and the test copy was accepted.
- [ ] **Step 2:** Test a copy with stand-in `node` and `ssh`: both succeed → 0; push fails → no draft call, non-zero; draft fails → non-zero.
- [ ] **Step 3:** Rewrite `docs/NEWSLETTER.md` around MailPoet: the weekly routine, `check`, updates, "unsubscribe people in MailPoet, never delete them", how to turn the link off.
- [ ] **Step 4: Commit** the docs. The live script changes only in Task 9 Step 3, once the builder is on main and the mailing address is set.

### Task 8: Put the main site's changes live, link off

**Gate:** Glenn's yes to merge, publish and push.

- [ ] **Step 1:** Full Node suite and Django suite pass on the branch; merge to main.
- [ ] **Step 2:** Deploy Django with `MAILPOET_SECRET` unset and publish the static release as `docs/deployment.md` describes. Expected: `/api/health/` ok; `sync_mailpoet` prints that it is not configured; the Mailchimp cron file is gone; signup still hidden; `unsubscribe.html` works with and without a token.
- [ ] **Step 3:** Record the release and the way back in `docs/deployment.md`; push. The old Sunday script keeps working with the new builder (it only builds locally), so it stays until Task 9 Step 3.

### Task 9: MailPoet account and approval

**Gate:** all Glenn's own steps. Claude prepares each one and never handles the password or key.

- [ ] **Step 1:** Glenn: `ssh -t vps ishtar-news-password`; create the MailPoet account; paste the key into MailPoet's settings; authorize the sender and his test address.
- [ ] **Step 2:** Claude reads the records MailPoet asks for and gives Glenn exact values for Bluehost. Any SPF change keeps `include:spf.improvmx.com`. Verify with `nslookup`.
- [ ] **Step 3:** Claude puts the mailing address and test address in `wp-config.php`. Draft December 28 or the next issue with `--test`; Glenn confirms it arrives and looks right. Then copy in the Sunday script from Task 7; from here each Sunday leaves a draft and a test copy.
- [ ] **Step 4:** Claude writes the application: what the newsletter is, that every issue carries a reading for the reader's sign, how people sign up and confirm, the site, a sample issue. Glenn sends it. If refused, stop and return to the spec's Amazon SES section with Glenn.

### Task 10: Live test

**Gate:** MailPoet's approval, and Glenn's yes to a real send to his own addresses.

- [ ] **Step 1:** Set `MAILPOET_ONLY` to Glenn's test addresses **before** `MAILPOET_SECRET`, restart the app, run `sync_mailpoet`. Expected: only those addresses in MailPoet.
- [ ] **Step 2:** Sign up the test addresses (two signs, one with none), confirm each, and Glenn presses Send on a test draft. Check in the received emails:
  - each has only its own sign, or the invitation; both halves read properly; no `[` codes; the MailPoet logo, address and unsubscribe link are there; colours hold in Gmail and Outlook dark mode;
  - "View in your browser" matches; "Change your sign" changes it, and MailPoet has the new sign.
- [ ] **Step 3:** Unsubscribe in one email: the site row is gone within ten minutes. Leave from the site: MailPoet shows unsubscribed. Sign up again: a new confirmation arrives.
- [ ] **Step 4:** Stop the news site's PHP pool briefly: signup through the live interface still succeeds within 5 seconds, and the next sync adds it.
- [ ] **Step 5:** Run `ishtar-newsletter-draft` for the week just sent: non-zero, sent issue unchanged.

### Task 11: Open it up

**Gate:** two separate yeses from Glenn: contacting existing subscribers, and reopening signup.

- [ ] **Step 1:** Set `MAILPOET_ONLY="everyone"`; run `sync_mailpoet`; existing subscribers each get one confirmation email. Remove the test addresses.
- [ ] **Step 2:** Show the signup form and the account card again (undo the hiding from the "newsletter-closed" change, raise `?v=`), run the suite, publish.
- [ ] **Step 3:** Remove the `MAILCHIMP_*` lines from `/etc/ishtar-app.env` and the old log, on Glenn's word. Closing the Mailchimp account is his.
- [ ] **Step 4:** After the next Sunday run: the job log says 0, one draft is waiting, and the test copy arrived. Record in `docs/deployment.md`, commit, push, and log the outcome to Honcho.
