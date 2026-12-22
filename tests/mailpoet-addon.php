<?php
// Checks for server/mailpoet/ishtar-newsletter.php, with stand-ins for the WordPress functions it uses.
// Run: php tests/mailpoet-addon.php
declare(strict_types=1);
error_reporting(E_ALL);
set_error_handler(function ($no, $message, $file, $line) { throw new ErrorException($message, 0, $no, $file, $line); });
const ABSPATH = '/';

$options = [];
$filters = [];
function add_filter($name, $callback, $priority = 10, $args = 1) { $GLOBALS['filters'][$name] = [$callback, $args]; }
function add_action($name, $callback, $priority = 10, $args = 1) { add_filter($name, $callback, $priority, $args); }
function apply_filters($name, $value, ...$rest) { return isset($GLOBALS['stand_in'][$name]) ? $GLOBALS['stand_in'][$name]($value, ...$rest) : $value; }
function get_option($name, $default = false) { return $GLOBALS['options'][$name] ?? $default; }
function update_option($name, $value, $autoload = null) { $GLOBALS['options'][$name] = $value; return true; }
function esc_url($url) { return htmlspecialchars($url, ENT_QUOTES); }

$count = 0;
function check(bool $ok, string $what): void {
  $GLOBALS['count']++;
  if (!$ok) { fwrite(STDERR, "FAILED: $what\n"); exit(1); }
}
function throws(callable $run, string $what, string $message = ''): void {
  try { $run(); } catch (RuntimeException $error) {
    check($message === '' || str_contains($error->getMessage(), $message), "$what (said: {$error->getMessage()})");
    return;
  }
  check(false, $what);
}

require dirname(__DIR__) . '/server/mailpoet/ishtar-newsletter.php';

const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
function make_issue(): array {
  $signs = [];
  foreach (SIGNS as $sign) $signs[$sign] = ['html' => "<table><tr><td>$sign reading</td></tr></table>", 'text' => "$sign reading"];
  $signs['leo'] = ['html' => '<table><tr><td>Costs $1 \0 and a 🌙</td></tr></table>', 'text' => 'Costs $1 \0 and a 🌙'];
  return ['week' => '2026-12-28', 'subject' => 'A quiet week', 'preview' => 'A waning Moon.',
    'frame' => '<table><tr><td>The sky costs $1 \0 🌙</td></tr><tr><td>[ishtar:sign_2026_12_28]</td></tr></table>',
    'signs' => $signs,
    'none' => ['html' => '<a href="[ishtar:settings]">Choose your sign</a>', 'text' => 'Choose your sign: [ishtar:settings]']];
}
$issue = make_issue();
$options['ishtar_issue_2026-12-28'] = ['newsletter_id' => 7, 'issue' => $issue];
$s = 'https://ishtarinsights.com/unsubscribe.html#abc';

// The frame goes in, and everything MailPoet added stays.
$html = '<table><tr><td>logo above</td></tr><tr><td class="mailpoet_text">[ishtar:issue_2026_12_28]</td></tr><tr><td style="background-color:#160c20;">MailPoet logo</td></tr></table>';
$out = ishtar_fill_frame($html);
check(str_contains($out, 'MailPoet logo') && str_contains($out, 'logo above'), 'everything MailPoet added stays');
check(!str_contains($out, 'ishtar:issue_') && !str_contains($out, 'mailpoet_text'), 'the marker and its padded cell are gone');
check(substr_count($out, '[ishtar:sign_2026_12_28]') === 1, 'the sign code waits for the reader');
check(str_contains($out, 'The sky costs $1 \0 🌙'), 'the frame arrives letter for letter');
check(str_contains($out, 'background-color:#160c20;background-image:linear-gradient(#160c20,#160c20);'), 'MailPoet\'s own dark cells are locked against dark-mode recolouring');
check(substr_count($out, '<tr') === substr_count($out, '</tr>'), 'the rows still pair up');
check(ishtar_fill_frame('<p style="background-color:#160c20;">another email</p>') === '<p style="background-color:#160c20;">another email</p>', 'other emails are untouched');
throws(fn() => ishtar_fill_frame(str_replace('12_28', '01_04', $html)), 'an issue that is not stored stops the send', '2026-01-04');

// One reader, one sign.
check(ishtar_section($issue, 'leo', 'text', $s) === 'Costs $1 \0 and a 🌙', 'text arrives letter for letter');
check(!str_contains(ishtar_section($issue, 'leo', 'html', $s), 'aries reading'), 'only the reader\'s own sign');
check(ishtar_section($issue, '', 'html', $s) === '<a href="' . $s . '">Choose your sign</a>', 'no sign: the invitation, with the private link');
check(ishtar_section($issue, '', 'text', $s) === "Choose your sign: $s", 'no sign, plain half');
$without = $issue; unset($without['signs']['leo']);
throws(fn() => ishtar_section($without, 'leo', 'html', $s), 'a missing section stops the send', 'leo');

// MailPoet's per-reader filter.
$readers = ['ann' => ['sign' => 'aries', 'settings' => $s], 'bo' => ['sign' => '', 'settings' => $s]];
$stand_in['ishtar_reader'] = fn($reader, $subscriber) => is_string($subscriber) ? $readers[$subscriber] : $reader;
$ask = fn($code, $who) => ishtar_shortcode($code, null, $who, null, '', []);
check($ask('[ishtar:sign_2026_12_28]', 'ann') === '<table><tr><td>aries reading</td></tr></table>', 'HTML half');
check($ask('[ishtar:signtext_2026_12_28]', 'ann') === 'aries reading', 'plain half');
check(str_contains($ask('[ishtar:sign_2026_12_28]', 'bo'), 'Choose your sign'), 'a reader with no sign');
check($ask('[ishtar:settings]', 'ann') === $s, 'the private link');
check($ask('[ishtar:settings]', null) === 'https://ishtarinsights.com/unsubscribe.html', 'no reader, no private link');
check(str_contains($ask('[ishtar:sign_2026_12_28]', null), 'Choose your sign'), 'a public copy shows the invitation, never somebody\'s sign');
throws(fn() => $ask('[ishtar:issue_2026_12_28]', 'ann'), 'an unfilled marker stops the send');
throws(fn() => $ask('[ishtar:typo]', 'ann'), 'an unknown code of ours stops the send');
check($ask('[other:thing]', 'ann') === '[other:thing]', 'other codes pass through');
check(ishtar_name_text_half(['html' => '[ishtar:sign_2026_12_28]', 'text' => 'a [ishtar:sign_2026_12_28] b'])
  === ['html' => '[ishtar:sign_2026_12_28]', 'text' => 'a [ishtar:signtext_2026_12_28] b'], 'the plain half asks for plain text');
check($filters['mailpoet_newsletter_shortcode'] === ['ishtar_shortcode', 6] && $filters['mailpoet_rendering_post_process'][0] === 'ishtar_fill_frame'
  && $filters['mailpoet_sending_newsletter_render_after_pre_process'][0] === 'ishtar_name_text_half', 'all three are hooked up');

echo "$count checks passed\n";
