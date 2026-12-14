// ===== Bandify – keresőoldal =====
// A szűrők állapota a `state` objektumban van, és az URL-be is bekerül,
// így a keresés linkként megosztható, és a főoldalról is ide lehet ugrani beállított szűrőkkel.

const PAGE_SIZE = 12;
const CARD_COLS = 'col-sm-6 col-lg-4 col-xxl-3';

const PRICE_LABELS = { free: 'Ingyenes', low: '0 – 50 000 Ft', high: '50 000+ Ft' };
const SORT_DEFAULT = 'newest';

const state = {
  q: '',
  styles: [],
  city: '',
  myLocation: null,   // { lat, lng } – ha a felhasználó a saját helyzetét használja
  km: 0,              // 0 = nincs távolság-szűrés
  travel: false,      // csak akik vállalják a távolságot
  prices: [],         // 'free' | 'low' | 'high'
  rating: 0,
  equipment: '',      // '' | 'yes' | 'no'
  favOnly: false,
  sort: SORT_DEFAULT,
  page: 1
};

const $ = id => document.getElementById(id);

// ----- Kiindulópont a távolsághoz -----

function origin() {
  if (state.myLocation) return state.myLocation;
  if (state.city) return state.city;
  return null;
}

// ----- Keresés a szerveren -----
// A szűrés, rendezés és lapozás a backendben történik (GET /api/bands).

function searchQuery() {
  const q = {
    q: state.q.trim(),
    styles: state.styles,
    price: state.prices,
    minRating: state.rating || '',
    equipment: state.equipment === 'yes' ? 'true' : state.equipment === 'no' ? 'false' : '',
    sort: state.sort,
    page: state.page,
    size: PAGE_SIZE
  };
  if (state.myLocation) {
    q.lat = state.myLocation.lat;
    q.lng = state.myLocation.lng;
  } else if (state.city) {
    q.city = state.city;
  }
  if (origin() && state.km > 0) {
    q.km = state.km;
    if (state.travel) q.travel = 'true';
  }
  if (state.favOnly) q.ids = Favorites.load().join(',');
  return q;
}

// ----- Kirajzolás -----

function distanceLabel(km) {
  if (km === null || km === undefined) return '';
  return km < 5 ? 'helyben' : `${Math.round(km)} km`;
}

let searchSeq = 0;   // csak a legutolsó kérés eredményét rajzoljuk ki

async function renderResults() {
  const seq = ++searchSeq;
  $('results').setAttribute('aria-busy', 'true');

  // "Csak kedvencek" kedvenc nélkül: nincs mit lekérni
  let data;
  if (state.favOnly && Favorites.load().length === 0) {
    data = { items: [], totalItems: 0, totalPages: 1, page: 1 };
  } else {
    try {
      data = await api('/bands', { query: searchQuery() });
    } catch (err) {
      if (seq !== searchSeq) return;
      $('results').innerHTML = `<div class="col-12">${apiErrorHtml(err)}</div>`;
      $('resultCount').textContent = '';
      $('pagination').innerHTML = '';
      $('emptyState').classList.add('d-none');
      return;
    }
  }
  if (seq !== searchSeq) return;

  // Ha a lapozás túlfutott (pl. szűrés után kevesebb lett a találat), az utolsó oldalra ugrunk
  if (state.page > data.totalPages) {
    state.page = data.totalPages;
    writeUrl();
    return renderResults();
  }

  $('results').removeAttribute('aria-busy');
  $('resultCount').textContent = `${data.totalItems} találat`;
  $('results').innerHTML = data.items.map(b => bandCard(b, distanceLabel(b.distanceKm), CARD_COLS)).join('');
  $('emptyState').classList.toggle('d-none', data.totalItems > 0);
  $('showResultsBtn').textContent = `${data.totalItems} találat mutatása`;

  renderPagination(data.totalPages);
}

