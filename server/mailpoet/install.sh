#!/bin/bash
# Builds news.ishtarinsights.com, the WordPress site that MailPoet runs in. Run as root on the VPS from a
# folder holding this file, ishtar-newsletter.php, home.html and update-mailpoet.sh. Safe to run again:
# it converges, and never replaces the database, wp-config.php or an existing password.
# Design: docs/superpowers/specs/2026-12-21-newsletter-mailpoet-design.md
set -euo pipefail
umask 022

HOST=news.ishtarinsights.com
WEB=/var/www/$HOST
STATE=/var/lib/ishtar-news
ME=ishtar-news
DB=ishtar_news
MAILPOET=5.48.0
SRC=$(cd "$(dirname "$0")" && pwd)
cd /
wpc() { sudo -u "$ME" env HOME="$STATE" php -d sendmail_path=/bin/false /usr/local/bin/wp --path="$WEB" "$@"; }

# put <file> <test>: writes a server-wide config file from stdin and tests it. A refused file is undone at
# once: left behind, it would take every site on this server down at the next restart.
put() {
  local file=$1 old=; shift
  if [ -e "$file" ]; then old=$(mktemp); cat "$file" > "$old"; fi
  cat > "$file"
  if ! "$@"; then
    if [ -n "$old" ]; then cat "$old" > "$file"; else rm -f "$file" "/etc/nginx/sites-enabled/${file##*/}"; fi
    echo "$file was refused and has been undone. Nothing was reloaded."
    exit 1
  fi
  if [ -n "$old" ]; then rm -f "$old"; fi
}
php_ok() { php-fpm8.3 -t; }
nginx_ok() { nginx -t -q; }
site_ok() { ln -sfn "$SITE" "/etc/nginx/sites-enabled/$HOST" && nginx -t -q; }

for f in ishtar-newsletter.php home.html update-mailpoet.sh; do [ -f "$SRC/$f" ] || { echo "missing $SRC/$f"; exit 1; }; done
php -l "$SRC/ishtar-newsletter.php" >/dev/null

# --- user and folders ---
id "$ME" >/dev/null 2>&1 || useradd --system --user-group --home-dir "$STATE" --shell /usr/sbin/nologin "$ME"
install -d -o "$ME" -g "$ME" -m 755 "$WEB"
install -d -o "$ME" -g "$ME" -m 750 "$STATE"
# The builder's ssh login writes issues; WordPress only reads them.
install -d -o root -g root -m 755 "$STATE/issues"
touch /var/log/ishtar-news.err "$STATE/mailpoet.lock"
chown "$ME:$ME" /var/log/ishtar-news.err "$STATE/mailpoet.lock" && chmod 640 /var/log/ishtar-news.err

# --- PHP pool of its own ---
put /etc/php/8.3/fpm/pool.d/ishtar-news.conf php_ok <<CONF
[$ME]
user = $ME
group = $ME
listen = /run/php/ishtar-news.sock
listen.owner = www-data
listen.group = www-data
listen.mode = 0660
pm = ondemand
pm.max_children = 3
pm.process_idle_timeout = 10s
pm.max_requests = 200
request_terminate_timeout = 60s
php_admin_value[memory_limit] = 256M
php_admin_value[open_basedir] = $WEB:$STATE:/tmp
; Mail leaves only through MailPoet's service. Anything else fails loudly instead of vanishing.
php_admin_value[sendmail_path] = /bin/false
php_admin_flag[display_errors] = off
php_admin_flag[log_errors] = on
php_admin_value[error_log] = /var/log/ishtar-news.err
CONF
systemctl reload php8.3-fpm

# --- database and wp-config.php, first run only ---
if [ ! -f "$WEB/wp-config.php" ]; then
  [ -f "$WEB/wp-load.php" ] || wpc core download --quiet
  PASS=$(openssl rand -hex 24)
  mariadb <<SQL
