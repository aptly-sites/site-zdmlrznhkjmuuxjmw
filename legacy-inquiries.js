// These static forms use Spradley's existing owner-inquiry API. The board
// supplies its valid choices so stale or another property's labels never send.
for (const form of document.querySelectorAll('form[data-lead-form]')) {
  const button = form.querySelector('[type="submit"]');
  const status = form.querySelector('[role="status"]');
  const phone = form.elements.phone;
  const smsConsent = form.elements.smsConsent;
  const idleLabel = button.textContent;
  let ready = false;
  let sending = false;
  function announce(message, kind = '') {
    status.textContent = message;
    status.classList.toggle('error', kind === 'error');
    status.classList.toggle('success', kind === 'success');
  }
  function syncPhone() {
    const value = phone.value.trim();
    const valid = /^\+?[\d\s().-]{7,40}$/.test(value) && value.replace(/\D/g, '').length >= 7;
    phone.setCustomValidity(value && !valid ? 'Enter a valid phone number or leave it blank.' : '');
    smsConsent.disabled = !valid;
    if (!valid) smsConsent.checked = false;
  }
  phone.addEventListener('input', syncPhone);
  async function loadChoices() {
    ready = false;
    button.disabled = true;
    announce('Loading inquiry options…');
    try {
      const response = await fetch('/api/owner-lead-options', {signal: AbortSignal.timeout(9000)});
      const choices = await response.json();
      if (!response.ok || !choices?.ready || !choices.services?.length || !choices.propertyStatuses?.length) throw new Error();
      for (const [name, options] of [['goal', choices.services], ['propertyStatus', choices.propertyStatuses], ['propertyType', choices.propertyTypes || []]]) {
        const select = form.elements[name];
        const previous = select.value;
        select.replaceChildren(select.options[0], ...options.map(value => new Option(value, value)));
        if (options.includes(previous)) select.value = previous;
      }
      ready = true;
      button.disabled = false;
      announce('');
    } catch {
      announce('The form options couldn’t load. Your details are still here. ', 'error');
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'legacy-inquiry-retry';
      retry.textContent = 'Try again';
      retry.addEventListener('click', loadChoices, {once: true});
      status.append(retry);
    }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    syncPhone();
    if (!ready || sending || !form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    Object.assign(data, {
      termsAccepted: form.elements.termsAccepted.checked,
      smsConsent: !smsConsent.disabled && smsConsent.checked,
      formSource: form.dataset.formSource,
      pageTitle: document.title,
      pageUrl: location.origin + location.pathname
    });
    sending = true;
    button.disabled = true;
    button.textContent = 'Sending…';
    announce('');
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify(data)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.message || 'Please try again or call 254.742.7733.');
      if (!result?.message) throw new Error('Please try again or call 254.742.7733.');
      form.reset();
      syncPhone();
      announce(result.message, 'success');
    } catch (err) {
      announce(err instanceof TypeError || err instanceof SyntaxError ? 'Please try again or call 254.742.7733.' : err.message, 'error');
    } finally {
      sending = false;
      button.disabled = !ready;
      button.textContent = idleLabel;
    }
  });
  syncPhone();
  loadChoices();
}
