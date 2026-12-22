"""The only module that talks to MailPoet, through our add-on on the news site
(server/mailpoet/ishtar-newsletter.php). Every function is a no-op without a secret."""
import json
import urllib.request
from collections import namedtuple
from datetime import datetime

from django.conf import settings

SIGNS = ('aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio',
         'sagittarius', 'capricorn', 'aquarius', 'pisces')
STATUSES = {'subscribed', 'unconfirmed', 'inactive', 'unsubscribed', 'bounced'}

Member = namedtuple('Member', 'email sign status left_at confirmations')


def configured():
    return bool(settings.MAILPOET_SECRET)


def allowed(email):
    """MAILPOET_ONLY is a list of addresses, or the word everyone. Empty means nobody, so a slip
    in the settings file cannot send the whole list a confirmation email."""
    return bool(settings.MAILPOET_ONLY & {'everyone', email.lower()})


def _request(method, path, body=None):
    headers = {'X-Ishtar-Secret': settings.MAILPOET_SECRET}
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        headers['Content-Type'] = 'application/json'
    request = urllib.request.Request(f'{settings.MAILPOET_URL}/wp-json/ishtar/v1{path}', data=data, headers=headers, method=method)
    with urllib.request.urlopen(request, timeout=5) as response:
        return json.loads(response.read())


def push(subscriber, resubscribe=False):
    """Adds or updates one reader. Only resubscribe=True, a fresh signup, brings back someone who left."""
    if configured() and allowed(subscriber.email):
        _request('POST', '/subscriber', {
            'email': subscriber.email, 'sign': subscriber.sun_sign, 'resubscribe': resubscribe,
            'settings': 'https://ishtarinsights.com/unsubscribe.html#' + subscriber.unsubscribe_token})


def remove(email):
    if configured() and allowed(email):
        _request('POST', '/unsubscribe', {'email': email})


def members():
    """Everyone on the list. The whole reply is checked first: the sync deletes on the strength of it."""
    if not configured():
        return []
    reply = _request('GET', '/subscribers')
    found = [_member(item) for item in reply['members']]
    if len(found) != reply['total']:
        raise ValueError('MailPoet sent an incomplete list.')
    return found


def _member(item):
    left_at = datetime.fromisoformat(item['left_at']) if item['left_at'] else None
    if item['status'] not in STATUSES or (left_at and left_at.tzinfo is None):
        raise ValueError('MailPoet sent a list this code does not understand.')
    return Member(item['email'].lower(), item['sign'], item['status'], left_at, int(item['confirmations']))
