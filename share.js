/* Share buttons. The visitor's own share menu opens where the browser has one; elsewhere the text and link are
   copied. No social network scripts, and nothing is sent anywhere by the page itself. */
window.IshtarShare = (() => {
  'use strict';
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

  // path is a page on this site, empty for the current one; text is what goes in front of its link.
  const button = ({path, text = '', label = 'Share'}) =>
    `<button type="button" class="share-button" data-share="${esc(path)}" data-share-text="${esc(text)}">${esc(label)}</button>`;

  async function share(path, text) {
    const url = new URL(path || location.pathname, location.origin).href;
    if (navigator.share) {
      try { await navigator.share({title: text || document.title, text: text || undefined, url}); return ''; }
      catch (error) { if (error.name === 'AbortError') return ''; /* closed by the visitor; anything else: copy instead */ }
    }
    try { await navigator.clipboard.writeText(text ? `${text}\n${url}` : url); return 'Link copied'; }
    catch { window.prompt('Copy this link', url); return ''; }
  }

  // Announces "Link copied" to screen readers; the button shows it too.
  const status = document.createElement('p');
  status.className = 'sr-only';
  status.setAttribute('role', 'status');
  document.body.append(status);

  document.addEventListener('click', async event => {
    const trigger = event.target.closest('[data-share]');
    if (!trigger || trigger.dataset.shareLabel) return;
    const done = await share(trigger.dataset.share, trigger.dataset.shareText);
    if (!done) return;
    trigger.dataset.shareLabel = trigger.textContent;
    trigger.textContent = status.textContent = done;
    setTimeout(() => { trigger.textContent = trigger.dataset.shareLabel; delete trigger.dataset.shareLabel; status.textContent = ''; }, 2500);
  });
  // The look-up pages carry their button in the HTML, hidden until this script can make it work.
  document.querySelectorAll('[data-share][hidden]').forEach(el => { el.hidden = false; });
  return {button, share};
})();
