<?php
/**
 * Plugin Name: Ishtar Newsletter
 * Description: Fills MailPoet's weekly email with the issue ishtarinsights.com builds, and each reader's own sign.
 *
 * A must-use plugin: it lives in wp-content/mu-plugins and cannot be switched off by accident.
 * Design: docs/superpowers/specs/2026-12-21-newsletter-mailpoet-design.md. Checks: tests/mailpoet-addon.php.
 *
 * MailPoet's draft holds only a marker, [ishtar:issue_2026_12_28]. The shared part of the issue replaces it
 * once, when MailPoet renders the email; [ishtar:sign_...] inside it is answered for each reader. Anything
 * unexpected throws, because MailPoet then stops and tries again later instead of sending a broken email.
 */
declare(strict_types=1);
if (!defined('ABSPATH')) exit;

const ISHTAR_SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
const ISHTAR_SETTINGS_PAGE = 'https://ishtarinsights.com/unsubscribe.html';
const ISHTAR_SENDER = ['name' => 'Ishtar Insights', 'address' => 'newsletter@ishtarinsights.com'];
const ISHTAR_LIST = 'Ishtar Insights';
const ISHTAR_ISSUES = '/var/lib/ishtar-news/issues';
// wp-config.php holds ISHTAR_SECRET, ISHTAR_ADDRESS, ISHTAR_TEST_EMAIL and ISHTAR_TEST_SIGN.

add_filter('mailpoet_rendering_post_process', 'ishtar_fill_frame');
add_filter('mailpoet_sending_newsletter_render_after_pre_process', 'ishtar_name_text_half');
add_filter('mailpoet_newsletter_shortcode', 'ishtar_shortcode', 10, 6);
add_filter('mailpoet_manage_subscription_page_form_fields', 'ishtar_empty_manage_page');
add_action('rest_api_init', 'ishtar_routes');
add_action('template_redirect', 'ishtar_home');
add_action('template_redirect', 'ishtar_page', 99);
if (defined('WP_CLI') && WP_CLI) WP_CLI::add_command('ishtar', 'Ishtar_Command');

function ishtar_issue(string $week): array {
  $stored = get_option("ishtar_issue_$week");
  if (!is_array($stored) || empty($stored['issue'])) throw new RuntimeException("No issue is stored for $week.");
  return $stored['issue'];
}

/** The shared part of the issue replaces the marker's row. String positions, because a reading may hold $1 or \0. */
function ishtar_fill_frame(string $html): string {
  if (!preg_match('/\[ishtar:issue_(\d{4})_(\d\d)_(\d\d)\]/', $html, $found)) return $html;
  $issue = ishtar_issue("$found[1]-$found[2]-$found[3]");
  $at = strpos($html, $found[0]);
  $start = strrpos(substr($html, 0, $at), '<tr');
  $end = strpos($html, '</tr>', $at);
  if ($start === false || $end === false) throw new RuntimeException('The marker is not inside a table row.');
  return ishtar_lock_colours(substr($html, 0, $start))
    . '<tr><td style="padding:0;">' . $issue['frame'] . '</td></tr>'
    . ishtar_lock_colours(substr($html, $end + strlen('</tr>')));
}

/** A same-colour gradient over MailPoet's own backgrounds: Gmail and Outlook recolour one but not the other. */
function ishtar_lock_colours(string $html): string {
  return preg_replace('/background-color:\s*(#[0-9a-f]{6});?/i', 'background-color:$1;background-image:linear-gradient($1,$1);', $html);
}

/** The plain-text half is made from the HTML, so its code is renamed to ask for the plain reading. */
function ishtar_name_text_half(array $rendered): array {
  $rendered['text'] = str_replace('[ishtar:sign_', '[ishtar:signtext_', $rendered['text']);
  return $rendered;
}

