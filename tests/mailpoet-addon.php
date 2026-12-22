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
function is_email($text) { return filter_var($text, FILTER_VALIDATE_EMAIL); }
function get_option($name, $default = false) { return $GLOBALS['options'][$name] ?? $default; }
function update_option($name, $value, $autoload = null) { $GLOBALS['options'][$name] = $value; return true; }
function esc_html($text) { return htmlspecialchars($text, ENT_QUOTES); }
function home_url() { return 'https://news.example.test'; }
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

// The issue file is checked before anything is touched.
$dir = sys_get_temp_dir() . '/ishtar-addon-' . getmypid();
mkdir($dir);
register_shutdown_function(function () use ($dir) { array_map('unlink', glob("$dir/*")); rmdir($dir); });
function put(string $dir, array $issue): void {
  $text = json_encode($issue);
  file_put_contents("$dir/issue.json", $text);
  file_put_contents("$dir/issue.json.sha256", hash('sha256', $text) . "\n");
}
$week = '2026-12-28'; $address = 'PO Box 1, Sometown';
put($dir, $issue);
check(ishtar_validate_issue($dir, $week, $address) === $issue, 'a whole issue passes');
throws(fn() => ishtar_validate_issue($dir, $week, ''), 'no mailing address', 'mailing address');
throws(fn() => ishtar_validate_issue($dir, '2026-12-29', $address), 'not a Monday', 'Monday');
throws(fn() => ishtar_validate_issue($dir, '../../etc', $address), 'not a date', 'Monday');
throws(fn() => ishtar_validate_issue($dir, '2027-01-04', $address), 'another week', '2026-12-28');
throws(fn() => ishtar_validate_issue("$dir/nowhere", $week, $address), 'no issue file', 'no issue');
file_put_contents("$dir/issue.json", ' ', FILE_APPEND);
throws(fn() => ishtar_validate_issue($dir, $week, $address), 'a changed file', 'checksum');
unlink("$dir/issue.json.sha256");
throws(fn() => ishtar_validate_issue($dir, $week, $address), 'no checksum', 'checksum');
foreach (['subject', 'preview', 'frame'] as $part) {
  $bad = $issue; $bad[$part] = ' '; put($dir, $bad);
  throws(fn() => ishtar_validate_issue($dir, $week, $address), "an empty $part", $part);
}
foreach (['html', 'text'] as $half) {
  $bad = $issue; unset($bad['signs']['gemini'][$half]); put($dir, $bad);
  throws(fn() => ishtar_validate_issue($dir, $week, $address), "gemini has no $half", 'gemini');
  $bad = $issue; $bad['none'][$half] = ''; put($dir, $bad);
  throws(fn() => ishtar_validate_issue($dir, $week, $address), "no-sign section has no $half", 'no sign');
}
$bad = $issue; $bad['frame'] = '<table></table>'; put($dir, $bad);
throws(fn() => ishtar_validate_issue($dir, $week, $address), 'a frame with no place for the sign', 'place for the sign');

// The draft's own body: the marker, then MailPoet's footer.
$body = ishtar_draft_body($week, 'PO Box 1 <x>');
$all = json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
check(substr_count($all, '[ishtar:issue_2026_12_28]') === 1, 'one marker');
foreach (['[link:subscription_unsubscribe_url]', '[link:newsletter_view_in_browser_url]', '[ishtar:settings]',
  'https://ishtarinsights.com/newsletter-privacy.html', 'PO Box 1 &lt;x&gt;', 'One language model writes each issue'] as $needed) {
  check(str_contains($all, $needed), "the footer has $needed");
}
$blocks = $body['content']['blocks'][0]['blocks'][0]['blocks'];
check([$blocks[0]['type'], $blocks[0]['text'], $blocks[1]['type']] === ['text', '[ishtar:issue_2026_12_28]', 'footer'], 'marker alone in its block, footer after it');
check(isset($blocks[1]['styles']['text']['fontSize'], $blocks[1]['styles']['block']['backgroundColor']), 'the footer has the styles MailPoet insists on');

// Which newsletter a draft may overwrite.
class FakeNewsletter {
  function __construct(private string $status, private bool $trashed = false) {}
  function getId() { return 7; }
  function getStatus() { return $this->status; }
  function getDeletedAt() { return $this->trashed ? new DateTime() : null; }
}
check(ishtar_draft_to_replace(null, false) === null, 'nothing yet: a new draft');
check(ishtar_draft_to_replace(new FakeNewsletter('draft'), true) === 7, '--replace overwrites a draft');
check(ishtar_draft_to_replace(new FakeNewsletter('draft', true), false) === null, 'a draft in the trash is left there');
throws(fn() => ishtar_draft_to_replace(new FakeNewsletter('draft'), false), 'a draft needs --replace', '--replace');
foreach (['sent', 'sending', 'scheduled'] as $status) {
  throws(fn() => ishtar_draft_to_replace(new FakeNewsletter($status), true), "$status is never touched", $status);
  throws(fn() => ishtar_draft_to_replace(new FakeNewsletter($status, true), true), "$status in the trash still counts as $status", $status);
}

