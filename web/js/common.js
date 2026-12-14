// ===== Bandify – közös segédfüggvények (minden oldal használja) =====

// Felhasználótól jövő szöveget mindig escape-elünk (XSS védelem)
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = String(text ?? '');
  return div.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const priceNumFmt = new Intl.NumberFormat('hu-HU');

// Ár szövegként: "Ingyenes" / "Megegyezés szerint" / "40 000 Ft-tól"
function priceText(band) {
  if (band.priceType === 'free') return 'Ingyenes';
  if (band.priceType === 'deal') return 'Megegyezés szerint';
  return `${priceNumFmt.format(band.price)} Ft-tól`;
}

function formatPrice(band) {
  const cls = band.priceType === 'free' ? 'price-free' : 'price-paid';
  return `<span class="price-badge ${cls}">${priceText(band)}</span>`;
}

// ----- Zenekar kártya -----
// band: a szerver BandSummary objektuma | extra: szöveg a város mellé (pl. "12 km") | cols: Bootstrap oszlopok

function bandCard(band, extra = '', cols = 'col-sm-6 col-lg-3') {
  const isFav = Favorites.has(band.id);
  const tags = band.styles.map(s => `<span class="tag">${escapeHtml(s)}</span>`).join(' ');
  return `
    <div class="${cols}">
      <article class="band-card">
        <div class="band-img" style="${bandImageStyle(band.id, band.coverUrl || band.avatarUrl)}"></div>
        <button type="button" class="fav-btn ${isFav ? 'active' : ''}" data-id="${band.id}"
                aria-label="${isFav ? 'Eltávolítás a kedvencekből' : 'Hozzáadás a kedvencekhez'}"
                aria-pressed="${isFav}">
          <i class="bi ${isFav ? 'bi-heart-fill' : 'bi-heart'}"></i>
        </button>
        <div class="band-body">
          <h3 class="band-name"><a href="profil.html?id=${band.id}" class="stretched-link">${escapeHtml(band.name)}</a></h3>
          <div class="d-flex flex-wrap gap-1 mb-3">${tags}</div>
          <div class="band-meta d-flex align-items-center gap-1 mb-1">
            <i class="bi bi-geo-alt"></i> ${escapeHtml(band.city)}
            ${extra ? `<span class="ms-auto distance">${escapeHtml(extra)}</span>` : ''}
          </div>
          <div class="band-meta d-flex justify-content-between align-items-center">
            <span><i class="bi bi-star-fill"></i> <strong>${band.reviewCount ? band.rating.toFixed(1) : '–'}</strong> (${band.reviewCount})</span>
            ${formatPrice(band)}
          </div>
        </div>
      </article>
    </div>`;
}

// Kedvenc gombok kezelése egy konténeren belül (eseménydelegálás)
function bindFavoriteButtons(container, onChange) {
  container.addEventListener('click', e => {
    const btn = e.target.closest('.fav-btn');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const isFav = Favorites.toggle(id);
    btn.classList.toggle('active', isFav);
    btn.setAttribute('aria-pressed', isFav);
    btn.setAttribute('aria-label', isFav ? 'Eltávolítás a kedvencekből' : 'Hozzáadás a kedvencekhez');
    btn.querySelector('i').className = `bi ${isFav ? 'bi-heart-fill' : 'bi-heart'}`;
    if (onChange) onChange(id, isFav);
  });
}

// A szerver mezőhibáinak megjelenítése: { szerverMező: inputElem }
function showFieldErrors(err, map) {
  let first = null;
  Object.entries(err.fieldErrors || {}).forEach(([field, msg]) => {
    const input = map[field];
    if (!input) return;
    input.classList.add('is-invalid');
    const fb = input.parentElement.querySelector('.invalid-feedback');
    if (fb) { fb.textContent = msg; fb.style.display = 'block'; }
    first = first || input;
  });
  if (first) first.focus();
  return !!first;
}
