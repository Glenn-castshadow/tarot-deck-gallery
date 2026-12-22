import io
from datetime import timedelta
from unittest import mock

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings
from django.utils import timezone

from newsletter.mailpoet import Member
from newsletter.models import Subscriber

NOW = timezone.now()


def row(email, sign=''):
    return Subscriber.objects.create(email=email, sun_sign=sign, consent_at=NOW, consent_version='v', consent_text='t')


def there(email, status='subscribed', sign='', left_at=None, confirmations=1):
    return Member(email, sign, status, left_at, confirmations)


def emails():
    return sorted(Subscriber.objects.values_list('email', flat=True))


@override_settings(MAILPOET_ONLY={'everyone'})
class SyncTests(TestCase):
    def run_sync(self, *members, configured=True, push=None, fails=False):
        out = io.StringIO()
        with mock.patch('newsletter.mailpoet.configured', return_value=configured), \
                mock.patch('newsletter.mailpoet.members', return_value=list(members)), \
                mock.patch('newsletter.mailpoet.push', side_effect=push) as self.push, \
                mock.patch('newsletter.mailpoet.remove') as self.remove:
            if fails:
                with self.assertRaises(CommandError):
                    call_command('sync_mailpoet', stdout=out)
            else:
                call_command('sync_mailpoet', stdout=out)
        return out.getvalue().strip()

    def counts(self, **some):
        names = ('pushed', 'repaired', 'removed', 'deleted', 'waiting', 'failed')
        return ' '.join(f'{name}={some.get(name, 0)}' for name in names)

    def test_database_only_row_is_pushed_without_resubscribe(self):
        new = row('new@example.com')
        self.assertEqual(self.run_sync(), self.counts(pushed=1))
        self.push.assert_called_once_with(new)
        self.remove.assert_not_called()

    def test_live_member_missing_from_the_database_is_removed(self):
        row('stays@example.com')
        out = self.run_sync(there('gone@example.com'), there('waiting@example.com', 'unconfirmed'),
                            there('quiet@example.com', 'inactive'), there('stays@example.com'))
        self.assertEqual(sorted(c.args[0] for c in self.remove.call_args_list), ['gone@example.com', 'quiet@example.com', 'waiting@example.com'])
        self.assertEqual(out, self.counts(removed=3))

    def test_leaving_after_signup_deletes_the_row(self):
        for email in ('later@example.com', 'unknown@example.com', 'bounced@example.com', 'stays@example.com'):
            row(email)
        out = self.run_sync(there('later@example.com', 'unsubscribed', left_at=NOW + timedelta(seconds=1)),
                            there('unknown@example.com', 'unsubscribed'), there('bounced@example.com', 'bounced'), there('stays@example.com'))
        self.assertEqual(emails(), ['stays@example.com'])
        self.push.assert_not_called(); self.remove.assert_not_called()
        self.assertEqual(out, self.counts(deleted=3))

    def test_signup_after_leaving_is_added_again(self):
        back = row('back@example.com')
        out = self.run_sync(there('back@example.com', 'unsubscribed', left_at=NOW - timedelta(seconds=1)))
        self.push.assert_called_once_with(back, resubscribe=True)
        self.assertEqual(emails(), ['back@example.com'])
        self.assertEqual(out, self.counts(repaired=1))

    def test_wrong_sign_is_pushed(self):
        wrong, cleared = row('wrong@example.com', 'leo'), row('cleared@example.com')
        out = self.run_sync(there('wrong@example.com', sign='aries'), there('cleared@example.com', sign='aries'))
        self.assertEqual(self.push.call_args_list, [mock.call(wrong), mock.call(cleared)])
        self.assertEqual(out, self.counts(repaired=2))

    def test_unsent_confirmation_is_retried(self):
        waiting = row('waiting@example.com')
        out = self.run_sync(there('waiting@example.com', 'unconfirmed', confirmations=0))
        self.push.assert_called_once_with(waiting, resubscribe=True)
        self.assertEqual(out, self.counts(repaired=1, waiting=1))

    def test_sent_confirmation_is_left_alone(self):
        row('waiting@example.com')
        out = self.run_sync(there('waiting@example.com', 'unconfirmed'), there('old@example.com', 'unsubscribed'))
        self.push.assert_not_called(); self.remove.assert_not_called()
        self.assertEqual(out, self.counts(waiting=1))

    @override_settings(MAILPOET_ONLY={'glenn@example.com'})
    def test_only_holds_back_everyone_else(self):
        glenn = row('glenn@example.com', 'leo')
        row('real@example.com'); row('left@example.com'); row('wrong@example.com', 'leo')
        out = self.run_sync(there('glenn@example.com', sign='aries'), there('left@example.com', 'unsubscribed'),
                            there('wrong@example.com', sign='aries'), there('stranger@example.com'))
        self.push.assert_called_once_with(glenn)
        self.remove.assert_not_called()
        self.assertEqual(len(emails()), 4)
        self.assertEqual(out, self.counts(repaired=1))

    def test_somebody_who_signs_up_during_the_run_is_not_deleted(self):
        row('also@example.com', 'leo'); row('back@example.com')  # rows come back in this order

        def meanwhile(subscriber):
            Subscriber.objects.filter(email='back@example.com').update(consent_at=NOW + timedelta(minutes=1))
        self.run_sync(there('also@example.com', sign='aries'), there('back@example.com', 'unsubscribed', left_at=NOW + timedelta(seconds=1)), push=meanwhile)
        self.assertIn('back@example.com', emails())

    @override_settings(MAILPOET_ONLY=set())
    def test_an_empty_only_stops_the_run_and_says_so(self):
        row('keep@example.com')
        self.assertIn('MAILPOET_ONLY is empty', self.run_sync(there('keep@example.com', 'unsubscribed')))
        self.push.assert_not_called(); self.remove.assert_not_called()
        self.assertEqual(emails(), ['keep@example.com'])

    def test_unconfigured_run_touches_nothing(self):
        row('keep@example.com')
        self.assertIn('not configured', self.run_sync(configured=False))
        self.push.assert_not_called()

    def test_output_never_contains_an_address(self):
        row('secret@example.com')
        self.assertNotIn('secret', self.run_sync(there('other@example.com')))

    def test_no_subscribers_but_a_live_list_refuses_to_unsubscribe_everyone(self):
        self.run_sync(there('a@example.com'), there('b@example.com', 'unconfirmed'), fails=True)
        self.remove.assert_not_called(); self.push.assert_not_called()

    def test_a_rejected_push_does_not_stop_the_run_but_still_fails_the_command(self):
        for email in ('bad@example.com', 'ok@example.com', 'gone@example.com'):
            row(email)

        def flaky(subscriber):
            if subscriber.email == 'bad@example.com':
                raise RuntimeError('400 invalid address')
        out = self.run_sync(there('gone@example.com', 'unsubscribed'), push=flaky, fails=True)
        self.assertEqual(out, self.counts(pushed=1, deleted=1, failed=1))
        self.assertEqual(emails(), ['bad@example.com', 'ok@example.com'])

    def test_a_failing_members_call_aborts_before_any_action(self):
        row('keep@example.com')
        with mock.patch('newsletter.mailpoet.configured', return_value=True), \
                mock.patch('newsletter.mailpoet.members', side_effect=ValueError('half a reply')), \
                mock.patch('newsletter.mailpoet.push') as push, mock.patch('newsletter.mailpoet.remove') as remove, \
                self.assertRaises(ValueError):
            call_command('sync_mailpoet', stdout=io.StringIO())
        push.assert_not_called(); remove.assert_not_called()
        self.assertEqual(emails(), ['keep@example.com'])
