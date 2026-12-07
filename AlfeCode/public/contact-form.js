(() => {
  const form = document.querySelector('[data-contact-form]');
  if (!form) return;
  const question = form.querySelector('[data-captcha-question]');
  const token = form.querySelector('[name="captchaToken"]');
  const status = form.querySelector('[data-contact-status]');
  const submit = form.querySelector('[type="submit"]');

  async function refreshCaptcha() {
    question.textContent = 'Loading security question…';
    token.value = '';
    form.elements.captchaAnswer.value = '';
    try {
      const response = await fetch('/api/contact/captcha', { cache: 'no-store' });
      if (!response.ok) throw new Error('unavailable');
      const challenge = await response.json();
      question.textContent = challenge.question;
      token.value = challenge.token;
    } catch {
      question.textContent = 'Security question unavailable. Please try again.';
    }
  }

  form.querySelector('[data-refresh-captcha]').addEventListener('click', refreshCaptcha);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    submit.disabled = true;
    status.textContent = 'Sending…';
    const payload = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Unable to send your request.');
      form.reset();
      status.textContent = `Request received. Your reference number is ${result.reference}.`;
    } catch (error) {
      status.textContent = error.message;
    } finally {
      submit.disabled = false;
      refreshCaptcha();
    }
  });
  refreshCaptcha();
})();