CREATE DATABASE IF NOT EXISTS $DB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$DB'@'localhost' IDENTIFIED BY '$PASS';
ALTER USER '$DB'@'localhost' IDENTIFIED BY '$PASS';
GRANT ALL PRIVILEGES ON $DB.* TO '$DB'@'localhost';
SQL
  NEW=$(mktemp)
  {
    printf "<?php\ndefine('DB_NAME', '%s');\ndefine('DB_USER', '%s');\ndefine('DB_PASSWORD', '%s');\n" "$DB" "$DB" "$PASS"
    printf "define('DB_HOST', 'localhost');\ndefine('DB_CHARSET', 'utf8mb4');\ndefine('DB_COLLATE', '');\n"
    for key in AUTH_KEY SECURE_AUTH_KEY LOGGED_IN_KEY NONCE_KEY AUTH_SALT SECURE_AUTH_SALT LOGGED_IN_SALT NONCE_SALT; do
      printf "define('%s', '%s');\n" "$key" "$(openssl rand -hex 32)"
    done
    cat <<'PHP'
define('DISALLOW_FILE_EDIT', true);
define('DISABLE_WP_CRON', true);
define('WP_AUTO_UPDATE_CORE', 'minor');
define('WP_MEMORY_LIMIT', '256M');
// The newsletter add-on. ISHTAR_SECRET must match MAILPOET_SECRET in /etc/ishtar-app.env.
PHP
    printf "define('ISHTAR_SECRET', '%s');\n" "$(openssl rand -hex 32)"
    cat <<'PHP'
define('ISHTAR_ADDRESS', '');
define('ISHTAR_TEST_EMAIL', '');
define('ISHTAR_TEST_SIGN', '');
$table_prefix = 'wp_';
if (!defined('ABSPATH')) define('ABSPATH', __DIR__ . '/');
require_once ABSPATH . 'wp-settings.php';
PHP
  } > "$NEW"
  install -o root -g "$ME" -m 640 "$NEW" "$WEB/wp-config.php"
  rm -f "$NEW"
fi

# --- WordPress ---
if ! wpc core is-installed 2>/dev/null; then
  # WordPress makes up the password and would print it; Glenn sets his own with ishtar-news-password.
  wpc core install --url="https://$HOST" --title='Ishtar Insights newsletter' --admin_user=glenn \
    --admin_email=newsletter@ishtarinsights.com --skip-email >/dev/null
  wpc post delete 1 2 --force --quiet
  wpc plugin delete akismet hello --quiet 2>/dev/null || true
fi
wpc option update blogdescription '' --quiet
for pair in blog_public=0 users_can_register=0 default_comment_status=closed default_ping_status=closed timezone_string=UTC; do
  wpc option update "${pair%%=*}" "${pair#*=}" --quiet
done
wpc rewrite structure '/%postname%/' --quiet

# --- the add-on (root-owned: nothing in WordPress edits it) and MailPoet ---
install -d -o root -g root -m 755 "$WEB/wp-content/mu-plugins"
install -o root -g root -m 644 "$SRC/ishtar-newsletter.php" "$WEB/wp-content/mu-plugins/ishtar-newsletter.php"
install -o root -g root -m 644 "$SRC/home.html" "$WEB/wp-content/mu-plugins/ishtar-home.html"
wpc plugin is-installed mailpoet || wpc plugin install mailpoet --version="$MAILPOET" --quiet
wpc plugin is-active mailpoet || wpc plugin activate mailpoet --quiet
wpc plugin auto-updates disable mailpoet --quiet 2>/dev/null || true
wpc ishtar setup

# --- nginx ---
put /etc/nginx/conf.d/ishtar-news-rate.conf nginx_ok <<'CONF'
limit_req_zone $binary_remote_addr zone=ishtar_news_login:1m rate=5r/m;
CONF
SITE=/etc/nginx/sites-available/$HOST
if [ ! -d "/etc/letsencrypt/live/$HOST" ]; then
  put "$SITE" site_ok <<CONF
server { listen 80; listen [::]:80; server_name $HOST; access_log off; root $STATE/issues; }
CONF
  systemctl reload nginx
  certbot certonly --nginx -d "$HOST" --non-interactive --quiet
fi
put "$SITE" site_ok <<CONF
# Written by server/mailpoet/install.sh. Change it there.
# No access log: MailPoet's confirm and unsubscribe links carry the reader's address.
server {
  listen 80;
  listen [::]:80;
  server_name $HOST;
  access_log off;
  return 301 https://$HOST\$request_uri;
}
server {
  listen 443 ssl;
  listen [::]:443 ssl;
  server_name $HOST;
  access_log off;
  error_log /var/log/nginx/error.log crit;
  ssl_certificate /etc/letsencrypt/live/$HOST/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/$HOST/privkey.pem;
  include /etc/letsencrypt/options-ssl-nginx.conf;
  ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

  root $WEB;
  index index.php;
  client_max_body_size 16m;
  add_header X-Robots-Tag "noindex" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header Referrer-Policy "strict-origin-when-cross-origin" always;

  location / { try_files \$uri \$uri/ /index.php?\$args; }

  # The main site's private interface, behind its own secret.
  location ^~ /wp-json/ishtar/ {
    include fastcgi_params;
    fastcgi_param SCRIPT_FILENAME $WEB/index.php;
    fastcgi_param SCRIPT_NAME /index.php;
    fastcgi_pass unix:/run/php/ishtar-news.sock;
  }
  location = /wp-login.php {
    limit_req zone=ishtar_news_login burst=5 nodelay;
    include snippets/fastcgi-php.conf;
    fastcgi_pass unix:/run/php/ishtar-news.sock;
  }
  location = /xmlrpc.php { deny all; }
  location ~ /\.(?!well-known) { deny all; }
  location ~* ^/wp-content/uploads/.*\.php\$ { deny all; }
  location ~ \.php\$ {
    include snippets/fastcgi-php.conf;
    fastcgi_pass unix:/run/php/ishtar-news.sock;
    fastcgi_read_timeout 60;
  }
}
CONF
systemctl reload nginx