function renderPagination(pages) {
  const ul = $('pagination');
  if (pages <= 1) {
    ul.innerHTML = '';
    return;
  }
  const item = (label, page, { disabled = false, active = false, aria = '' } = {}) => `
    <li class="page-item ${disabled ? 'disabled' : ''} ${active ? 'active' : ''}">
      <button type="button" class="page-link" data-page="${page}" ${disabled ? 'disabled' : ''}
              ${active ? 'aria-current="page"' : ''} ${aria ? `aria-label="${aria}"` : ''}>${label}</button>
    </li>`;

  let html = item('<i class="bi bi-chevron-left"></i>', state.page - 1, { disabled: state.page === 1, aria: 'Előző oldal' });
  for (let p = 1; p <= pages; p++) html += item(p, p, { active: p === state.page });
  html += item('<i class="bi bi-chevron-right"></i>', state.page + 1, { disabled: state.page === pages, aria: 'Következő oldal' });
  ul.innerHTML = html;
}

function renderStyleChips() {
  const selected = state.styles;
  const others = allStyles().filter(s => !selected.includes(s));

  $('selectedStyles').innerHTML = selected.length
    ? selected.map(s => `
        <button type="button" class="style-chip selected" data-remove-style="${escapeHtml(s)}" aria-label="${escapeHtml(s)} eltávolítása">
          ${escapeHtml(s)} <i class="bi bi-x"></i>
        </button>`).join('')
    : '<small class="filter-hint mt-0">Minden stílus</small>';

  $('moreStyles').innerHTML = others.map(s => `
    <button type="button" class="style-chip" data-add-style="${escapeHtml(s)}">
      <i class="bi bi-plus"></i> ${escapeHtml(s)}
    </button>`).join('');
}

function renderLocationControls() {
  const from = origin();
  $('km').disabled = !from;
  $('km').value = state.km;
  $('travel').disabled = !from || state.km === 0;
  $('travel').checked = state.travel;

  if (!from) {
    $('kmValue').textContent = 'Bármekkora';
    $('kmHint').textContent = 'Válassz várost vagy használd a helyzeted.';
  } else if (state.km === 0) {
    $('kmValue').textContent = state.myLocation ? 'Bármekkora' : 'Csak a városban';
    $('kmHint').textContent = 'Húzd el a csúszkát, ha a környéken is keresnél.';
  } else {
    $('kmValue').textContent = `${state.km} km-en belül`;
    $('kmHint').textContent = `Légvonalban számolva. Kiindulópont: ${state.myLocation ? 'saját helyzet' : state.city}.`;
  }

  const locBtn = $('locBtn');
  locBtn.classList.toggle('active', !!state.myLocation);
  locBtn.querySelector('span').textContent = state.myLocation ? 'Saját helyzet bekapcsolva (kikapcsolás)' : 'Saját helyzetem használata';
  $('city').disabled = !!state.myLocation;

  // A "Legközelebbi" rendezés csak kiindulóponttal értelmes
  const distOpt = $('sort').querySelector('option[value="distance"]');
  distOpt.disabled = !from;
  if (!from && state.sort === 'distance') state.sort = SORT_DEFAULT;
}

function renderActiveFilters() {
  const chips = [];
  const add = (label, key, value = '') => chips.push(`
    <span class="active-chip">${escapeHtml(label)}
      <button type="button" data-clear="${key}" data-value="${escapeHtml(value)}" aria-label="${escapeHtml(label)} szűrő törlése"><i class="bi bi-x"></i></button>
    </span>`);

  if (state.q) add(`„${state.q}”`, 'q');
  state.styles.forEach(s => add(s, 'style', s));
  if (state.myLocation) add('Saját helyzet', 'myLocation');
  else if (state.city) add(state.city, 'city');
  if (origin() && state.km > 0) add(`${state.km} km-en belül`, 'km');
  if (state.travel && state.km > 0) add('Vállalja az utat', 'travel');
  state.prices.forEach(p => add(PRICE_LABELS[p], 'price', p));
  if (state.rating > 0) add(`${state.rating.toFixed(1)}+ értékelés`, 'rating');
  if (state.equipment === 'yes') add('Van felszerelés', 'equipment');
  if (state.equipment === 'no') add('Nincs felszerelés', 'equipment');
  if (state.favOnly) add('Kedvenceim', 'favOnly');

  $('activeFilters').innerHTML = chips.join('');

  const count = chips.length;
  $('filterCount').textContent = count;
  $('filterCount').classList.toggle('d-none', count === 0);
}

