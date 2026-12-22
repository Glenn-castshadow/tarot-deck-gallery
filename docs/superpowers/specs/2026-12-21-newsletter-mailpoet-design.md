# Newsletter delivery moves from Mailchimp to MailPoet

**Date:** 2026-12-21. **Status:** approved by Glenn 2026-12-21. Nothing is installed or built yet.
Supersedes `2026-09-27-newsletter-listmonk-ses-design.md`, which was never built.

## Why

Mailchimp disabled the first unattended issue (2026-09-28) under its rules on astrology content, so the weekly
issue is written and proofread every Sunday but reaches nobody. Glenn chose MailPoet as the replacement
(2026-12-21).

**Success:** each Sunday a finished draft is waiting in MailPoet and a test copy is in Glenn's inbox. Glenn presses
Send, and each reader gets one email holding the week's sky and only their own sign's reading, in the current design.

## Goals

- One MailPoet draft a week, made without hand work, in the design Glenn saw in the December 28 preview.
- Signups keep happening on ishtarinsights.com, and the sign chosen there decides the reading.
- An unsubscribe in either place takes effect in both.
- Mailchimp is fully gone: code, scheduled job, settings, wording.

## Non-goals

Unattended sending; open and click statistics; MailPoet's own signup forms, automations or welcome emails; a public
blog; editing the reading's text inside MailPoet; mail for any other site.

## Anti-goals (a failure even if everything runs)

- A reader gets another sign's reading, a raw code such as `[ishtar:sign]`, or a partly built issue.
- Anything is sent to the list without Glenn pressing Send.
- The Sunday job reports success when there is no draft.
- A problem with WordPress or MailPoet breaks or slows down the main site or its signup form.

## Constraints

| Constraint | Source |
|---|---|
| MailPoet, on a new separate WordPress site on the existing VPS | Glenn, 2026-12-21 |
| One weekly email plus a small add-on | Glenn, 2026-12-21 |
| Dependencies are open source (WordPress GPLv2+, MailPoet plugin GPLv3) | Glenn's global instructions |
| The site's database is the source of truth for subscribers; MailPoet holds a pushed copy | Glenn, 2026-09-27 |
| A delivery problem never fails a signup | Existing code (`views.safely`) |
| Subscriber data stays out of Git, Honcho and logs; output shows counts, never addresses | Existing rule, `docs/NEWSLETTER.md` |
| Every email has a working unsubscribe link; no birth details are stored | Existing rule, `docs/NEWSLETTER.md` |
| Text written by a model can never act as template code | Existing rule, `docs/NEWSLETTER.md` |
| Every subscriber confirms by email, including the ones carried over | MailPoet's rules |
| A valid mailing address appears in every email | MailPoet's anti-spam policy. This reverses Glenn's September choice of no address |
| The MailPoet logo stays on the free plan | MailPoet's free plan |
| Secrets live on the VPS only; Glenn types passwords and keys himself | Claude's operating rules |
| Drafts only; a person presses Send | Claude's judgement, stated to Glenn 2026-12-21 |

## Approaches considered

1. **One weekly email with an add-on (Glenn's choice).** The add-on makes one draft and fills in each reader's sign as
   it sends. It keeps the design and is one thing to check and send. The cost: it uses two parts of MailPoet that are
   not a public interface, so MailPoet updates have to be tested first.
2. **Thirteen emails**, one per sign and one for readers with no sign. No filling in at send time, but thirteen drafts
   to check and send each week, and creating them automatically needs the same internal code.
3. **MailPoet's automatic post emails.** Least custom work, but the design would be lost and rebuilt in MailPoet's
   editor.

## How it works

```
Sunday, Glenn's PC            VPS: main site               VPS: news.ishtarinsights.com
write -> proofread -> build -----push issue files------>   add-on makes ONE draft, sends Glenn a test
                              signup form -> database --->  MailPoet list (address + sign)
                              database <---unsubscribes---  every 10 minutes
                                                           Glenn presses Send -> MailPoet delivers
```

### The WordPress site

- `news.ishtarinsights.com`, with its own nginx site, certificate, Linux user, PHP pool and MariaDB database. It shares
  nothing with `shop.jauntilymacabre.com` or the Django app.
- Plugins: MailPoet and our add-on. Nothing else unless the build proves a need, and then Glenn is told.
- The home page is one simple branded page: what the newsletter is, a link to the main site and to the privacy page. It
  is not a redirect, because MailPoet's own links (confirm, unsubscribe, view in browser) are home page addresses with
  extra parameters, and because MailPoet's reviewers want a finished site to look at. The confirm, unsubscribe and
  view pages match its dark palette. The whole site is `noindex`.
- Comments, registration, `xmlrpc.php` and in-dashboard file editing are off.
- Glenn signs in at `/wp-admin` over HTTPS with his own password. Login attempts are rate limited in nginx.
- MailPoet and WordPress scheduled work run from the server's cron, because a site with almost no visitors would
  otherwise not send on time.
- WordPress security releases install themselves. **MailPoet does not update itself** (see Updates).
- A nightly database dump is kept for 14 days in `/var/backups`, matching the other apps on the server.

### MailPoet settings

- Sender `Ishtar Insights <newsletter@ishtarinsights.com>`; replies go to the same address, which already forwards.
- Signup confirmation on. One list, "Ishtar Insights". One custom field, `sign`: one of the twelve signs or empty.
- Open and click tracking off. The privacy pages promise little collection, and it also stops MailPoet marking quiet
  readers inactive.
- MailPoet's "manage subscription" page is not linked, and its sign, list and status fields are removed (filter
  `mailpoet_manage_subscription_page_form_fields`), so the site stays the only place a sign can change.
