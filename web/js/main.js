// ===== Bandify – főoldal =====

const FEATURED_COUNT = 4;

// Kiemelt zenekarok: a legjobbra értékeltek
async function renderFeatured() {
  const grid = document.getElementById('bandGrid');
  try {
    const page = await api('/bands', { query: { sort: 'rating', size: FEATURED_COUNT } });
    grid.innerHTML = page.items.map(b => bandCard(b)).join('');
    document.getElementById('noResults').classList.toggle('d-none', page.items.length > 0);
  } catch (err) {
    grid.innerHTML = apiErrorHtml(err);
  }
}

function fillFilters() {
  const styleSelect = document.getElementById('searchStyle');
  const citySelect = document.getElementById('searchCity');
  allStyles().forEach(s => styleSelect.add(new Option(s, s)));
  allCities().forEach(c => citySelect.add(new Option(c, c)));

  document.getElementById('genreChips').innerHTML = allStyles().map(s => `
    <a class="genre-chip" href="zenekarok.html?style=${encodeURIComponent(s)}">
      <i class="bi ${GENRE_ICONS[s] || 'bi-music-note'}"></i>${escapeHtml(s)}
    </a>`).join('');
}

// ----- Indulás -----

document.addEventListener('DOMContentLoaded', async () => {
  document.getElementById('year').textContent = new Date().getFullYear();
  bindFavoriteButtons(document.getElementById('bandGrid'));

  // A hero keresője a keresőoldalra visz a beállított szűrőkkel
  document.getElementById('searchForm').addEventListener('submit', e => {
    e.preventDefault();
    const params = new URLSearchParams();
    const q = document.getElementById('searchName').value.trim();
    const style = document.getElementById('searchStyle').value;
    const city = document.getElementById('searchCity').value;
    if (q) params.set('q', q);
    if (style) params.set('style', style);
    if (city) params.set('city', city);
    const query = params.toString();
    location.href = 'zenekarok.html' + (query ? '?' + query : '');
  });

  // Mobilon a menü bezárása linkre kattintás után
  document.querySelectorAll('#navMenu .nav-link').forEach(link => {
    link.addEventListener('click', () => {
      const menu = bootstrap.Collapse.getInstance(document.getElementById('navMenu'));
      if (menu) menu.hide();
    });
  });

  try {
    await Promise.all([Meta.load(), Favorites.init()]);
    fillFilters();
  } catch (err) {
    document.getElementById('genreChips').innerHTML = apiErrorHtml(err);
  }
  renderFeatured();
});