// Az űrlapmezőket az állapothoz igazítjuk (pl. URL-ből betöltés vagy törlés után)
function syncInputs() {
  $('q').value = state.q;
  $('city').value = state.city;
  document.querySelectorAll('input[name="price"]').forEach(cb => { cb.checked = state.prices.includes(cb.value); });
  document.querySelectorAll('input[name="rating"]').forEach(r => { r.checked = Number(r.value) === state.rating; });
  $('equipment').value = state.equipment;
  $('favOnly').checked = state.favOnly;
  $('sort').value = state.sort;
}

function update({ resetPage = true } = {}) {
  if (resetPage) state.page = 1;
  renderLocationControls();
  renderStyleChips();
  renderActiveFilters();
  syncInputs();
  renderResults();
  writeUrl();
}

// ----- URL <-> állapot -----

function readUrl() {
  const p = new URLSearchParams(location.search);
  state.q = p.get('q') || '';
  state.styles = p.getAll('style').filter(s => allStyles().includes(s));
  state.city = allCities().includes(p.get('city')) ? p.get('city') : '';
  state.km = Math.min(300, Math.max(0, Number(p.get('km')) || 0));
  state.travel = p.get('travel') === '1';
  state.prices = p.getAll('price').filter(v => PRICE_LABELS[v]);
  state.rating = [0, 4, 4.5].includes(Number(p.get('rating'))) ? Number(p.get('rating')) : 0;
  state.equipment = ['yes', 'no'].includes(p.get('eq')) ? p.get('eq') : '';
  state.favOnly = p.get('fav') === '1';
  state.sort = p.get('sort') || SORT_DEFAULT;
  state.page = Math.max(1, Number(p.get('page')) || 1);
}

function writeUrl() {
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  state.styles.forEach(s => p.append('style', s));
  if (state.city && !state.myLocation) p.set('city', state.city);
  if (state.km) p.set('km', state.km);
  if (state.travel) p.set('travel', '1');
  state.prices.forEach(v => p.append('price', v));
  if (state.rating) p.set('rating', state.rating);
  if (state.equipment) p.set('eq', state.equipment);
  if (state.favOnly) p.set('fav', '1');
  if (state.sort !== SORT_DEFAULT) p.set('sort', state.sort);
  if (state.page > 1) p.set('page', state.page);
  const query = p.toString();
  history.replaceState(null, '', location.pathname + (query ? '?' + query : ''));
}

function resetFilters() {
  Object.assign(state, {
    q: '', styles: [], city: '', myLocation: null, km: 0, travel: false,
    prices: [], rating: 0, equipment: '', favOnly: false, sort: SORT_DEFAULT, page: 1
  });
  $('locMsg').classList.add('d-none');
  update();
}

// ----- Saját helyzet (böngésző geolokáció) -----

function showLocMsg(text) {
  $('locMsg').textContent = text;
  $('locMsg').classList.remove('d-none');
}

function toggleMyLocation() {
  if (state.myLocation) {
    state.myLocation = null;
    state.km = 0;
    $('locMsg').classList.add('d-none');
    update();
    return;
  }
  if (!navigator.geolocation) {
    showLocMsg('A böngésződ nem támogatja a helymeghatározást.');
    return;
  }
  showLocMsg('Helyzet meghatározása...');
  navigator.geolocation.getCurrentPosition(
    pos => {
      state.myLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      state.city = '';
      if (state.km === 0) state.km = 50;
      showLocMsg('Helyzet beállítva.');
      update();
    },
    () => showLocMsg('Nem sikerült lekérni a helyzeted. Válassz inkább várost.'),
    { timeout: 10000 }
  );
}

// ----- Események -----

