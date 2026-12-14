// ===== Regisztráció / bejelentkezés =====
// Az űrlap először a böngészőben ellenőriz, aztán a szervernek küldi (POST /api/auth/register vagy /login).

const page = document.body;
const form = document.getElementById('authForm');
const emailInput = document.getElementById('email');
const passInput = document.getElementById('password');
const pass2Input = document.getElementById('password2');
const termsInput = document.getElementById('terms');
const message = document.getElementById('formMessage');

const texts = {
  register: {
    title: 'Regisztráció',
    sub: 'Válaszd ki, milyen fiókot szeretnél létrehozni!',
    button: 'Regisztráció',
    switchText: 'Már van fiókod?',
    switchLink: 'Jelentkezz be',
    docTitle: 'Regisztráció – Bandify'
  },
  login: {
    title: 'Bejelentkezés',
    sub: 'Üdv újra! Lépj be a fiókodba.',
    button: 'Bejelentkezés',
    switchText: 'Még nincs fiókod?',
    switchLink: 'Regisztrálj',
    docTitle: 'Bejelentkezés – Bandify'
  }
};

let mode = 'register';

// ----- Mód váltása -----

function setMode(newMode, updateUrl = true) {
  mode = newMode;
  const t = texts[mode];

  page.classList.toggle('mode-login', mode === 'login');
  document.getElementById('authTitle').textContent = t.title;
  document.getElementById('authSub').textContent = t.sub;
  document.getElementById('submitBtn').textContent = t.button;
  document.getElementById('switchLink').textContent = t.switchLink;
  document.getElementById('switchText').firstChild.textContent = t.switchText + ' ';
  document.title = t.docTitle;
  passInput.autocomplete = mode === 'login' ? 'current-password' : 'new-password';

  clearErrors();
  hideMessage();

  if (updateUrl) {
    const url = mode === 'login' ? '?mode=login' : location.pathname.split('/').pop();
    history.replaceState(null, '', url);
  }
}

// ----- Hibák kezelése -----

function showError(input, errorId, text) {
  input.classList.add('is-invalid');
  const el = document.getElementById(errorId);
  el.textContent = text;
  el.style.display = 'block';
}

function clearErrors() {
  form.querySelectorAll('.is-invalid').forEach(el => el.classList.remove('is-invalid'));
  form.querySelectorAll('.invalid-feedback').forEach(el => {
    el.textContent = '';
    el.style.display = 'none';
  });
}

function showMessage(text, type) {
  message.className = `alert alert-${type}`;
  message.textContent = text;
}

function hideMessage() {
  message.className = 'alert d-none';
}

// ----- Jelszó erősség -----

function passwordScore(pw) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[a-záéíóöőúüű]/.test(pw) && /[A-ZÁÉÍÓÖŐÚÜŰ]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/.test(pw)) score++;
  return score; // 0–5
}

function updateStrength() {
  const box = document.querySelector('.pass-strength');
  const bar = document.getElementById('passBar');
  const label = document.getElementById('passText');
  const pw = passInput.value;

  box.classList.toggle('show', pw.length > 0);
  if (!pw) return;

  const score = passwordScore(pw);
  const levels = [
    { max: 1, text: 'Nagyon gyenge', color: '#f87171' },
    { max: 2, text: 'Gyenge', color: '#fb923c' },
    { max: 3, text: 'Közepes', color: '#facc15' },
    { max: 4, text: 'Erős', color: '#4ade80' },
    { max: 5, text: 'Nagyon erős', color: '#22c55e' }
  ];
  const level = levels.find(l => score <= l.max);

  bar.style.width = `${Math.max(score, 1) * 20}%`;
  bar.style.background = level.color;
  label.textContent = `Jelszó erőssége: ${level.text}`;
}

// ----- Ellenőrzés -----

