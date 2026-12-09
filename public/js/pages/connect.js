// Phone → pairing code → dashboard.
// The token from /api/connect/start proves this browser started the pair, so
// only this browser can read the code or claim the dashboard session.
(function () {
  const form = document.getElementById('connect-form');
  const errBox = document.getElementById('connect-error');
  const submitBtn = document.getElementById('connect-submit');
  const codePanel = document.getElementById('code-panel');
  const donePanel = document.getElementById('done-panel');
  const codeEl = document.getElementById('pair-code');
  const hintEl = document.getElementById('connect-hint');
  const copyBtn = document.getElementById('copy-code');
  const openBtn = document.getElementById('open-dashboard');
  const steps = document.querySelectorAll('.step');

  const TOKEN_KEY = 'kazuki_pair_token';
  let token = sessionStorage.getItem(TOKEN_KEY) || '';
  let pollTimer = null;
  let lastCode = '';

  function setStep(n) {
    steps.forEach(el => {
      const s = Number(el.dataset.step);
      el.classList.toggle('active', s === n);
      el.classList.toggle('done', s < n);
    });
  }

  function showError(msg) {
    errBox.textContent = msg || '';
    errBox.style.display = msg ? 'block' : 'none';
  }

  function showCode(code) {
    lastCode = code;
    codePanel.style.display = 'block';
    form.style.display = 'none';
    codeEl.textContent = code;
    setStep(2);
  }

  function showDone() {
    codePanel.style.display = 'none';
    form.style.display = 'none';
    donePanel.style.display = 'block';
    setStep(3);
  }

  async function poll() {
    try {
      const qs = token ? '?token=' + encodeURIComponent(token) : '';
      const res = await fetch('/api/connect/status' + qs);
      const data = await res.json();
      if (data.connected) {
        showDone();
        if (data.login && data.login.password) {
          const box = document.getElementById('login-saved');
          box.style.display = 'block';
          box.textContent = 'Save these login details: ' + data.login.username + ' / ' + data.login.password;
        }
        clearInterval(pollTimer);
        return;
      }
      if (data.code) {
        showCode(data.code);
        hintEl.textContent = data.status === 'pairing'
          ? 'Waiting for confirmation… The code expires in about 10 minutes.'
          : 'Waiting for confirmation…';
      } else if (data.status === 'error') {
        clearInterval(pollTimer);
        showError(data.error || 'Pairing failed. Try again.');
        form.style.display = 'block';
        codePanel.style.display = 'none';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Try again';
      }
    } catch {
      /* network blip — keep polling; the next tick retries */
    }
  }

  function startPolling() {
    clearInterval(pollTimer);
    poll();
    pollTimer = setInterval(poll, 2500);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showError('');
    const phone = document.getElementById('phone').value.replace(/[^0-9]/g, '');
    if (phone.length < 8 || phone.length > 15) {
      showError('Enter a phone number with country code, digits only.');
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Requesting code…';
    try {
      const res = await fetch('/api/connect/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Could not start pairing.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Get pairing code';
        return;
      }
      token = data.token;
      sessionStorage.setItem(TOKEN_KEY, token);
      submitBtn.textContent = 'Waiting for code…';
      startPolling();
    } catch {
      showError('Could not reach the server. Try again.');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Get pairing code';
    }
  });

  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(lastCode.replace(/-/g, ''));
      copyBtn.textContent = 'Copied';
      setTimeout(() => { copyBtn.textContent = 'Copy code'; }, 2000);
    } catch {
      copyBtn.textContent = 'Select the code and copy it';
    }
  });

  openBtn.addEventListener('click', () => { window.location.href = '/'; });

  startPolling();
})();