- MailPoet's faster batch sending (`mss_super_sending`, off by default) stays off: it squeezes the plain-text half into
  one block.
- Delivery by MailPoet's own sending service, free plan: up to 500 subscribers and 5,000 emails a month.

### The add-on

One PHP file in the repo, `server/mailpoet/ishtar-newsletter.php`, installed as a must-use plugin so it cannot be
switched off by accident. It has three jobs.

**1. Make the draft.** A server command, `wp ishtar draft <monday> [--replace] [--test]`:

- Checks the issue: checksum matches, all twelve signs and the no-sign section present, subject and preview present,
  mailing address set. Any failure stops with a non-zero result and changes nothing.
- Stores the issue's pieces in the WordPress database, where they stay, so "view in browser" works for old issues.
- Creates one MailPoet newsletter in draft, addressed to the list, through MailPoet's own save code
  (`NewsletterSaveController::save`). Its body has two parts: a marker for the issue, and a normal MailPoet footer.
- Never touches a newsletter that is sending, scheduled or sent. Overwrites a draft only with `--replace`.
- `--test` sends one copy to Glenn's address, which is held in the server's settings and never in Git. The add-on fills
  in both halves itself for a sign also held there, then hands the copy to MailPoet's mailer. Success means the
  sending service accepted it. The copy differs from the real email in one way: MailPoet leaves its logo off tests.

**2. Fill in the email.** Two documented or stable filters, confirmed by reading MailPoet 5.48.0:

