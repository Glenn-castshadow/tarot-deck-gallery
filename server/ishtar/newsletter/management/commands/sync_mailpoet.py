from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from newsletter import mailpoet
from newsletter.models import Subscriber

GONE = {'unsubscribed', 'bounced'}


class Command(BaseCommand):
    help = 'Two-way reconcile of the subscriber table with the MailPoet list. Prints counts, never addresses.'

    def handle(self, **options):
        if not mailpoet.configured():
            self.stdout.write('MailPoet not configured; nothing to do.')
            return
        if not settings.MAILPOET_ONLY:
            self.stdout.write('MAILPOET_ONLY is empty; nobody is passed on.')
            return
        # ponytail: full diff each run, fine to a few thousand members.
        listed = {member.email: member for member in mailpoet.members()}
        rows = {row.email: row for row in Subscriber.objects.all()}
        if listed and not rows:
            raise CommandError('no subscribers in the database but %d on the list; '
                               'refusing to unsubscribe everyone' % len(listed))
        rows = {email: row for email, row in rows.items() if mailpoet.allowed(email)}
        listed = {email: member for email, member in listed.items() if mailpoet.allowed(email)}
        count = dict.fromkeys(('pushed', 'repaired', 'removed', 'deleted', 'waiting', 'failed'), 0)

        def attempt(name, call, *args, **kwargs):
            try:
                call(*args, **kwargs)
                count[name] += 1
            except Exception:
                count['failed'] += 1

        for email, row in rows.items():
            member = listed.get(email)
            if member is None:
                attempt('pushed', mailpoet.push, row)
            elif member.status in GONE:
                if member.left_at and member.left_at < row.consent_at:
                    # Signed up again after leaving, and the push that should have said so was lost.
                    attempt('repaired', mailpoet.push, row, resubscribe=True)
                else:
                    # consent_at again, so a signup made since this run began is not deleted.
                    count['deleted'] += bool(Subscriber.objects.filter(pk=row.pk, consent_at=row.consent_at).delete()[0])
            else:
                count['waiting'] += member.status == 'unconfirmed'
                if member.status == 'unconfirmed' and not member.confirmations:
                    attempt('repaired', mailpoet.push, row, resubscribe=True)
                elif member.sign != row.sun_sign:
                    attempt('repaired', mailpoet.push, row)
        for email, member in listed.items():
            if email not in rows and member.status not in GONE:
                attempt('removed', mailpoet.remove, email)
        self.stdout.write(' '.join(f'{name}={number}' for name, number in count.items()))
        if count['failed']:
            raise CommandError('%d MailPoet calls failed' % count['failed'])