function ishtar_section(array $issue, string $sign, string $half, string $settings): string {
  $section = $sign === '' ? ($issue['none'][$half] ?? '') : ($issue['signs'][$sign][$half] ?? '');
  if ($section === '') throw new RuntimeException("The issue for {$issue['week']} has no $half section for " . ($sign ?: 'readers with no sign') . '.');
  return str_replace('[ishtar:settings]', $half === 'html' ? esc_url($settings) : $settings, $section);
}

/** Who is this email for? Filterable so `wp ishtar check` can stand in one reader per sign. */
function ishtar_reader($subscriber): array {
  $fields = [];
  $id = is_object($subscriber) && method_exists($subscriber, 'getId') ? (int) $subscriber->getId() : 0;
  if ($id) {
    global $wpdb;
    $rows = $wpdb->get_results($wpdb->prepare(
      "SELECT f.name, v.value FROM {$wpdb->prefix}mailpoet_subscriber_custom_field v
       JOIN {$wpdb->prefix}mailpoet_custom_fields f ON f.id = v.custom_field_id
       WHERE v.subscriber_id = %d AND f.name IN ('sign', 'settings')", $id));
    // An unreadable database must not look like "no sign chosen".
    if ($wpdb->last_error) throw new RuntimeException('The reader\'s sign could not be read.');
    foreach ($rows as $row) $fields[$row->name] = (string) $row->value;
  }
  $sign = $fields['sign'] ?? '';
  return apply_filters('ishtar_reader', [
    'sign' => in_array($sign, ISHTAR_SIGNS, true) ? $sign : '',
    'settings' => ($fields['settings'] ?? '') ?: ISHTAR_SETTINGS_PAGE,
  ], $subscriber);
}

/** MailPoet asks this for every code it does not know, once per reader. */
function ishtar_shortcode($shortcode, $newsletter, $subscriber, $queue, $body, $arguments) {
  if (!str_starts_with($shortcode, '[ishtar:')) return $shortcode;
  $reader = ishtar_reader($subscriber);
  if ($shortcode === '[ishtar:settings]') return $reader['settings'];
  if (!preg_match('/^\[ishtar:sign(text)?_(\d{4})_(\d\d)_(\d\d)\]$/', $shortcode, $found)) throw new RuntimeException("$shortcode cannot be filled in.");
  return ishtar_section(ishtar_issue("$found[2]-$found[3]-$found[4]"), $reader['sign'], $found[1] ? 'text' : 'html', $reader['settings']);
}

/* ---- The draft ---- */

function ishtar_code(string $kind, string $week): string {
  return "[ishtar:{$kind}_" . str_replace('-', '_', $week) . ']';
}

/** The issue the builder pushed, or a RuntimeException saying what is wrong with it. */
function ishtar_validate_issue(string $dir, string $week, string $address): array {
  $date = DateTime::createFromFormat('!Y-m-d', $week);
  if (!$date || $date->format('Y-m-d') !== $week || $date->format('N') !== '1') throw new RuntimeException("$week is not a Monday.");
  if (trim($address) === '') throw new RuntimeException('No mailing address is set (ISHTAR_ADDRESS in wp-config.php).');
  if (!is_file("$dir/issue.json")) throw new RuntimeException("There is no issue in $dir.");
  $text = file_get_contents("$dir/issue.json");
  $sum = is_file("$dir/issue.json.sha256") ? trim(file_get_contents("$dir/issue.json.sha256")) : '';
  if (!hash_equals($sum, hash('sha256', $text))) throw new RuntimeException('The issue does not match its checksum. Push it again.');
  $issue = json_decode($text, true);
  if (($issue['week'] ?? '') !== $week) throw new RuntimeException('The issue is for ' . ($issue['week'] ?? 'no week') . ", not $week.");
  foreach (['subject', 'preview', 'frame'] as $part) {
    if (trim($issue[$part] ?? '') === '') throw new RuntimeException("The issue has no $part.");
  }
  if (substr_count($issue['frame'], ishtar_code('sign', $week)) !== 1) throw new RuntimeException('The issue has no single place for the sign.');
  foreach (['html', 'text'] as $half) {
    foreach (ISHTAR_SIGNS as $sign) {
      if (trim($issue['signs'][$sign][$half] ?? '') === '') throw new RuntimeException("The issue has no $half for $sign.");
    }
    if (trim($issue['none'][$half] ?? '') === '') throw new RuntimeException("The issue has no $half for readers with no sign.");
  }
  return $issue;
}

/** MailPoet's own body: the marker, then a real MailPoet footer, which its unsubscribe-link check insists on. */
function ishtar_draft_body(string $week, string $address): array {
  $dark = ['block' => ['backgroundColor' => '#160c20']];
  $link = fn($href, $label) => "<a href=\"$href\">$label</a>";
  $footer = "You are receiving this because you asked for the Ishtar Insights newsletter.<br />"
    . "One language model writes each issue from the week's computed sky, and a second one proofreads it.<br /><br />"
    . implode(' &nbsp;&middot;&nbsp; ', [
      $link('[link:subscription_unsubscribe_url]', 'Unsubscribe'),
      $link('[link:newsletter_view_in_browser_url]', 'View in your browser'),
      $link('[ishtar:settings]', 'Change your sign'),
      $link('https://ishtarinsights.com/newsletter-privacy.html', 'Privacy'),
    ]) . '<br /><br />' . esc_html($address);
  $column = ['type' => 'container', 'orientation' => 'vertical', 'styles' => $dark, 'blocks' => [
    ['type' => 'text', 'text' => ishtar_code('issue', $week)],
    ['type' => 'footer', 'text' => $footer, 'styles' => $dark + [
      'text' => ['fontColor' => '#a99bb3', 'fontFamily' => 'Arial', 'fontSize' => '12px', 'textAlign' => 'center'],
      'link' => ['fontColor' => '#e6b17e', 'textDecoration' => 'underline'],
    ]],
  ]];
  return [
    'content' => ['type' => 'container', 'orientation' => 'vertical', 'styles' => $dark, 'blocks' => [
      ['type' => 'container', 'orientation' => 'horizontal', 'styles' => $dark, 'blocks' => [$column]],
    ]],
    'globalStyles' => [
      'text' => ['fontColor' => '#e9dfee', 'fontFamily' => 'Arial', 'fontSize' => '16px'],
      'link' => ['fontColor' => '#e6b17e', 'textDecoration' => 'underline'],
      'wrapper' => ['backgroundColor' => '#160c20'],
      'body' => ['backgroundColor' => '#160c20'],
    ],
  ];
}

/** The id of the draft to overwrite, or null for a new one. Anything past a draft is never touched, in the trash or not. */
function ishtar_draft_to_replace($newsletter, bool $replace): ?int {
  if (!$newsletter) return null;
  if ($newsletter->getStatus() !== 'draft') throw new RuntimeException("This week's newsletter is already {$newsletter->getStatus()}. Nothing was changed.");
  if ($newsletter->getDeletedAt()) return null;
  if (!$replace) throw new RuntimeException('There is already a draft for this week. Use --replace to overwrite it.');
  return (int) $newsletter->getId();
}

/* ---- The list ---- */

function ishtar_allowed(?string $given, string $secret): bool {
  return $secret !== '' && hash_equals($secret, (string) $given);
}

/** The four expected fields and nothing else, or null. */
function ishtar_clean_subscriber($data): ?array {
  $clean = [];
  foreach (['email', 'sign', 'settings', 'resubscribe'] as $key) {
    if (!isset($data[$key])) return null;
    $clean[$key] = $data[$key];
  }
  $ok = is_string($clean['email']) && is_email($clean['email'])
    && ($clean['sign'] === '' || in_array($clean['sign'], ISHTAR_SIGNS, true))
    && is_string($clean['settings']) && preg_match('/^' . preg_quote(ISHTAR_SETTINGS_PAGE, '/') . '#[\w-]{43}$/D', $clean['settings'])
    && is_bool($clean['resubscribe']);
  return $ok ? $clean : null;
}

/** Adds or updates one reader and returns their status. Nobody joins, or joins again, without MailPoet's confirmation email. */
function ishtar_put_subscriber($api, int $list, array $data): string {
  $ids = array_column($api->getSubscriberFields(), 'id', 'name');
  if (!isset($ids['sign'], $ids['settings'])) throw new RuntimeException('The custom fields are missing. Run: wp ishtar setup');
  $email = $data['email'];
  $fields = [$ids['sign'] => $data['sign'], $ids['settings'] => $data['settings']];
  try {
    $who = $api->getSubscriber($email);
  } catch (\MailPoet\API\MP\v1\APIException $error) {
    if ($error->getCode() !== \MailPoet\API\MP\v1\APIException::SUBSCRIBER_NOT_EXISTS) throw $error;
    return $api->addSubscriber(['email' => $email] + $fields, [$list])['status'];
  }
  $api->updateSubscriber($email, $fields);
  $status = $who['status'];
  $onList = array_column($who['subscriptions'], 'status', 'segment_id')[$list] ?? null;
  $left = $status === 'unsubscribed' || $onList === 'unsubscribed' || !empty($who['deleted_at']);
  if ($left && !$data['resubscribe']) return 'unsubscribed';
  if (!$left && $onList) {
    if (in_array($status, ['subscribed', 'inactive'], true) || !$data['resubscribe']) return $status;
  }
  // MailPoet asks for a confirmation only from somebody it does not count as subscribed.
  if (in_array($status, ['subscribed', 'inactive'], true)) $api->unsubscribe($email);
  return $api->subscribeToList($email, $list)['status'];
}

/** Unsubscribes from everything: after leaving only the list, MailPoet would take somebody back without a confirmation. */
function ishtar_drop_subscriber($api, string $email): void {
  try {
    $api->unsubscribe($email);
  } catch (\MailPoet\API\MP\v1\APIException $error) {
    $gone = [\MailPoet\API\MP\v1\APIException::SUBSCRIBER_NOT_EXISTS, \MailPoet\API\MP\v1\APIException::SUBSCRIBER_ALREADY_UNSUBSCRIBED];
    if (!in_array($error->getCode(), $gone, true)) throw $error;
  }
}

/** One row of ishtar_members() as the main site reads it. */
function ishtar_member(object $row): array {
  $times = [];
  if ($row->status === 'unsubscribed') $times[] = $row->left_event;
  if ($row->list_status === 'unsubscribed') array_push($times, $row->left_event, $row->list_changed);
  if ($row->trashed) $times[] = $row->trashed;
  $times = array_filter($times);
  $left = $row->status === 'unsubscribed' || $row->list_status === 'unsubscribed' || $row->trashed;
  return [
    'email' => $row->email,
    'sign' => (string) $row->sign,
    'status' => $left ? 'unsubscribed' : $row->status,
    'left_at' => $times ? gmdate('c', (int) max($times)) : null,
    'confirmations' => (int) $row->confirmations,
  ];
}

function ishtar_members(int $list): array {
  global $wpdb;
  $m = $wpdb->prefix . 'mailpoet_';
  $rows = $wpdb->get_results($wpdb->prepare(
    "SELECT s.email, s.status, ss.status AS list_status, s.count_confirmations AS confirmations,
       UNIX_TIMESTAMP(ss.updated_at) AS list_changed, UNIX_TIMESTAMP(s.deleted_at) AS trashed,
       (SELECT UNIX_TIMESTAMP(MAX(u.created_at)) FROM {$m}statistics_unsubscribes u WHERE u.subscriber_id = s.id) AS left_event,
       (SELECT MAX(v.value) FROM {$m}subscriber_custom_field v JOIN {$m}custom_fields f ON f.id = v.custom_field_id
          WHERE v.subscriber_id = s.id AND f.name = 'sign') AS sign
     FROM {$m}subscriber_segment ss JOIN {$m}subscribers s ON s.id = ss.subscriber_id
     WHERE ss.segment_id = %d", $list));
  if ($wpdb->last_error) throw new RuntimeException('The list could not be read.');
  return array_map('ishtar_member', $rows);
}

function ishtar_list_id($api): int {
  $id = array_column($api->getLists(), 'id', 'name')[ISHTAR_LIST] ?? null;
  if (!$id) throw new RuntimeException('The list is missing. Run: wp ishtar setup');
  return (int) $id;
}

/** MailPoet's "manage subscription" page offers nothing: saving it without the list field would unsubscribe the reader. */
function ishtar_empty_manage_page($form): array {
  return [];
}

function ishtar_routes(): void {
  $route = function (string $method, string $path, callable $run) {
    register_rest_route('ishtar/v1', $path, [
      'methods' => $method,
      'permission_callback' => fn($request) => ishtar_allowed($request->get_header('X-Ishtar-Secret'), defined('ISHTAR_SECRET') ? ISHTAR_SECRET : ''),
      'callback' => function ($request) use ($run) {
        try {
          return $run($request, \MailPoet\API\API::MP('v1'));
        } catch (Throwable $error) {
          // The type and code only: MailPoet's messages can carry an address.
          error_log('ishtar-newsletter: ' . get_class($error) . ' ' . $error->getCode());
          return new WP_Error('ishtar_failed', 'MailPoet refused.', ['status' => 502]);
        }
      },
    ]);
  };
  $bad = fn() => new WP_Error('ishtar_bad_request', 'Malformed request.', ['status' => 400]);
  $route('POST', '/subscriber', function ($request, $api) use ($bad) {
    $data = ishtar_clean_subscriber($request->get_json_params());
    return $data ? ['status' => ishtar_put_subscriber($api, ishtar_list_id($api), $data)] : $bad();
  });
  $route('POST', '/unsubscribe', function ($request, $api) use ($bad) {
    $email = $request->get_json_params()['email'] ?? null;
    if (!is_string($email) || !is_email($email)) return $bad();
    ishtar_drop_subscriber($api, $email);
    return ['ok' => true];
  });
  $route('GET', '/subscribers', function ($request, $api) {
    $members = ishtar_members(ishtar_list_id($api));
    return ['total' => count($members), 'members' => $members];
  });
}

/* ---- The site itself ---- */

/** MailPoet's confirm, unsubscribe and view links are home page addresses with extra parameters, so those are left alone. */
function ishtar_shows_home(bool $front, array $query): bool {
  return $front && !preg_grep('/^(mailpoet|preview)/', array_keys($query));
}

function ishtar_home(): void {
  if (!ishtar_shows_home(is_front_page() || is_home(), $_GET)) return;
  header('Content-Type: text/html; charset=utf-8');
  readfile(__DIR__ . '/ishtar-home.html');
  exit;
}

/** MailPoet's confirm and unsubscribe pages, without the theme: no date, search or "Keep reading". */
function ishtar_page(): void {
  if (!is_singular('mailpoet_page')) return;
  // "Accidentally unsubscribed?" would lead to MailPoet's settings page, which ishtar_empty_manage_page empties.
  add_shortcode('mailpoet_manage', fn() => '<a href="https://ishtarinsights.com/">Join again on Ishtar Insights</a>');
  echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">';
  if (!current_theme_supports('title-tag')) echo '<title>' . esc_html(wp_get_document_title()) . '</title>';
  wp_head();
  echo '<style>
html, body { margin: 0; background: #160c20 !important; color: #e9dfee !important; }
body { font: 17px/1.7 Arial, Helvetica, sans-serif !important; }
main { max-width: 600px; min-height: 100vh; margin: 0 auto; background: #20152b; }
main > img { display: block; width: 100%; height: auto; }
main > div { padding: 30px 28px 40px; }
h1, h2, h3 { color: #fffaf4 !important; font-family: Georgia, serif !important; line-height: 1.2; }
h1 { margin: 0 0 18px; font-size: 30px; }
main a { color: #e6b17e !important; }
</style></head><body><main><img src="https://ishtarinsights.com/assets/newsletter/masthead.jpg" width="600" height="215" alt="Ishtar Insights"><div>';
  while (have_posts()) {
    the_post();
    echo '<h1>' . get_the_title() . '</h1>';
    the_content();
  }
  echo '</div></main>';
  wp_footer();
  echo '</body></html>';
  exit;
}

/* ---- Server commands ---- */

/** A class from inside MailPoet. Not a public interface: `wp ishtar check` is run before every MailPoet update. */
function ishtar_mailpoet(string $class) {
  return \MailPoet\DI\ContainerWrapper::getInstance()->get("MailPoet\\$class");
}

/** Saves the draft and the pieces it is filled from. */
function ishtar_save_draft(array $issue, string $address, ?int $id) {
  // MailPoet's setup wizard replaces the sender's name with the WordPress username. Test copies and confirmations use these.
  $settings = ishtar_mailpoet('Settings\SettingsController');
  foreach (['sender', 'reply_to'] as $key) $settings->set($key, ISHTAR_SENDER);
  $data = ['type' => 'standard', 'subject' => $issue['subject'], 'preheader' => $issue['preview'],
    'sender_name' => ISHTAR_SENDER['name'], 'sender_address' => ISHTAR_SENDER['address'],
    'reply_to_name' => ISHTAR_SENDER['name'], 'reply_to_address' => ISHTAR_SENDER['address'],
    'body' => json_encode(ishtar_draft_body($issue['week'], $address)),
    'segments' => [['id' => ishtar_list_id(\MailPoet\API\API::MP('v1'))]]];
  $newsletter = ishtar_mailpoet('Newsletter\NewsletterSaveController')->save($id ? $data + ['id' => $id] : $data);
  update_option("ishtar_issue_{$issue['week']}", ['newsletter_id' => (int) $newsletter->getId(), 'issue' => $issue], false);
  return $newsletter;
}

/** The email as one stand-in reader gets it, through the same steps MailPoet takes when it sends. */
function ishtar_as_sent($newsletter, array $reader): array {
  $rendered = ishtar_mailpoet('Newsletter\Renderer\Renderer')->render($newsletter);
  $rendered = apply_filters('mailpoet_sending_newsletter_render_after_pre_process', $rendered, $newsletter);
  $stand_in = fn() => $reader;
  add_filter('ishtar_reader', $stand_in);
  try {
    $fill = [\MailPoet\Cron\Workers\SendingQueue\Tasks\Shortcodes::class, 'process'];
    return [
      'html' => $fill($rendered['html'], null, $newsletter, null, null),
      'text' => $fill($rendered['text'], $rendered['html'], $newsletter, null, null, true),
    ];
  } finally {
    remove_filter('ishtar_reader', $stand_in);
  }
}

/** How the test copy is described to the sending service. MailPoet's container does not hand out MetaInfo. */
function ishtar_test_options(): array {
  return ['unsubscribe_url' => home_url(), 'meta' => (new \MailPoet\Mailer\MetaInfo())->getPreviewMetaInfo()];
}

/** The test addresses, separated by commas in wp-config.php; none at all if any of them is malformed. */
function ishtar_test_addresses(string $value): array {
  $list = array_map('trim', explode(',', $value));
  return count(array_filter($list, 'is_email')) === count($list) ? $list : [];
}

/** MailPoet's own unsubscribe link, not only the word. */
function ishtar_has_way_out(string $body): bool {
  return (bool) preg_match('/mailpoet_router\S*action=(confirm_)?unsubscribe/', $body);
}

class Ishtar_Command {
  /** Creates the list, the custom fields and MailPoet's settings. Safe to run again. */
  public function setup() {
    $api = \MailPoet\API\API::MP('v1');
    if (!in_array(ISHTAR_LIST, array_column($api->getLists(), 'name'), true)) $api->addList(['name' => ISHTAR_LIST]);
    $have = array_column($api->getSubscriberFields(), 'name');
    foreach (['sign' => 'Sign', 'settings' => 'Private link'] as $name => $label) {
      if (!in_array($name, $have, true)) $api->addSubscriberField(['name' => $name, 'type' => 'text', 'params' => ['label' => $label]]);
    }
    $settings = ishtar_mailpoet('Settings\SettingsController');
    foreach (['sender' => ISHTAR_SENDER, 'reply_to' => ISHTAR_SENDER, 'signup_confirmation.enabled' => '1', 'tracking.level' => 'basic',
      'mss_super_sending.enabled' => '', 'cron_trigger.method' => 'Linux Cron', 'analytics.enabled' => '',
      'collect_subscriber_timezones.enabled' => ''] as $key => $value) {
      $settings->set($key, $value);
    }
    WP_CLI::success('list, two custom fields and settings are in place');
  }

  /**
   * Makes the week's draft from the issue the builder pushed.
   *
   * ## OPTIONS
   *
   * <monday>
   * : The week, as YYYY-MM-DD.
   *
   * [--replace]
   * : Overwrite this week's draft if there is one.
   *
   * [--test]
   * : Send one copy to each test address.
   */
  public function draft($args, $flags) {
    try {
      [$week] = $args;
      $address = defined('ISHTAR_ADDRESS') ? ISHTAR_ADDRESS : '';
      $issue = ishtar_validate_issue(ISHTAR_ISSUES . "/$week", $week, $address);
      if (!empty($flags['test']) && !ishtar_test_addresses(defined('ISHTAR_TEST_EMAIL') ? ISHTAR_TEST_EMAIL : '')) throw new RuntimeException('No test address is set (ISHTAR_TEST_EMAIL in wp-config.php).');
      $stored = get_option("ishtar_issue_$week");
      $old = $stored ? ishtar_mailpoet('Newsletter\NewslettersRepository')->findOneById($stored['newsletter_id']) : null;
      $newsletter = ishtar_save_draft($issue, $address, ishtar_draft_to_replace($old, !empty($flags['replace'])));
      WP_CLI::log("draft {$newsletter->getId()} is ready for $week: {$issue['subject']}");
      if (!empty($flags['test'])) $this->send_test($newsletter);
    } catch (Throwable $error) {
      WP_CLI::error($this->plain($error));
    }
  }

  /** Renders a throwaway issue for all thirteen kinds of reader and checks every one. Run before updating MailPoet. */
  public function check() {
    $week = '2000-01-03';
    $newsletter = null;
    $problem = null;
    $reading = fn($who) => ['html' => "<table><tr><td>Reading for $who costs \$1 \\0 🌙</td></tr></table>", 'text' => "Reading for $who costs \$1 \\0 🌙"];
    $issue = ['week' => $week, 'subject' => 'Self-check', 'preview' => 'Self-check',
      'frame' => '<table><tr><td>Shared sky</td></tr><tr><td>' . ishtar_code('sign', $week) . '</td></tr></table>',
      'signs' => array_combine(ISHTAR_SIGNS, array_map($reading, ISHTAR_SIGNS)),
      'none' => ['html' => '<a href="[ishtar:settings]">Reading for nobody</a>', 'text' => 'Reading for nobody [ishtar:settings]']];
    try {
      ishtar_test_options();
      ishtar_mailpoet('Mailer\MailerFactory');
      $newsletter = ishtar_save_draft($issue, 'Self-check address', null);
      // A replaced draft keeps whatever sender it had, so the check replaces one with the wrong name.
      $newsletter->setSenderName('Somebody');
      ishtar_mailpoet('Newsletter\NewslettersRepository')->flush();
      $newsletter = ishtar_save_draft($issue, 'Self-check address', (int) $newsletter->getId());
      $sender = ishtar_mailpoet('Settings\SettingsController')->get('sender');
      foreach (["MailPoet's settings" => [$sender['name'] ?? '', $sender['address'] ?? ''], 'the draft' => [$newsletter->getSenderName(), $newsletter->getSenderAddress()]] as $where => $from) {
        if ($from !== array_values(ISHTAR_SENDER)) throw new RuntimeException("the sender in $where is not \"" . ISHTAR_SENDER['name'] . '".');
      }
      foreach ([...ISHTAR_SIGNS, ''] as $sign) {
        $link = ISHTAR_SETTINGS_PAGE . '#' . str_repeat('x', 43);
        foreach (ishtar_as_sent($newsletter, ['sign' => $sign, 'settings' => $link]) as $half => $body) {
          $who = $sign ?: 'nobody';
          $want = ['Shared sky', $sign ? "Reading for $who costs \$1 \\0 🌙" : 'Reading for nobody', $link, 'Unsubscribe', 'Self-check address'];
          foreach ($want as $text) if (!str_contains($body, $text)) throw new RuntimeException("$who, $half: \"$text\" is missing.");
          if (!ishtar_has_way_out($body)) throw new RuntimeException("$who, $half: the unsubscribe link is empty.");
          if (substr_count($body, 'Reading for') !== 1) throw new RuntimeException("$who, $half: more than one reading.");
          if (preg_match('/\[\w+:(?!\/\/)[^\]]*\]/', $body, $code)) throw new RuntimeException("$who, $half: $code[0] was not filled in.");
          if ($half === 'text' && preg_match('/<\/?(table|td|a)\b/i', $body)) throw new RuntimeException("$who, text: contains HTML.");
        }
      }
    } catch (Throwable $error) {
      $problem = $this->plain($error);
    }
    if ($newsletter) ishtar_mailpoet('Newsletter\NewsletterDeleteController')->bulkDelete([(int) $newsletter->getId()]);
    delete_option("ishtar_issue_$week");
    if ($problem) WP_CLI::error("check failed: $problem");
    WP_CLI::success('check passed: 13 readers, html and text');
  }

  private function send_test($newsletter): void {
    $sign = defined('ISHTAR_TEST_SIGN') && in_array(ISHTAR_TEST_SIGN, ISHTAR_SIGNS, true) ? ISHTAR_TEST_SIGN : '';
    $email = ['id' => $newsletter->getId(), 'subject' => 'Test: ' . $newsletter->getSubject(),
      'body' => ishtar_as_sent($newsletter, ['sign' => $sign, 'settings' => ISHTAR_SETTINGS_PAGE])];
    $refused = [];
    foreach (ishtar_test_addresses(ISHTAR_TEST_EMAIL) as $i => $to) {
      $result = ishtar_mailpoet('Mailer\MailerFactory')->getDefaultMailer()->send($email, $to, ishtar_test_options());
      if (empty($result['response'])) $refused[] = 'copy ' . ($i + 1) . ': ' . (isset($result['error']) ? $result['error']->getMessage() : 'no reason given');
      else WP_CLI::log('test copy ' . ($i + 1) . ' accepted' . ($sign ? " ($sign)" : ' (no sign)'));
    }
    if ($refused) throw new RuntimeException('The draft is saved, but a test copy was refused. ' . implode(' ', $refused));
  }

  /** An error message with any address taken out: this output is logged. */
  private function plain(Throwable $error): string {
    return preg_replace('/[^\s<>"\']+@[^\s<>"\']+/', '(address)', $error->getMessage());
  }
}