# --- commands ---
install -o root -g root -m 755 "$SRC/update-mailpoet.sh" /usr/local/bin/ishtar-news-update-mailpoet

# Every minute. Without the add-on MailPoet would send the bare codes, so then it does not run at all.
cat > /usr/local/bin/ishtar-news-cron <<CRON
#!/bin/sh
exec flock -n $STATE/mailpoet.lock php -d sendmail_path=/bin/false -r 'require "\$argv[1]/wp-load.php"; if (!function_exists("ishtar_shortcode")) { fwrite(STDERR, "add-on missing: MailPoet not run\n"); exit(1); } require WP_PLUGIN_DIR . "/mailpoet/mailpoet-cron.php";' -- $WEB
CRON
cat > /usr/local/bin/ishtar-newsletter-draft <<DRAFT
#!/bin/sh
# Called over ssh by the Sunday job: ishtar-newsletter-draft 2026-12-28
set -eu
case "\${1:-}" in [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]) ;; *) echo 'usage: ishtar-newsletter-draft YYYY-MM-DD'; exit 2 ;; esac
cd $WEB
exec sudo -u $ME env HOME=$STATE php -d sendmail_path=/bin/false /usr/local/bin/wp --path=$WEB ishtar draft "\$1" --replace --test
DRAFT
cat > /usr/local/bin/ishtar-news-password <<PASSWD
#!/bin/bash
# Glenn sets his own WordPress password: ssh -t vps ishtar-news-password. It is never shown or stored.
set -euo pipefail
read -rsp 'New password for "glenn" (14 characters or more): ' one; echo
read -rsp 'Again: ' two; echo
[ "\$one" = "\$two" ] || { echo 'They do not match. Nothing was changed.'; exit 1; }
[ \${#one} -ge 14 ] || { echo 'Too short. Nothing was changed.'; exit 1; }
cd $WEB
printf '%s' "\$one" | sudo -u $ME env HOME=$STATE wp --path=$WEB eval 'wp_set_password(stream_get_contents(STDIN), get_user_by("login", "glenn")->ID);'
echo 'Password set. Sign in at https://$HOST/wp-admin'
PASSWD
cat > /usr/local/bin/ishtar-news-backup <<BACKUP
#!/bin/bash
# Nightly database dump, 14 kept. An unfinished dump is refused before it can push out an older one.
set -euo pipefail
umask 077
D=/var/backups/$ME
install -d -m 700 "\$D"
F="\$D/db-\$(date +%F).sql.gz"
mariadb-dump --single-transaction $DB | gzip > "\$F.part"
zcat "\$F.part" | tail -1 | grep -q 'Dump completed' || { rm -f "\$F.part"; echo 'Backup is incomplete' >&2; exit 1; }
mv "\$F.part" "\$F"
ls -1t "\$D"/db-*.sql.gz | tail -n +15 | xargs -r rm -f
echo "Backup OK: \$F (\$(stat -c %s "\$F") bytes)"
BACKUP
chmod 755 /usr/local/bin/ishtar-news-cron /usr/local/bin/ishtar-newsletter-draft /usr/local/bin/ishtar-news-password /usr/local/bin/ishtar-news-backup

cat > /etc/cron.d/ishtar-news <<CRON
* * * * * $ME /usr/local/bin/ishtar-news-cron >/dev/null 2>>/var/log/ishtar-news.err
*/5 * * * * $ME HOME=$STATE php -d sendmail_path=/bin/false /usr/local/bin/wp --path=$WEB cron event run --due-now --quiet >/dev/null 2>>/var/log/ishtar-news.err
35 3 * * * root /usr/local/bin/ishtar-news-backup >/dev/null
CRON
chmod 644 /etc/cron.d/ishtar-news

/usr/local/bin/ishtar-news-backup
echo "Installed: https://$HOST (WordPress $(wpc core version), MailPoet $(wpc plugin get mailpoet --field=version))"
