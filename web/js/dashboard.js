// ===== Bandify – fiók oldal: közös rész (keret, menü, ablakok, beállítások) =====
// A fióktípustól függően más menüpontok jelennek meg:
//  - szervező (kereso): dashboard-org.js
//  - zenekar: dashboard-band.js

const $ = id => document.getElementById(id);
const dateFmt = new Intl.DateTimeFormat('hu-HU', { year: 'numeric', month: '2-digit', day: '2-digit' });
const longDateFmt = new Intl.DateTimeFormat('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' });
const numFmt = new Intl.NumberFormat('hu-HU');

const ROUTES = {};          // a fióktípus nézetei: { kulcs: { label, icon, render } }
let currentRoute = null;
const objectUrls = [];      // a megjelenített fájlok ideiglenes URL-jei (oldalváltáskor felszabadítjuk)

function blobUrl(blob) {
  const url = URL.createObjectURL(blob);
  objectUrls.push(url);
  return url;
}
function freeObjectUrls() {
  while (objectUrls.length) URL.revokeObjectURL(objectUrls.pop());
}

// ----- Értesítés és ablakok -----

function toast(text) {
  $('toastText').textContent = text;
  bootstrap.Toast.getOrCreateInstance($('toast'), { delay: 2800 }).show();
}

const modal = {
  el: null,
  instance() {
    return bootstrap.Modal.getOrCreateInstance($('appModal'));
  },
  // size: '' | 'modal-lg' | 'modal-xl'
  open({ title, body, footer = '', size = '' }) {
    $('appModalTitle').textContent = title;
    $('appModalBody').innerHTML = body;
    $('appModalFooter').innerHTML = footer;
    $('appModalFooter').classList.toggle('d-none', !footer);
    $('appModalDialog').className = `modal-dialog modal-dialog-centered modal-dialog-scrollable ${size}`;
    this.instance().show();
    return $('appModalBody');
  },
  close() {
    this.instance().hide();
  }
};

// Megerősítő ablak – Promise-t ad vissza (true = igen)
function confirmDialog({ title, text, okText = 'Igen', danger = false }) {
  return new Promise(resolve => {
    let answered = false;
    modal.open({
      title,
      body: `<p class="mb-0">${escapeHtml(text)}</p>`,
      footer: `
        <button type="button" class="btn btn-outline-light" data-bs-dismiss="modal">Mégse</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary-glow'}" id="confirmOk">${escapeHtml(okText)}</button>`
    });
    $('confirmOk').addEventListener('click', () => {
      answered = true;
      modal.close();
      resolve(true);
    }, { once: true });
    $('appModal').addEventListener('hidden.bs.modal', () => { if (!answered) resolve(false); }, { once: true });
  });
}

function statusBadge(status) {
  const s = STATUS[status] || STATUS.pending;
  return `<span class="status-badge ${s.cls}">${s.label}</span>`;
}

function feeText(inv) {
  if (inv.feeType === 'free') return 'Ingyenes';
  if (inv.feeType === 'deal') return 'Megegyezés szerint';
  return `${numFmt.format(inv.fee)} Ft`;
}

function formatDate(iso) {
  return dateFmt.format(new Date(iso + 'T00:00:00')).replace(/\s/g, '');
}

function emptyState(icon, title, text, action = '') {
  return `
    <div class="dash-empty">
      <i class="bi ${icon}"></i>
      <h3>${title}</h3>
      <p>${text}</p>
      ${action}
    </div>`;
}

// Fül-szerű szűrő gombok (pl. Összes / Függőben / ...)
function pillTabs(items, active, attr) {
  return `<div class="pill-tabs" role="tablist">${items.map(([key, label, count]) => `
    <button type="button" role="tab" class="pill ${key === active ? 'active' : ''}" ${attr}="${key}" aria-selected="${key === active}">
      ${label}${count !== undefined ? ` <span class="pill-count">${count}</span>` : ''}
    </button>`).join('')}</div>`;
}

// ----- Oldalsáv és útválasztás (#hash alapján) -----

