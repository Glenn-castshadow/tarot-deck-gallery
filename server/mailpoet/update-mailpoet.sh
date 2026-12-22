#!/bin/bash
# ishtar-news-update-mailpoet <version>: update MailPoet, run the add-on's self-check, and put the old
# version and database back if it fails. MailPoet never updates itself, because the add-on uses two of
# its internal parts. Sending is held and the site says "maintenance" while this runs, so nobody can
# unsubscribe into a database that is about to be put back.
# -E: a failure inside wpc() must reach the restore trap too.
set -Eeuo pipefail
umask 077
[[ "${1:-}" =~ ^[0-9]+\.[0-9]+(\.[0-9]+)?$ ]] || { echo 'usage: ishtar-news-update-mailpoet <version>'; exit 2; }
WEB=/var/www/news.ishtarinsights.com
STATE=/var/lib/ishtar-news
PLUGIN=$WEB/wp-content/plugins/mailpoet
wpc() { sudo -u ishtar-news env HOME="$STATE" wp --path="$WEB" "$@"; }
cd "$WEB"

exec 9>>"$STATE/mailpoet.lock"
flock -w 120 9 || { echo 'MailPoet is still sending. Try again later.'; exit 1; }

trap 'rm -f "$WEB/.maintenance"' EXIT
echo '<?php $upgrading = time();' > "$WEB/.maintenance"
chmod 644 "$WEB/.maintenance"

OLD=$(wpc plugin get mailpoet --field=version)
KEEP=$(mktemp -d /var/backups/ishtar-news/update-XXXXXX)
mariadb-dump --single-transaction ishtar_news > "$KEEP/db.sql"
tail -1 "$KEEP/db.sql" | grep -q 'Dump completed' || { echo 'The database could not be saved. Nothing was changed.'; exit 1; }
cp -a "$PLUGIN" "$KEEP/mailpoet"

restore() {
  trap - ERR
  rm -rf "$PLUGIN" && cp -a "$KEEP/mailpoet" "$PLUGIN" && mariadb ishtar_news < "$KEEP/db.sql"
  echo "Failed. MailPoet $OLD and its database are back; the copies stay in $KEEP."
  exit 1
}
trap restore ERR
wpc plugin install mailpoet --version="$1" --force --quiet
wpc ishtar check
trap - ERR
rm -rf "$KEEP"
echo "MailPoet $OLD -> $(wpc plugin get mailpoet --field=version), self-check passed"