function validate() {
  clearErrors();
  let ok = true;

  const email = emailInput.value.trim();
  if (!email) {
    showError(emailInput, 'emailError', 'Add meg az e-mail címed.');
    ok = false;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    showError(emailInput, 'emailError', 'Érvénytelen e-mail cím.');
    ok = false;
  }

  const pw = passInput.value;
  if (!pw) {
    showError(passInput, 'passwordError', 'Add meg a jelszavad.');
    ok = false;
  } else if (mode === 'register' && pw.length < 8) {
    showError(passInput, 'passwordError', 'A jelszónak legalább 8 karakter hosszúnak kell lennie.');
    ok = false;
  }

  if (mode === 'register') {
    if (!pass2Input.value) {
      showError(pass2Input, 'password2Error', 'Erősítsd meg a jelszavad.');
      ok = false;
    } else if (pass2Input.value !== pw) {
      showError(pass2Input, 'password2Error', 'A két jelszó nem egyezik.');
      ok = false;
    }

    if (!termsInput.checked) {
      showError(termsInput, 'termsError', 'A regisztrációhoz el kell fogadnod a feltételeket.');
      ok = false;
    }
  }

  return ok;
}

// ----- Események -----

form.addEventListener('submit', async e => {
  e.preventDefault();
  hideMessage();

  if (!validate()) {
    const firstInvalid = form.querySelector('.is-invalid');
    if (firstInvalid) firstInvalid.focus();
    return;
  }

  const submitBtn = document.getElementById('submitBtn');
  submitBtn.disabled = true;

  let result;
  try {
    if (mode === 'register') {
      // A felületen "zenekar" / "kereso", az API-ban "band" / "organizer"
      const type = form.querySelector('input[name="accountType"]:checked').value;
      result = await api('/auth/register', {
        method: 'POST',
        body: {
          email: emailInput.value.trim(),
          password: passInput.value,
          accountType: type === 'zenekar' ? 'band' : 'organizer',
          acceptTerms: termsInput.checked
        }
      });
    } else {
      result = await api('/auth/login', {
        method: 'POST',
        body: { email: emailInput.value.trim(), password: passInput.value }
      });
    }
  } catch (err) {
    submitBtn.disabled = false;
    const shown = showFieldErrors(err, { email: emailInput, password: passInput, acceptTerms: termsInput });
    if (!shown) showMessage(err.message, 'danger');
    return;
  }

  Session.save(result.token, result.user);
  // A kijelentkezve gyűjtött kedvencek átkerülnek a fiókba
  await Favorites.mergeLocal();
  showMessage(mode === 'register' ? 'Sikeres regisztráció! Átirányítunk a fiókodhoz...' : 'Sikeres bejelentkezés! Átirányítunk...', 'success');

  const back = new URLSearchParams(location.search).get('next');
  setTimeout(() => {
    location.href = back && /^[a-z]+\.html(\?[\w=&%.-]*)?$/.test(back) ? back : 'fiok.html';
  }, 600);
});

// Hibajelzés eltüntetése gépeléskor
[emailInput, passInput, pass2Input].forEach(input => {
  input.addEventListener('input', () => {
    input.classList.remove('is-invalid');
    const err = input.parentElement.querySelector('.invalid-feedback');
    if (err) err.style.display = 'none';
  });
});
termsInput.addEventListener('change', () => {
  termsInput.classList.remove('is-invalid');
  document.getElementById('termsError').style.display = 'none';
});

passInput.addEventListener('input', () => {
  if (mode === 'register') updateStrength();
});

// Jelszó megjelenítése / elrejtése
document.querySelectorAll('.toggle-pass').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.target);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.querySelector('i').className = `bi ${show ? 'bi-eye-slash' : 'bi-eye'}`;
    btn.setAttribute('aria-label', show ? 'Jelszó elrejtése' : 'Jelszó megjelenítése');
  });
});

// Regisztráció <-> belépés váltás
document.getElementById('switchLink').addEventListener('click', e => {
  e.preventDefault();
  setMode(mode === 'register' ? 'login' : 'register');
  emailInput.focus();
});

// Indulás: ?mode=login esetén belépő nézet, ?type=kereso esetén a kereső fiók előre kijelölve
const params = new URLSearchParams(location.search);
setMode(params.get('mode') === 'login' ? 'login' : 'register', false);
if (params.get('type') === 'kereso') {
  form.querySelector('input[value="kereso"]').checked = true;
}

// Bemutató fiók kitöltése egy kattintással
document.querySelectorAll('[data-demo]').forEach(btn => btn.addEventListener('click', () => {
  emailInput.value = btn.dataset.demo;
  passInput.value = 'demo1234';
  emailInput.classList.remove('is-invalid');
  passInput.classList.remove('is-invalid');
}));

// Ha már be van jelentkezve, a fiók oldalra küldjük
if (Session.get() && !new URLSearchParams(location.search).get('next')) {
  location.replace('fiok.html');
}