function renderSidebar() {
  const s = Session.get();
  const name = s.displayName || s.email.split('@')[0];

  $('accountName').textContent = name;
  $('accountType').textContent = s.accountType === 'band' ? 'Zenekar fiók' : 'Szervező fiók';
  $('accountAvatar').textContent = s.avatarUrl ? '' : name[0].toUpperCase();
  $('accountAvatar').style.backgroundImage = s.avatarUrl ? `url('${s.avatarUrl}')` : '';

  $('sideNav').innerHTML = Object.entries(ROUTES).map(([key, r]) => {
    const badge = r.badge ? r.badge() : '';
    return `
    <a href="#${key}" class="side-link ${key === currentRoute ? 'active' : ''}" ${key === currentRoute ? 'aria-current="page"' : ''}>
      <i class="bi ${r.icon}"></i><span>${r.label}</span>
      ${badge ? `<span class="side-badge">${badge}</span>` : ''}
    </a>`;
  }).join('') + `
    <button type="button" class="side-link" id="logoutBtn">
      <i class="bi bi-box-arrow-right"></i><span>Kijelentkezés</span>
    </button>`;

  $('logoutBtn').addEventListener('click', logout);

  // Értesítés pötty: függőben lévő bejövő meghívások (zenekar)
  $('notifDot').classList.toggle('d-none', !(s.pendingInvitations > 0));
}

// Felhasználói adatok frissítése a szerverről, majd a menü újrarajzolása
async function refreshSidebar() {
  try {
    await Session.refresh();
    renderSidebar();
  } catch { /* a menü a régi adatokkal marad */ }
}

function route() {
  if (!Session.get()) {
    location.replace('auth.html?mode=login');
    return;
  }
  const keys = Object.keys(ROUTES);
  const key = location.hash.slice(1);
  currentRoute = ROUTES[key] ? key : keys[0];

  freeObjectUrls();
  renderSidebar();

  // Új, üres tartalom elem, hogy az előző nézet eseménykezelői ne maradjanak meg
  const old = $('view');
  const view = old.cloneNode(false);
  old.replaceWith(view);
  Promise.resolve(ROUTES[currentRoute].render(view)).catch(err => {
    // Lejárt belépés: vissza a belépő oldalra
    if (err.status === 401) { location.replace('auth.html?mode=login'); return; }
    view.innerHTML = apiErrorHtml(err);
  });
  document.title = `${ROUTES[currentRoute].label} – Bandify`;

  // mobilon a menü bezárása
  const sidebar = bootstrap.Offcanvas.getInstance($('sidebar'));
  if (sidebar) sidebar.hide();
  window.scrollTo(0, 0);
}

function rerender() {
  route();
}

async function logout() {
  Session.clear();
  location.href = 'index.html';
}

// ----- Beállítások (mindkét fióktípus) -----

