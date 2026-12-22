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

add_filter('mailpoet_rendering_post_process', 'ishtar_fill_frame');
add_filter('mailpoet_sending_newsletter_render_after_pre_process', 'ishtar_name_text_half');
add_filter('mailpoet_newsletter_shortcode', 'ishtar_shortcode', 10, 6);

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