// The subscriber interface, over MailPoet's public API.
class FakeApiException extends Exception { const SUBSCRIBER_NOT_EXISTS = 4; const SUBSCRIBER_ALREADY_UNSUBSCRIBED = 24; }
class_alias('FakeApiException', 'MailPoet\API\MP\v1\APIException');
class FakeApi {
  public array $calls = [];
  function __construct(public ?array $who, public ?Exception $fail = null) {}
  function getSubscriberFields() { return [['id' => 'email', 'name' => 'Email'], ['id' => 'cf_3', 'name' => 'sign'], ['id' => 'cf_4', 'name' => 'settings']]; }
  function getSubscriber($email) { if (!$this->who) throw new FakeApiException('none', 4); return $this->who; }
  function addSubscriber($data, $lists) { $this->calls[] = ['add', $data, $lists]; return $this->who = ['status' => 'unconfirmed']; }
  function updateSubscriber($email, $data) { $this->calls[] = ['update', $data]; return $this->who; }
  function subscribeToList($email, $list) { $this->calls[] = ['subscribe', $list]; return $this->who = ['status' => 'unconfirmed']; }
  function unsubscribe($email) { $this->calls[] = ['unsubscribe']; if ($this->fail) throw $this->fail; return $this->who = ['status' => 'unsubscribed']; }
}
$person = fn(string $status, ?string $list, $deleted = null) => ['status' => $status, 'deleted_at' => $deleted, 'subscriptions' => $list ? [['segment_id' => '9', 'status' => $list]] : []];
$data = fn(bool $again) => ['email' => 'a@example.test', 'sign' => 'leo', 'settings' => $s, 'resubscribe' => $again];
$fields = ['cf_3' => 'leo', 'cf_4' => $s];
$put = function (?array $who, bool $again) use ($data) { $api = new FakeApi($who); return [ishtar_put_subscriber($api, 9, $data($again)), $api->calls]; };
$update = ['update', $fields];
check($put(null, false) === ['unconfirmed', [['add', ['email' => 'a@example.test'] + $fields, [9]]]], 'a new address joins the list with its sign and link');
foreach (['subscribed', 'inactive'] as $status) check($put($person($status, 'subscribed'), true) === [$status, [$update]], "$status on the list: only the sign changes");
check($put($person('unconfirmed', 'subscribed'), false) === ['unconfirmed', [$update]], 'waiting: a sign change sends nothing');
check($put($person('unconfirmed', 'subscribed'), true) === ['unconfirmed', [$update, ['subscribe', 9]]], 'waiting: asking again sends the confirmation again');
check($put($person('unsubscribed', 'unsubscribed'), false) === ['unsubscribed', [$update]], 'someone who left is not added back');
check($put($person('unsubscribed', 'unsubscribed'), true) === ['unconfirmed', [$update, ['subscribe', 9]]], 'a fresh signup is, and must confirm');
check($put($person('subscribed', 'unsubscribed'), false) === ['unsubscribed', [$update]], 'leaving only the list counts as leaving');
check($put($person('subscribed', 'unsubscribed'), true) === ['unconfirmed', [$update, ['unsubscribe'], ['subscribe', 9]]], 'and joining again still needs a confirmation');
check($put($person('subscribed', 'subscribed', '2026-01-01 00:00:00'), false) === ['unsubscribed', [$update]], 'someone in MailPoet\'s trash counts as gone');
check($put($person('unconfirmed', null), false) === ['unconfirmed', [$update, ['subscribe', 9]]], 'known to MailPoet but never on the list: added');
check($put($person('subscribed', null), false) === ['unconfirmed', [$update, ['unsubscribe'], ['subscribe', 9]]], 'and asked to confirm even then');
check($put($person('bounced', 'subscribed'), false) === ['bounced', [$update]], 'a bounced address is not written to again by itself');
$noFields = new class(null) extends FakeApi { function getSubscriberFields() { return []; } };
throws(fn() => ishtar_put_subscriber($noFields, 9, $data(false)), 'without the custom fields nothing is added', 'setup');
foreach ([null, new FakeApiException('', 4), new FakeApiException('', 24)] as $fail) {
  $api = new FakeApi($person('subscribed', 'subscribed'), $fail); ishtar_drop_subscriber($api, 'a@example.test');
  check($api->calls === [['unsubscribe']], 'unsubscribing somebody unknown or already gone is fine');
}
try { ishtar_drop_subscriber(new FakeApi(null, new FakeApiException('db', 13)), 'a@example.test'); check(false, 'a real failure is reported'); } catch (FakeApiException $error) { check($error->getCode() === 13, 'a real failure is reported'); }