function debounce(fn, ms) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    await Promise.all([Meta.load(), Favorites.init()]);
  } catch (err) {
    $('results').innerHTML = `<div class="col-12">${apiErrorHtml(err)}</div>`;
    return;
  }
  allCities().forEach(c => $('city').add(new Option(c, c)));
  readUrl();
  update({ resetPage: false });

  $('q').addEventListener('input', debounce(e => {
    state.q = e.target.value;
    update();
  }, 250));

  // Stílusok hozzáadása / eltávolítása
  $('moreStyles').addEventListener('click', e => {
    const btn = e.target.closest('[data-add-style]');
    if (!btn) return;
    state.styles.push(btn.dataset.addStyle);
    update();
  });
  $('selectedStyles').addEventListener('click', e => {
    const btn = e.target.closest('[data-remove-style]');
    if (!btn) return;
    state.styles = state.styles.filter(s => s !== btn.dataset.removeStyle);
    update();
  });
  $('moreStylesBtn').addEventListener('click', () => {
    const box = $('moreStyles');
    const open = box.classList.toggle('d-none') === false;
    $('moreStylesBtn').setAttribute('aria-expanded', open);
    $('moreStylesBtn').querySelector('i').className = open ? 'bi bi-dash' : 'bi bi-plus';
    $('moreStylesBtn').querySelector('span').textContent = open ? 'Kevesebb stílus' : 'További stílusok';
  });

  // Hely és távolság
  $('city').addEventListener('change', e => {
    state.city = e.target.value;
    if (!state.city) state.km = 0;
    update();
  });
  $('km').addEventListener('input', e => {
    state.km = Number(e.target.value);
    renderLocationControls();
  });
  $('km').addEventListener('change', () => {
    if (state.km === 0) state.travel = false;
    update();
  });
  $('travel').addEventListener('change', e => {
    state.travel = e.target.checked;
    update();
  });
  $('locBtn').addEventListener('click', toggleMyLocation);

  // Ár, értékelés, felszerelés, kedvencek
  document.querySelectorAll('input[name="price"]').forEach(cb => cb.addEventListener('change', () => {
    state.prices = [...document.querySelectorAll('input[name="price"]:checked')].map(c => c.value);
    update();
  }));
  document.querySelectorAll('input[name="rating"]').forEach(r => r.addEventListener('change', () => {
    state.rating = Number(r.value);
    update();
  }));
  $('equipment').addEventListener('change', e => {
    state.equipment = e.target.value;
    update();
  });
  $('favOnly').addEventListener('change', e => {
    state.favOnly = e.target.checked;
    update();
  });

  // Rendezés és lapozás
  $('sort').addEventListener('change', e => {
    state.sort = e.target.value;
    update();
  });
  $('pagination').addEventListener('click', e => {
    const btn = e.target.closest('[data-page]');
    if (!btn || btn.disabled) return;
    state.page = Number(btn.dataset.page);
    update({ resetPage: false });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Aktív szűrő chip törlése
  $('activeFilters').addEventListener('click', e => {
    const btn = e.target.closest('[data-clear]');
    if (!btn) return;
    const { clear, value } = btn.dataset;
    switch (clear) {
      case 'q': state.q = ''; break;
      case 'style': state.styles = state.styles.filter(s => s !== value); break;
      case 'city': state.city = ''; state.km = 0; state.travel = false; break;
      case 'myLocation': state.myLocation = null; state.km = 0; state.travel = false; $('locMsg').classList.add('d-none'); break;
      case 'km': state.km = 0; state.travel = false; break;
      case 'travel': state.travel = false; break;
      case 'price': state.prices = state.prices.filter(p => p !== value); break;
      case 'rating': state.rating = 0; break;
      case 'equipment': state.equipment = ''; break;
      case 'favOnly': state.favOnly = false; break;
    }
    update();
  });

  $('resetBtn').addEventListener('click', resetFilters);
  $('emptyResetBtn').addEventListener('click', resetFilters);

  // Kedvencek: ha a "csak kedvencek" be van kapcsolva, a kivett kártya eltűnik
  bindFavoriteButtons($('results'), () => {
    if (state.favOnly) update({ resetPage: false });
  });
});
