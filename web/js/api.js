// ===== Bandify – kapcsolat a backenddel (Spring Boot, http://localhost:8080) =====
// Minden oldal ezen keresztül éri el a szervert. A belépési token a localStorage-ban van.

const API_BASE = 'http://localhost:8080/api';

class ApiError extends Error {
  constructor(status, body) {
    super(body?.message || (status === 0 ? 'Nem érhető el a szerver. Fut a backend?' : 'Hiba történt.'));
    this.status = status;
    this.code = body?.error || null;
    this.fieldErrors = body?.fieldErrors || {};
  }
}

// path: '/bands' | options: { method, body (JSON), form (FormData), query (objektum) }
async function api(path, { method = 'GET', body, form, query } = {}) {
  let url = API_BASE + path;
  if (query) {
    const p = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v === undefined || v === null || v === '' || v === false) return;
      if (Array.isArray(v)) v.forEach(x => p.append(k, x));
      else p.append(k, v);
    });
    const qs = p.toString();
    if (qs) url += '?' + qs;
  }

  const headers = {};
  const token = Session.token();
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(url, { method, headers, body: form || (body !== undefined ? JSON.stringify(body) : undefined) });
  } catch {
    throw new ApiError(0, null);
  }

  // Lejárt vagy érvénytelen token: kijelentkeztetjük
  if (res.status === 401 && token) Session.clear();

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

// Szerverhiba kiírása egy konténerbe
function apiErrorHtml(err) {
  return `
    <div class="text-center text-secondary py-5">
      <i class="bi bi-wifi-off fs-3 d-block mb-2"></i>
      ${escapeHtml(err.message)}
    </div>`;
}

// ----- Bejelentkezés -----
// A felhasználó adatait (név, típus, avatar) is eltároljuk, hogy a menü azonnal ki tudja írni.

const Session = {
  token() {
    try { return localStorage.getItem('bandify:token'); } catch { return null; }
  },
  get() {
    if (!this.token()) return null;
    try { return JSON.parse(localStorage.getItem('bandify:user')); } catch { return null; }
  },
  isBand() { return this.get()?.accountType === 'band'; },
  isOrganizer() { return this.get()?.accountType === 'organizer'; },
  save(token, user) {
    try {
      localStorage.setItem('bandify:token', token);
      localStorage.setItem('bandify:user', JSON.stringify(user));
    } catch { /* privát mód */ }
  },
  // Friss adatok a szerverről (pl. profilmentés után)
  async refresh() {
    const user = await api('/auth/me');
    try { localStorage.setItem('bandify:user', JSON.stringify(user)); } catch { /* privát mód */ }
    return user;
  },
  clear() {
    try {
      localStorage.removeItem('bandify:token');
      localStorage.removeItem('bandify:user');
    } catch { /* privát mód */ }
  }
};

// ----- Választólisták (stílusok, városok) -----

const Meta = {
  data: null,
  async load() {
    if (this.data) return this.data;
    try {
      const cached = sessionStorage.getItem('bandify:meta');
      if (cached) return (this.data = JSON.parse(cached));
    } catch { /* nincs sessionStorage */ }
    this.data = await api('/meta');
    try { sessionStorage.setItem('bandify:meta', JSON.stringify(this.data)); } catch { /* nincs sessionStorage */ }
    return this.data;
  }
};

function allStyles() {
  return Meta.data ? Meta.data.styles : [];
}

function allCities() {
  return Meta.data ? Meta.data.cities.map(c => c.name) : [];
}

// ----- Kedvencek -----
// Kijelentkezve a böngészőben tároljuk, bejelentkezve a szerveren. Belépéskor a kettő összefésül.

const Favorites = {
  ids: [],
  ready: false,

  async init() {
    if (Session.get()) {
      try {
        this.ids = (await api('/me/favorites')).map(b => b.id);
      } catch {
        this.ids = [];
      }
    } else {
      this.ids = LS.get('favorites', []);
    }
    this.ready = true;
    return this.ids;
  },

  // Belépés után: a böngészőben gyűjtött kedvencek feltöltése
  async mergeLocal() {
    const local = LS.get('favorites', []);
    if (!local.length) return;
    try {
      await api('/me/favorites', { method: 'PUT', body: { bandIds: local } });
      LS.remove('favorites');
    } catch { /* nem kritikus */ }
  },

  // A kedvenc zenekarok kártyaadatai
  async bands() {
    if (Session.get()) return api('/me/favorites');
    if (!this.ids.length) return [];
    const page = await api('/bands', { query: { ids: this.ids.join(','), size: 48 } });
    return this.ids.map(id => page.items.find(b => b.id === id)).filter(Boolean);
  },

  load() {
    return [...this.ids];
  },
  has(id) {
    return this.ids.includes(id);
  },

  // Azonnal átállítja a gombot, a szerverhívás a háttérben megy
  toggle(id) {
    const isFav = !this.has(id);
    this.ids = isFav ? [id, ...this.ids] : this.ids.filter(f => f !== id);
    if (Session.get()) {
      api(`/me/favorites/${id}`, { method: isFav ? 'PUT' : 'DELETE' }).catch(() => {
        // visszaállítás, ha a szerver nem fogadta el
        this.ids = isFav ? this.ids.filter(f => f !== id) : [id, ...this.ids];
      });
    } else {
      LS.set('favorites', this.ids);
    }
    return isFav;
  }
};
