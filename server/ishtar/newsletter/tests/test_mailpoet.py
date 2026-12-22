import json
from datetime import datetime, timezone as tz
from unittest import mock

from django.test import TestCase, override_settings
from django.utils import timezone

from newsletter import mailpoet
from newsletter.mailpoet import Member
from newsletter.models import Subscriber

CONFIG = dict(MAILPOET_URL='https://news.example.test', MAILPOET_SECRET='s3cret', MAILPOET_ONLY={'everyone'})


def subscriber(email='reader@example.com', sign='leo'):
    return Subscriber.objects.create(email=email, consent_at=timezone.now(),
                                     consent_version='v', consent_text='t', sun_sign=sign)


def member(**change):
    return {'email': 'Reader@Example.com', 'sign': 'leo', 'status': 'subscribed', 'left_at': None, 'confirmations': 1, **change}


def answer(payload):
    response = mock.MagicMock()
    response.__enter__.return_value = response
    response.read.return_value = payload if isinstance(payload, bytes) else json.dumps(payload).encode()
    return mock.patch('urllib.request.urlopen', return_value=response)


class UnconfiguredTests(TestCase):
    def test_no_secret_means_no_request(self):
        with mock.patch('newsletter.mailpoet._request') as request:
            self.assertFalse(mailpoet.configured())
            mailpoet.push(subscriber())
            mailpoet.remove('reader@example.com')
            self.assertEqual(mailpoet.members(), [])
            request.assert_not_called()


@override_settings(**CONFIG)
class ConfiguredTests(TestCase):
    def test_push_sends_the_sign_and_the_private_link(self):
        row = subscriber()
        with mock.patch('newsletter.mailpoet._request') as request:
            mailpoet.push(row)
            mailpoet.push(row, resubscribe=True)
        body = {'email': 'reader@example.com', 'sign': 'leo', 'resubscribe': False,
                'settings': 'https://ishtarinsights.com/unsubscribe.html#' + row.unsubscribe_token}
        self.assertEqual([c.args for c in request.call_args_list],
                         [('POST', '/subscriber', body), ('POST', '/subscriber', {**body, 'resubscribe': True})])

    def test_remove_unsubscribes(self):
        with mock.patch('newsletter.mailpoet._request') as request:
            mailpoet.remove('reader@example.com')
        request.assert_called_once_with('POST', '/unsubscribe', {'email': 'reader@example.com'})

    @override_settings(MAILPOET_ONLY={'glenn@example.com'})
    def test_only_the_listed_addresses_are_pushed_or_removed(self):
        with mock.patch('newsletter.mailpoet._request') as request:
            mailpoet.push(subscriber(), resubscribe=True)
            mailpoet.remove('reader@example.com')
            request.assert_not_called()
            mailpoet.push(subscriber('glenn@example.com'))
            mailpoet.remove('glenn@example.com')
        self.assertEqual(request.call_count, 2)

    @override_settings(MAILPOET_ONLY=set())
    def test_an_empty_only_means_nobody(self):
        # A slip in the settings file must not reach the whole list.
        with mock.patch('newsletter.mailpoet._request') as request:
            mailpoet.push(subscriber(), resubscribe=True)
            mailpoet.remove('reader@example.com')
        request.assert_not_called()

    def test_members_are_read_with_their_leaving_time(self):
        gone = member(email='b@example.com', sign='', status='unsubscribed', left_at='2026-12-01T10:00:00+00:00', confirmations=0)
        with answer({'total': 2, 'members': [member(), gone]}):
            self.assertEqual(mailpoet.members(), [
                Member('reader@example.com', 'leo', 'subscribed', None, 1),
                Member('b@example.com', '', 'unsubscribed', datetime(2026, 12, 1, 10, tzinfo=tz.utc), 0)])

    def test_half_a_reply_is_refused_whole(self):
        for bad in [{'total': 2, 'members': [member()]}, {'members': [member()]}, {'total': 0}, [], {'total': 1, 'members': [{'email': 'a@example.com'}]},
                    {'total': 1, 'members': [member(status='new-status')]}, {'total': 1, 'members': [member(left_at='yesterday')]},
                    {'total': 1, 'members': [member(status='unsubscribed', left_at='2026-12-01T10:00:00')]},
                    b'<html>Error establishing a database connection</html>', b'']:
            with self.subTest(bad=bad), answer(bad), self.assertRaises((ValueError, KeyError, TypeError)):
                mailpoet.members()

    def test_requests_carry_the_secret_and_time_out_after_five_seconds(self):
        with answer({'ok': True}) as urlopen:
            self.assertEqual(mailpoet._request('POST', '/unsubscribe', {'email': 'a@example.com'}), {'ok': True})
        request = urlopen.call_args.args[0]
        self.assertEqual(urlopen.call_args.kwargs.get('timeout'), 5)
        self.assertEqual(request.full_url, 'https://news.example.test/wp-json/ishtar/v1/unsubscribe')
        self.assertEqual(request.get_method(), 'POST')
        self.assertEqual(request.get_header('X-ishtar-secret'), 's3cret')
        self.assertEqual(request.get_header('Content-type'), 'application/json')
        self.assertEqual(json.loads(request.data), {'email': 'a@example.com'})
