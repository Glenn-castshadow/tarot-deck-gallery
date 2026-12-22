"""Public newsletter endpoints preserving the contract of the retired server/newsletter.py."""
import json
import logging
import re

from django.conf import settings
from django.core.exceptions import RequestDataTooBig
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from . import mailpoet
from .models import Subscriber

logger = logging.getLogger('newsletter')

EMAIL = re.compile(r"[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+\Z")
TOKEN = re.compile(r'[A-Za-z0-9_-]{43}')
MAX_BODY = 1024


def clean_email(value):
    if not isinstance(value, str):
        raise ValueError('Enter a valid email address.')
    value = value.strip().lower()
    if len(value) > 254 or not EMAIL.fullmatch(value) or len(value.split('@')[0]) > 64:
        raise ValueError('Enter a valid email address.')
    return value


def safely(call, *args, **kwargs):
    """MailPoet must never fail a signup; sync_mailpoet repairs whatever this drops."""
    try:
        call(*args, **kwargs)
    except Exception as error:
        # The exception type only: an error message can carry the address.
        logger.warning('mailpoet %s failed: %s', getattr(call, '__name__', 'call'), type(error).__name__)


def clean_sign(value):
    if value not in mailpoet.SIGNS:
        raise ValueError('Choose one of the twelve signs.')
    return value


def subscribe_email(email, sun_sign=''):
    """Idempotent; used by both the public endpoint and the account toggle."""
    # Signing up again is fresh consent: sync_mailpoet compares its time with when somebody left.
    row, _ = Subscriber.objects.update_or_create(email=email, defaults={
        'consent_at': timezone.now(),
        'consent_version': settings.NEWSLETTER_CONSENT_VERSION,
        'consent_text': settings.NEWSLETTER_CONSENT_TEXT,
        **({'sun_sign': sun_sign} if sun_sign else {}),
    })
    safely(mailpoet.push, row, resubscribe=True)


def unsubscribe_email(email):
    if Subscriber.objects.filter(email=email).delete()[0]:
        safely(mailpoet.remove, email)


def subscribe(data):
    if not isinstance(data, dict) or not {'email', 'consent', 'consentVersion'} <= set(data) <= {'email', 'consent', 'consentVersion', 'sunSign'}:
        raise ValueError('Please submit only an email, signup permission and an optional sign.')
    email = clean_email(data['email'])
    if data['consent'] is not True or data['consentVersion'] != settings.NEWSLETTER_CONSENT_VERSION:
        raise ValueError('Please check the newsletter permission box.')
    subscribe_email(email, clean_sign(data['sunSign']) if 'sunSign' in data else '')
    return {'ok': True}


def unsubscribe(data):
    if isinstance(data, dict) and set(data) == {'email'}:
        unsubscribe_email(clean_email(data['email']))
        return {'ok': True}
    if not isinstance(data, dict) or set(data) != {'token'} or not isinstance(data['token'], str) or not TOKEN.fullmatch(data['token']):
        raise ValueError('Use the full unsubscribe link provided with your email.')
    row = Subscriber.objects.filter(unsubscribe_token=data['token']).first()
    if row is None:
        raise ValueError('This link no longer works.')
    unsubscribe_email(row.email)
    return {'ok': True}


def change_sign(data):
    """The sign picker on the reader's private link. An unknown link is an error here: nothing was saved."""
    if not isinstance(data, dict) or set(data) != {'token', 'sunSign'} or not isinstance(data['token'], str):
        raise ValueError('Use the full link provided with your email.')
    sign = data['sunSign'] and clean_sign(data['sunSign'])
    row = Subscriber.objects.filter(unsubscribe_token=data['token']).first()
    if row is None or not isinstance(sign, str):
        raise ValueError('This link no longer works.')
    row.sun_sign = sign
    row.save(update_fields=['sun_sign'])
    safely(mailpoet.push, row)
    return {'ok': True}


def public(handler):
    @csrf_exempt
    @require_POST
    def view(request):
        # The Origin allowlist is the CSRF defence for these token-less public posts.
        if request.headers.get('Origin') not in settings.NEWSLETTER_ORIGINS:
            return JsonResponse({'error': 'Please use the form on Ishtar Insights.'}, status=403)
        if request.content_type != 'application/json':
            return JsonResponse({'error': 'JSON required.'}, status=415)
        # request.body raises here (before we ever see the bytes) once Content-Length
        # exceeds DATA_UPLOAD_MAX_MEMORY_SIZE, so the size guard has to wrap the access
        # itself rather than test its result -- and request.body must not be touched
        # again on this path, since a second access would just raise the same error.
        try:
            body = request.body
        except RequestDataTooBig:
            return JsonResponse({'error': 'Invalid request size.'}, status=413)
        if not body or len(body) > MAX_BODY:
            return JsonResponse({'error': 'Invalid request size.'}, status=413)
        try:
            return JsonResponse(handler(json.loads(body)))
        except (ValueError, UnicodeError):
            return JsonResponse({'error': 'Check your email and newsletter permission, then try again.'}, status=400)
    return view


subscribe_view = public(subscribe)
unsubscribe_view = public(unsubscribe)
change_sign_view = public(change_sign)
