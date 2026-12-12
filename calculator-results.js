(() => {
  const script = document.currentScript;
  const slug = script?.dataset.calculatorSlug;
  if (!slug) return;

  const selector = '.calculator-inputs';
  const resultsBox = '.calculator-results';
  const updateSelector = '.calculator-inputs button[type="button"]';
  const errorText = 'We couldn’t confirm the email was sent. Your details are still here, so you can try again.';
  const trim = element => element?.textContent.trim() || '';
  let lastApplied, ready = false, inFlight = false, pendingRequest, lastSent;
  const finalAttempts = new Map();

  const widget = document.createElement('details');
  widget.className = 'calculator-email-results';
  widget.innerHTML = '<summary>Email me these results</summary>' +
    '<form class="native-lead-form calculator-email-form" aria-describedby="calculator-email-help">' +
      '<p id="calculator-email-help">Get a copy of this estimate by email. We’ll also share your details with the Spradley Properties team.</p>' +
      '<div class="contact-form-grid">' +
        '<label><span>First name *</span><input autocomplete="given-name" name="firstName" maxlength="70" required></label>' +
        '<label><span>Last name *</span><input autocomplete="family-name" name="lastName" maxlength="70" required></label>' +
        '<label class="contact-field-wide"><span>Email *</span><input autocomplete="email" name="email" type="email" maxlength="180" required></label>' +
        '<label class="contact-field-wide"><span>Rental property address *</span><input autocomplete="street-address" name="resultAddress" maxlength="280" placeholder="Street address, city, state, ZIP" required></label>' +
        '<label><span>How can we help? *</span><select name="goal" required><option value="">Select a service</option></select></label>' +
        '<label><span>Property status *</span><select name="propertyStatus" required><option value="">Select property status</option></select></label>' +
      '</div>' +
      '<label class="contact-honeypot" aria-hidden="true">Leave blank<input name="website" tabindex="-1" autocomplete="off"></label>' +
      '<label class="contact-consent"><input name="termsAccepted" type="checkbox" required><span>I accept Spradley Properties’ <a href="/sms-text-messaging-tos/" target="_blank" rel="noreferrer">Terms of Service</a> and <a href="/privacy-policy/" target="_blank" rel="noreferrer">Privacy Policy</a>.</span></label>' +
      '<button class="button red" type="submit" disabled>Send my results</button>' +
      '<p class="contact-form-status" role="status" aria-live="polite" aria-atomic="true">Checking email availability…</p>' +
    '</form>';
  const form = widget.querySelector('form');
  const status = form.querySelector('[role="status"]');
  const submit = form.querySelector('button[type="submit"]');

  function mount() {
    const next = document.querySelector('.calculator-next');
    if (!next || next.parentNode !== document.querySelector('section.calculator-section')) return;
    if (widget.parentNode !== next.parentNode || widget.nextElementSibling !== next) next.before(widget);
  }
  function setStatus(message, kind) {
    status.className = 'contact-form-status' + (kind ? ' ' + kind : '');
    status.textContent = message;
  }
  function assumptions(inputForm) {
    return [...inputForm.querySelectorAll('.calculator-field')].flatMap(row => {
      const input = row.querySelector('input');
      const label = trim(row.querySelector('span'));
      if (!label || !input || !input.value.trim()) return [];
      const prefix = input.previousElementSibling?.matches('b') ? trim(input.previousElementSibling) : '';
      const suffix = input.nextElementSibling?.matches('b') ? trim(input.nextElementSibling) : '';
      const raw = input.value.trim();
      return [{label, value: prefix + raw + (suffix && suffix !== '%' ? ' ' : '') + suffix}];
    });
  }
  function signature() {
    const inputForm = document.querySelector(selector);
    return inputForm && JSON.stringify(assumptions(inputForm));
  }
  function readEstimate() {
    const inputForm = document.querySelector(selector);
    const output = document.querySelector(resultsBox);
    if (!inputForm || !output) throw new Error('Apply your estimate before sending a copy.');
    if (!inputForm.checkValidity() || output.querySelector('.calculator-errors')) {
      throw new Error('Please review your calculator inputs and update the estimate first.');
    }
    if (signature() !== lastApplied) throw new Error('Your assumptions have changed. Select Update estimate before emailing the results.');
    const inputs = assumptions(inputForm);
    const results = [...output.querySelectorAll('.calculator-result-head, .calculator-summary-grid > div')].flatMap(row => {
      const label = trim(row.querySelector('p, span'));
      const value = [trim(row.querySelector('strong')), trim(row.querySelector('.calculator-result-head > span'))].filter(Boolean).join(' — ');
      return label && value ? [{label, value}] : [];
    });
    if (!inputs.length || !results.length) throw new Error('Update the calculator so there’s an estimate to send.');
    return {inputs, results};
  }

  // Detect changes to unapplied scenario inputs. The existing calculator explicitly
  // snapshots assumptions on its own Update estimate click; it is not modified here.
  lastApplied = signature();
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element) || !event.target.closest(updateSelector)) return;
    const candidate = signature();
    const output = document.querySelector(resultsBox);
    const hadChart = Boolean(output?.querySelector('.recharts-responsive-container svg'));
    const previousResult = output?.textContent;
    requestAnimationFrame(() => {
      const current = document.querySelector(resultsBox);
      // A preview whose calculator never starts should not pair edited numbers
      // with the original result. A working calculator can also legitimately
      // recalculate to an unchanged result (for example with a zero balance).
      if (candidate && signature() === candidate && (hadChart || current?.textContent !== previousResult)) {
        lastApplied = candidate;
      }
    });
  });
  widget.addEventListener('toggle', () => {
    if (!widget.open || form.elements.resultAddress.value) return;
    const address = document.querySelector('.calculator-address input')?.value.trim();
    if (address) form.elements.resultAddress.value = address.slice(0, 280);
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!ready || inFlight || !form.reportValidity()) return;
    setStatus('');
    try {
      const request = {
        calculatorSlug: slug,
        email: form.elements.email.value.trim(),
        firstName: form.elements.firstName.value.trim(),
        lastName: form.elements.lastName.value.trim(),
        address: form.elements.resultAddress.value.trim(),
        goal: form.elements.goal.value,
        propertyStatus: form.elements.propertyStatus.value,
        termsAccepted: form.elements.termsAccepted.checked,
        calculator: readEstimate(),
        website: form.elements.website.value
      };
      if (!request.firstName || !request.lastName || !request.address) {
        throw new Error('Please enter your name and the rental property address.');
      }
      const fingerprint = JSON.stringify(request);
      if (fingerprint === lastSent) {
        setStatus('We’ve already sent this estimate to that email address.', 'success');
        return;
      }
      if (finalAttempts.has(fingerprint)) {
        setStatus(finalAttempts.get(fingerprint), 'error');
        return;
      }
      if (pendingRequest?.fingerprint !== fingerprint) {
        pendingRequest = {fingerprint, id: crypto.randomUUID()};
      }
      inFlight = true;
      form.setAttribute('aria-busy', 'true');
      submit.disabled = true;
      submit.textContent = 'Sending…';
      const res = await fetch('/api/calculator-results', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({...request, requestId: pendingRequest.id})
      });
      const result = await res.json().catch(() => null);
      if (!res.ok || typeof result?.message !== 'string' || result.sent === false) {
        const message = typeof result?.message === 'string' ? result.message : errorText;
        if (result?.retryable === false) finalAttempts.set(fingerprint, message);
        throw new Error(message);
      }
      lastSent = fingerprint;
      setStatus(result.message, 'success');
    } catch (error) {
      // Network failures carry implementation-specific text, not a helpful explanation.
      setStatus(error instanceof TypeError ? errorText : (error.message || errorText), 'error');
    } finally {
      inFlight = false;
      form.removeAttribute('aria-busy');
      submit.disabled = !ready;
      submit.textContent = 'Send my results';
    }
  });

  async function enableEmail() {
    try {
      const [availability, choices] = await Promise.all(['/api/calculator-results', '/api/owner-lead-options'].map(async url => {
        const response = await fetch(url);
        return response.ok ? response.json() : null;
      }));
      if (availability?.ready !== true || choices?.ready !== true || !choices.services?.length || !choices.propertyStatuses?.length) {
        throw new Error('Email unavailable');
      }
      for (const [name, list] of [['goal', choices.services], ['propertyStatus', choices.propertyStatuses]]) {
        for (const value of list) form.elements[name].add(new Option(value, value));
      }
      ready = true;
      submit.disabled = false;
      setStatus('');
    } catch {
      setStatus('Emailing results isn’t available right now. You can still use the calculator or discuss your property with us below.');
    }
  }
  enableEmail();

  // React may replace part of the snapshot during hydration. Keep the isolated
  // form outside the calculator’s two existing forms and restore it if needed.
  function start() {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      mount();
      const root = document.body;
      if (root) new MutationObserver(() => {
        if (!widget.isConnected) mount();
      }).observe(root, {childList: true, subtree: true});
    }));
  }
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, {once: true});
})();
