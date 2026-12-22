const test = require('node:test');
const {execFileSync, spawnSync} = require('node:child_process');
const path = require('node:path');

// The add-on is PHP, so its checks are too: tests/mailpoet-addon.php, with stand-ins for WordPress.
const noPhp = spawnSync('php', ['-v']).status !== 0 && 'php is not on this PC\'s PATH';
test('the MailPoet add-on passes its own checks', {skip: noPhp}, () => {
  execFileSync('php', [path.join(__dirname, 'mailpoet-addon.php')], {stdio: ['ignore', 'inherit', 'pipe']});
});