async function renderSettings(view) {
  const s = Session.get();
  const settings = await api('/me/settings');

  view.innerHTML = `
    <div class="dash-head"><h1>Beállítások</h1></div>

    <div class="row g-4">
      <div class="col-xl-7">
        <section class="dash-card">
          <h2 class="dash-card-title">Fiók adatai</h2>
          <div class="mb-3">
            <label class="form-label" for="setEmail">E-mail cím</label>
            <input type="email" class="form-control" id="setEmail" value="${escapeHtml(s.email)}" disabled>
            <div class="form-text">Az e-mail cím nem módosítható.</div>
          </div>
          <div class="mb-0">
            <span class="form-label d-block">Fióktípus</span>
            <span class="badge-type">${s.accountType === 'band' ? '<i class="bi bi-music-note-beamed"></i> Zenekar' : '<i class="bi bi-calendar-event"></i> Zenekarkereső'}</span>
          </div>
        </section>

        <section class="dash-card mt-4">
          <h2 class="dash-card-title">Jelszó módosítása</h2>
          <form id="passForm" novalidate>
            <div class="mb-3">
              <label class="form-label" for="oldPass">Jelenlegi jelszó</label>
              <input type="password" class="form-control" id="oldPass" autocomplete="current-password">
              <div class="invalid-feedback">Add meg a jelenlegi jelszavad.</div>
            </div>
            <div class="row g-3 mb-3">
              <div class="col-md-6">
                <label class="form-label" for="newPass">Új jelszó</label>
                <input type="password" class="form-control" id="newPass" autocomplete="new-password">
                <div class="invalid-feedback">Legalább 8 karakter.</div>
              </div>
              <div class="col-md-6">
                <label class="form-label" for="newPass2">Új jelszó újra</label>
                <input type="password" class="form-control" id="newPass2" autocomplete="new-password">
                <div class="invalid-feedback">A két jelszó nem egyezik.</div>
              </div>
            </div>
            <button type="submit" class="btn btn-primary-glow">Jelszó mentése</button>
          </form>
        </section>
      </div>

      <div class="col-xl-5">
        <section class="dash-card">
          <h2 class="dash-card-title">Értesítések</h2>
          <div class="form-check form-switch mb-2">
            <input class="form-check-input" type="checkbox" role="switch" id="emailNotif" ${settings.emailNotif ? 'checked' : ''}>
            <label class="form-check-label" for="emailNotif">E-mail értesítés új meghívásról / válaszról</label>
          </div>
          <div class="form-check form-switch">
            <input class="form-check-input" type="checkbox" role="switch" id="newsletter" ${settings.newsletter ? 'checked' : ''}>
            <label class="form-check-label" for="newsletter">Hírlevél az új zenekarokról és eseményekről</label>
          </div>
        </section>

        <section class="dash-card danger-zone mt-4">
          <h2 class="dash-card-title">Fiók törlése</h2>
          <p class="text-secondary small">A fiók törlésével a profilod és a feltöltött fájljaid véglegesen törlődnek. Ez nem vonható vissza.</p>
          <button type="button" class="btn btn-outline-danger" id="deleteAccountBtn">Fiók törlése</button>
        </section>
      </div>
    </div>`;

  ['emailNotif', 'newsletter'].forEach(id => $(id).addEventListener('change', async () => {
    try {
      await api('/me/settings', { method: 'PUT', body: { emailNotif: $('emailNotif').checked, newsletter: $('newsletter').checked } });
      toast('Beállítás mentve');
    } catch (err) {
      toast(err.message);
    }
  }));

  $('passForm').addEventListener('submit', async e => {
    e.preventDefault();
    const oldOk = $('oldPass').value.length > 0;
    const newOk = $('newPass').value.length >= 8;
    const sameOk = $('newPass').value === $('newPass2').value && $('newPass2').value.length > 0;
    $('oldPass').classList.toggle('is-invalid', !oldOk);
    $('newPass').classList.toggle('is-invalid', !newOk);
    $('newPass2').classList.toggle('is-invalid', !sameOk);
    if (!(oldOk && newOk && sameOk)) return;

    try {
      await api('/auth/password', { method: 'PUT', body: { currentPassword: $('oldPass').value, newPassword: $('newPass').value } });
      e.target.reset();
      toast('Jelszó módosítva');
    } catch (err) {
      if (!showFieldErrors(err, { currentPassword: $('oldPass'), newPassword: $('newPass') })) toast(err.message);
    }
  });

  $('deleteAccountBtn').addEventListener('click', openDeleteAccount);
}

// Fióktörlés: megerősítés jelszóval
function openDeleteAccount() {
  modal.open({
    title: 'Biztosan törlöd a fiókod?',
    body: `
      <form id="deleteForm" novalidate>
        <p>Minden adatod (profil, feltöltött képek és videók, kedvencek) véglegesen törlődik. Ez nem vonható vissza.</p>
        <label class="form-label" for="deletePass">Megerősítéshez add meg a jelszavad</label>
        <input type="password" class="form-control" id="deletePass" autocomplete="current-password">
        <div class="invalid-feedback">Hibás jelszó.</div>
      </form>`,
    footer: `
      <button type="button" class="btn btn-outline-light" data-bs-dismiss="modal">Mégse</button>
      <button type="submit" form="deleteForm" class="btn btn-danger">Végleges törlés</button>`
  });
  $('deleteForm').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      await api('/auth/me', { method: 'DELETE', body: { password: $('deletePass').value } });
    } catch (err) {
      $('deletePass').classList.add('is-invalid');
      if (err.code !== 'WRONG_PASSWORD') $('deletePass').nextElementSibling.textContent = err.message;
      return;
    }
    Session.clear();
    LS.remove('favorites');
    location.href = 'index.html';
  });
}
