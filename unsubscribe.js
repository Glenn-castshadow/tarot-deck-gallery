(() => {
  const token = location.hash.slice(1);
  const form = document.querySelector('#unsubscribe-form');
  const email = document.querySelector('#unsubscribe-email');
  const status = document.querySelector('#unsubscribe-status');
  const signForm = document.querySelector('#sign-form');
  const sign = document.querySelector('#sign-choice');
  const signStatus = document.querySelector('#sign-status');
  if (/^[A-Za-z0-9_-]{43}$/.test(token)) {
    signForm.hidden = false;
    document.querySelector('#sign-help').hidden = true;
    document.querySelector('#unsubscribe-email-row').hidden = true;
    email.required = false;
  }
  signForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = signForm.querySelector('button');
    const sunSign = sign.value === 'none' ? '' : sign.value;
    button.disabled = true;
    try {
      const response = await fetch('/api/newsletter/sign', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({token, sunSign}),
        signal: AbortSignal.timeout(15000)
      });
      if (response.ok) signStatus.textContent = sunSign ? `Saved. Your next issue will be for ${sign.selectedOptions[0].textContent}.` : 'Saved. Your next issue will not include a sign.';
      else if (response.status === 400) signStatus.textContent = 'This link no longer works. Use the link in your latest issue.';
      else throw Error();
    } catch { signStatus.textContent = 'We could not save that. Please try again shortly.'; }
    finally { button.disabled = false; }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      const response = await fetch('/api/newsletter/unsubscribe', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(email.required ? {email: email.value.trim()} : {token}),
        signal: AbortSignal.timeout(15000)
      });
      if (response.status === 400 && !email.required) {
        document.querySelector('#unsubscribe-email-row').hidden = false;
        email.required = true;
        signForm.hidden = true;
        status.textContent = 'This link no longer works. Enter your email address to leave.';
        return;
      }
      if (!response.ok) throw Error();
      try { localStorage.removeItem('arcana-newsletter-subscribed-v1'); } catch {}
      status.textContent = 'Your request is complete. Any matching signup has been removed.';
      form.hidden = true;
      signForm.hidden = true;
      signStatus.textContent = '';
    } catch { status.textContent = 'We could not complete your request. Please try again shortly.'; }
    finally { button.disabled = false; }
  });
})();