// One row of the list, as the main site reads it.
$row = fn(array $change = []) => (object) ($change + ['email' => 'a@example.test', 'sign' => 'leo', 'status' => 'subscribed', 'list_status' => 'subscribed',
  'confirmations' => '1', 'left_event' => null, 'list_changed' => '1700000000', 'trashed' => null]);
check(ishtar_member($row()) === ['email' => 'a@example.test', 'sign' => 'leo', 'status' => 'subscribed', 'left_at' => null, 'confirmations' => 1], 'a reader');
check(ishtar_member($row(['sign' => null, 'status' => 'inactive']))['sign'] === '', 'no sign');
check(ishtar_member($row(['left_event' => '1600000000']))['left_at'] === null, 'an old departure means nothing once they are back');
$left = ishtar_member($row(['list_status' => 'unsubscribed', 'left_event' => '1600000000']));
check([$left['status'], $left['left_at']] === ['unsubscribed', '2023-11-14T22:13:20+00:00'], 'left the list: the later time counts');
$left = ishtar_member($row(['status' => 'unsubscribed', 'left_event' => '1700000001']));
check([$left['status'], $left['left_at']] === ['unsubscribed', '2023-11-14T22:13:21+00:00'], 'left everything');
$left = ishtar_member($row(['trashed' => '1700000005']));
check([$left['status'], $left['left_at']] === ['unsubscribed', '2023-11-14T22:13:25+00:00'], 'trashed');
check(ishtar_member($row(['status' => 'bounced']))['status'] === 'bounced', 'bounced');

// The door.
check(ishtar_allowed('key', 'key') && !ishtar_allowed('kex', 'key') && !ishtar_allowed('', 'key') && !ishtar_allowed(null, 'key'), 'only the secret opens it');
check(!ishtar_allowed('', '') && !ishtar_allowed(null, ''), 'with no secret set it stays shut');
$token = str_repeat('aB3_-', 8) . 'xyz';
$ok = ['email' => 'a@example.test', 'sign' => '', 'settings' => ISHTAR_SETTINGS_PAGE . "#$token", 'resubscribe' => false];
check(ishtar_clean_subscriber($ok) === $ok, 'a well-formed request');
foreach ([['email' => 'nonsense'], ['sign' => 'ophiuchus'], ['settings' => "https://evil.test/#$token"], ['settings' => ISHTAR_SETTINGS_PAGE . '#"><script>'], ['resubscribe' => 'yes'], ['email' => ['a']]] as $wrong) {
  check(ishtar_clean_subscriber($wrong + $ok) === null, 'refused: ' . json_encode($wrong));
}
check(ishtar_clean_subscriber(['email' => 'a@example.test']) === null, 'refused: fields missing');

// MailPoet's own "manage subscription" page offers nothing: saving it without the list field unsubscribes people.
check(ishtar_empty_manage_page([['id' => 'status'], ['id' => 'submit']]) === [], 'no form, no Save button');

// The news site's own home page, which must never swallow MailPoet's links: they are home page addresses too.
check(ishtar_shows_home(true, []) && ishtar_shows_home(true, ['utm_source' => 'x']), 'the home page is ours');
check(!ishtar_shows_home(false, []), 'other addresses are not');
foreach (['mailpoet_router', 'mailpoet_page', 'mailpoet_form_iframe', 'preview'] as $key) check(!ishtar_shows_home(true, [$key => '']), "a link with $key goes to WordPress");
check(is_file(dirname(__DIR__) . '/server/mailpoet/home.html'), 'there is a home page to show');

// MailPoet's container refuses to hand out MetaInfo (5.48.0), so the test copy must not ask it to.
eval('namespace MailPoet\DI; class ContainerWrapper { static function getInstance() { return new self; } function get($name) { throw new \Exception("$name has been removed or inlined"); } }');
eval('namespace MailPoet\Mailer; class MetaInfo { function getPreviewMetaInfo() { return ["email_type" => "preview"]; } }');
check(ishtar_test_options()['meta'] === ['email_type' => 'preview'], 'the test copy can be described to the sending service');

// Who gets the test copy.
check(ishtar_test_addresses('a@example.test') === ['a@example.test'], 'one test address');
check(ishtar_test_addresses('a@example.test, b@example.test') === ['a@example.test', 'b@example.test'], 'two test addresses');
foreach (['', 'nonsense', 'a@example.test, nonsense', 'a@example.test,'] as $wrong) check(ishtar_test_addresses($wrong) === [], "no test copy at all for: $wrong");

check(ishtar_has_way_out('<a href="https://n.test/?mailpoet_router&amp;endpoint=subscription&amp;action=confirm_unsubscribe&amp;data=x">Unsubscribe</a>'), 'a working unsubscribe link');
check(ishtar_has_way_out('Unsubscribe https://n.test/?mailpoet_router&endpoint=subscription&action=unsubscribe&data=x'), 'and in the plain half');
check(!ishtar_has_way_out('<a href="">Unsubscribe</a>') && !ishtar_has_way_out('Unsubscribe'), 'the word alone is not a way out');

echo "$count checks passed\n";