- `mailpoet_rendering_post_process` runs on the finished HTML. The add-on swaps the marker for the week's shared
  content (masthead, week's sky, Moon strip) and leaves everything MailPoet added, including its logo. MailPoet's text
  clean-up has already run by then, so the design arrives untouched.
- `mailpoet_newsletter_shortcode` runs once per reader. `[ishtar:sign]` becomes that reader's section, or the "Tell us
  your sign" section when no sign is known, which is also what MailPoet's own Preview button shows.
- The plain-text half of the email must get plain text, not HTML. MailPoet uses the same filter for both halves without
  saying which, so the add-on renames the code in the plain-text half before sending
  (`mailpoet_sending_newsletter_render_after_pre_process`). MailPoet does not run that step for tests sent with its own
  Preview button, so the plain-text half of those shows HTML. Glenn's weekly test does not use that button.
- If a section cannot be found while sending, sending stops. It never falls back to a raw code or another sign.

**3. Talk to the main site.** A small private web interface with one shared secret, checked in constant time: add or
update a subscriber, unsubscribe one, and list every address with its sign, status, the time it left, and how many
confirmation emails it was sent. It uses MailPoet's public subscriber methods where they exist. An unsubscribe always
covers everything, not only the list; otherwise MailPoet would add the person back later without a new confirmation.

### The footer

It is a MailPoet footer block, so MailPoet's own check for an unsubscribe link passes. It holds: why you are receiving
this, the "one language model writes, a second proofreads" line, Unsubscribe, View in your browser, Change your sign,
Privacy, and the mailing address.

**Changing a sign.** Today nobody can: the account page has only an on/off switch, and the signup form hides itself
after joining. The site's existing unsubscribe page becomes "Your newsletter": a sign picker and the unsubscribe button.
It opens from the reader's private link in the email, so no account is needed. Without that link it only offers
unsubscribe, as now. The "Tell us your sign" button goes to the same page.

### The main site (Django)

- `mailpoet.py` replaces `mailchimp.py` with the same functions (`configured`, `push`, `remove`, `members`), so the
  signup views and the account toggle barely change. With no secret set, every call does nothing, as today.
- `sync_mailpoet` replaces `sync_mailchimp`, every ten minutes. It keeps today's rules: refuse to act when the site's
  list is empty and MailPoet's is not; push what is missing; remove what the site no longer has; delete site rows for
  people who left. **Left** means unsubscribed (from the list or everything) or bounced. **Still here** means
  subscribed, waiting to confirm, or inactive. It adds three repairs that today's sync lacks:
  - **Wrong sign:** when the two disagree, the site's sign is pushed. Otherwise a short outage could leave someone
    getting another sign's reading every week.
  - **Lost signup:** a fresh signup now renews the row's consent time. If someone left before that time, they are added
    again and asked to confirm, instead of being deleted.
  - **Confirmation never sent:** someone waiting with no confirmation email sent gets one. Someone who was sent one and
    has not clicked is left alone; MailPoet stops at three. The sync prints how many are waiting.
- Someone who unsubscribed is only added again by a fresh signup, and must confirm again.
- `MAILPOET_ONLY`, a list of addresses in the server's settings, limits every push and removal to those addresses. It
  is set during the live test, so no real subscriber is contacted, and emptied afterwards.
- One new endpoint sets the sign for a private link's token.
- `draft_campaign` and its wrapper go; the add-on's command replaces them.

### The builder and the Sunday job

- `tools/build_newsletter.cjs` writes the pieces instead of one large page: shared content, twelve sign sections, the
  no-sign section, subject, preview text and checksum. The local `preview.html` for Glenn stays.
- Square brackets are removed from model-written text as well as HTML being escaped, because MailPoet treats
  `[word:word]` as a code.
- Each reader's email shrinks from about 50 KB to roughly a fifth of that, since it no longer carries every sign.
- `Scripts\weekly-prose.ps1`, after a clean build: push the files, run `wp ishtar draft <monday> --test`. The job's
  result is 0 only when the draft exists and the test copy was accepted.

### Wording

- The consent text names MailPoet and gets a new consent version, in `settings.py` and `newsletter.js` together. The
  checkbox text on the charts, eastern and numerology pages, `privacy.html` and `newsletter-privacy.html` change to
  match. As with Mailchimp, MailPoet receives the address, the sign and the reader's private link.
- The signup form stays hidden until the live test below passes and Glenn says to open it.

## If MailPoet will not carry horoscopes

Mailchimp's review objected to the content itself, so this is a real risk. MailPoet's published policy does not mention
astrology, but its approval team decides, and **nothing can go to a list, not even a confirmation email, until they
approve the account**. So Glenn applies early, says plainly that each issue has a reading for the reader's sign, and
includes a sample issue. The build does not wait for the answer; the live test does.

If they refuse, the plugin stays and sends through Amazon SES instead, whose policy had no astrology clause when checked
on 2026-09-27. That needs an AWS account and one extra piece of work: MailPoet handles bounced addresses only for its
own service, so bounces from SES would have to be passed on by us.

## Updates

MailPoet updates are run by a script, not automatically: back up the database and plugin, update, run
`wp ishtar check`, and restore the backup if it fails. `wp ishtar check` builds a throwaway draft, renders it for
all twelve signs and no sign in both HTML and plain text, confirms each holds only its own section, no leftover codes,
an unsubscribe link and the address, then deletes the draft. It sends nothing.

## Order of work

1. **Glenn:** add a DNS record `news` pointing to the VPS, and choose the mailing address.
2. **Claude:** WordPress site with its finished home page, MailPoet, add-on, `wp ishtar check` passing.
3. **Glenn:** set the WordPress password; create the MailPoet account; paste its key into the settings page; add the
   sender records at Bluehost; apply for approval. Claude gives the exact values and writes the application text.
4. **Claude, without waiting for approval:** Django, builder and Sunday job changes, deployed with the secret unset, so
   the main site does not talk to MailPoet yet. From here the Sunday job makes real drafts and test copies.
5. **After approval, the live test:** secret set, `MAILPOET_ONLY` holding Glenn's own addresses with different signs, a
   real send to them, and the checks under Testing.
6. **On Glenn's word:** set `MAILPOET_ONLY` to `everyone` (empty means nobody). Existing subscribers each get one confirmation email.
7. **On Glenn's word:** reopen the signup form. Remove Mailchimp's code, cron file, log, wrapper and settings. Closing
   the Mailchimp account is Glenn's.

Turning the subscriber link off again (blank secret) returns the main site to today's behaviour at any point.

## Testing

- **Django:** today's newsletter tests moved to a stand-in for the MailPoet interface, plus status mapping (list
  unsubscribe, full unsubscribe, bounced, inactive, waiting), the three sync repairs, `MAILPOET_ONLY` holding back
  everyone else, a sign change by token, and "an outage never fails a signup".
- **Builder:** thirteen sections present; a reading containing `[link:subscription_unsubscribe_url]` or `<script>` comes
  out harmless; no Mailchimp code survives.
- **Add-on, on the VPS:** `wp ishtar check`; each refusal of `wp ishtar draft`; a wrong secret is refused; a sent
  newsletter is never overwritten; a missing section stops the send.
- **Live:** both halves of a real received email for two signs and no sign; "view in browser"; unsubscribe in the email
  disappears from the site within ten minutes, and the reverse; the main site's signup works with WordPress stopped.

## Left to the builder

File layout of the issue pieces, the private interface's paths, how the marker's surrounding padding is removed, PHP
pool sizes, login rate, theme choice, script names. To confirm at build time, since it was read from source and not run:
an error raised in the filter stops the send. If it does not, the add-on pauses the send itself.

## Review

A separate reviewer read this against the project and MailPoet's source on 2026-12-21. Its findings are included above:
the approval order, changing a sign, the sync repairs, the home page, plain text in tests, full unsubscribes and SES
bounces. How each was settled is Claude's judgement.
