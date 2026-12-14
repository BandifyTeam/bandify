// ===== Bandify – zenekar profil oldal =====
// A zenekar azonosítója az URL-ben van: profil.html?id=3

const $ = id => document.getElementById(id);

const dateFmt = new Intl.DateTimeFormat('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' });
const numFmt = new Intl.NumberFormat('hu-HU');

let band = null;       // GET /api/bands/{id}
let videos = [];       // GET /api/bands/{id}/media
let photos = [];
let reviews = null;    // GET /api/bands/{id}/reviews

function stars(n) {
  let html = '';
  for (let i = 1; i <= 5; i++) {
    if (n >= i) html += '<i class="bi bi-star-fill"></i>';
    else if (n >= i - 0.5) html += '<i class="bi bi-star-half"></i>';
    else html += '<i class="bi bi-star"></i>';
  }
  return html;
}

function initials(name) {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

function showToast(text) {
  $('toastText').textContent = text;
  bootstrap.Toast.getOrCreateInstance($('toast'), { delay: 2500 }).show();
}

// ----- Fejléc és alapadatok -----

function renderHeader() {
  document.title = `${band.name} – Bandify`;

  $('cover').style.cssText = bandImageStyle(band.id, band.coverUrl);
  $('avatar').style.cssText = bandImageStyle(band.id, band.avatarUrl) + (band.avatarUrl ? '' : 'background-size:320%;');
  $('avatar').setAttribute('aria-label', `${band.name} profilképe`);

  $('bandName').textContent = band.name;
  $('verified').classList.toggle('d-none', !band.verified);
  $('bandTags').innerHTML = band.styles.map(s => `<a class="tag" href="zenekarok.html?style=${encodeURIComponent(s)}">${escapeHtml(s)}</a>`).join('');
  $('bandLoc').textContent = band.founded ? `${band.city} • ${band.founded}` : band.city;
  $('bandShort').textContent = band.short || '';

  $('infoPrice').textContent = priceText(band);
  $('infoTravel').textContent = `max. ${band.travel} km`;
  $('infoLength').textContent = band.length || '–';
  $('infoEquipment').textContent = band.equipment ? 'Igen' : 'Nem';

  const icons = { facebook: 'bi-facebook', youtube: 'bi-youtube', instagram: 'bi-instagram', spotify: 'bi-spotify' };
  const names = { facebook: 'Facebook', youtube: 'YouTube', instagram: 'Instagram', spotify: 'Spotify' };
  $('socials').innerHTML = Object.entries(band.socials || {})
    .filter(([key, url]) => url && icons[key])
    .map(([key, url]) => `
      <a class="social-btn ${key}" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" aria-label="${names[key]}" title="${names[key]}">
        <i class="bi ${icons[key]}"></i>
      </a>`).join('');

  $('ratingValue').textContent = band.reviewCount ? band.rating.toFixed(1) : '–';
  $('ratingCount').textContent = `(${band.reviewCount} értékelés)`;

  $('videoCount').textContent = videos.length;
  $('photoCount').textContent = photos.length;
  $('reviewCount').textContent = band.reviewCount;

  updateFavButton();
}

function updateFavButton() {
  const isFav = Favorites.has(band.id);
  const btn = $('favBtn');
  btn.classList.toggle('active', isFav);
  btn.setAttribute('aria-pressed', isFav);
  btn.setAttribute('aria-label', isFav ? 'Eltávolítás a kedvencekből' : 'Hozzáadás a kedvencekhez');
  btn.querySelector('i').className = `bi ${isFav ? 'bi-heart-fill' : 'bi-heart'}`;
}

// ----- Bemutatkozás fül -----

function videoCard(v, index, cols = 'col-sm-6 col-lg-4') {
  return `
    <div class="${cols}">
      <button type="button" class="video-card" data-video="${index}" aria-label="Videó lejátszása: ${escapeHtml(v.title)}">
        <div class="video-thumb">
          ${v.thumbnailUrl
            ? `<div class="thumb-img" style="background-image:url('${v.thumbnailUrl}')"></div>`
            : '<div class="thumb-img no-thumb"><i class="bi bi-film"></i></div>'}
          <span class="play-icon"><i class="bi bi-play-fill"></i></span>
          ${v.durationSeconds ? `<span class="video-duration">${formatDuration(v.durationSeconds)}</span>` : ''}
        </div>
        <div class="video-title">${escapeHtml(v.title)}</div>
        <div class="video-meta">${numFmt.format(v.views)} megtekintés • ${dateFmt.format(new Date(v.createdAt))}</div>
      </button>
    </div>`;
}

function reviewCard(r) {
  return `
    <article class="review-card">
      <div class="review-head">
        <div>
          <div class="review-author">${escapeHtml(r.author)}</div>
          <div class="review-stars" aria-label="${r.stars} csillag">${stars(r.stars)}</div>
        </div>
        <span class="review-date">${dateFmt.format(new Date(r.createdAt))}</span>
      </div>
      <p class="review-text">${escapeHtml(r.text)}</p>
    </article>`;
}

function renderAbout() {
  $('aboutText').textContent = band.about || 'A zenekar még nem írt bemutatkozást.';

  $('memberList').innerHTML = band.members.length
    ? band.members.map(m => `
      <li>
        <span class="member-initials" aria-hidden="true">${escapeHtml(initials(m.name))}</span>
        <div><strong>${escapeHtml(m.name)}</strong><small>${escapeHtml(m.role || '')}</small></div>
      </li>`).join('')
    : '<li class="text-secondary">Nincsenek megadva tagok.</li>';

  // Kiemelt videó: amit a zenekar kiválasztott, különben a legújabb
  const featuredIndex = Math.max(0, videos.findIndex(v => v.featured));
  $('featuredVideo').innerHTML = videos.length
    ? `<div class="row">${videoCard(videos[featuredIndex], featuredIndex, 'col-12')}</div>`
    : '<p class="text-secondary mb-0">Még nincs feltöltött videó.</p>';

  const latest = band.latestReview;
  $('latestReview').innerHTML = latest
    ? reviewCard(latest).replace('review-card', 'review-card p-0 border-0 bg-transparent')
      + '<button type="button" class="btn btn-link link-accent p-0 mt-2" id="allReviewsBtn">Összes értékelés <i class="bi bi-arrow-right"></i></button>'
    : '<p class="text-secondary mb-0">Még nincs értékelés.</p>';
}

// ----- Videók, képek, értékelések fülek -----

function renderVideos() {
  $('videoGrid').innerHTML = videos.length
    ? videos.map((v, i) => videoCard(v, i)).join('')
    : '<p class="text-secondary">Még nincs feltöltött videó.</p>';
}

function renderPhotos() {
  $('photoGrid').innerHTML = photos.length
    ? photos.map((p, i) => `
      <button type="button" class="photo-item" data-photo="${i}" aria-label="Kép megnyitása: ${escapeHtml(p.title)}">
        <div class="thumb-img" style="background-image:url('${p.url}')"></div>
        <span class="photo-caption">${escapeHtml(p.title)}</span>
      </button>`).join('')
    : '<p class="text-secondary">Még nincs feltöltött kép.</p>';
}

function renderReviews() {
  const avg = band.reviewCount ? band.rating : 0;
  $('ratingBig').textContent = band.reviewCount ? avg.toFixed(1) : '–';
  $('ratingStars').innerHTML = stars(avg);
  $('ratingStars').setAttribute('aria-label', `${avg.toFixed(1)} az 5-ből`);
  $('ratingTotal').textContent = `${band.reviewCount} értékelés alapján`;

  const counts = [5, 4, 3, 2, 1].map(s => reviews.distribution[s] || 0);
  const max = Math.max(1, ...counts);
  $('ratingBars').innerHTML = [5, 4, 3, 2, 1].map((s, i) => `
    <div class="rating-bar-row">
      <span>${s}<i class="bi bi-star-fill text-warning ms-1" style="font-size:.6rem"></i></span>
      <div class="rating-bar"><span style="width:${(counts[i] / max) * 100}%"></span></div>
      <span>${counts[i]}</span>
    </div>`).join('');

  $('reviewList').innerHTML = reviews.items.length
    ? reviews.items.map(reviewCard).join('')
      + (reviews.total > reviews.items.length ? `<p class="text-secondary small">A legutóbbi ${reviews.items.length} értékelés látszik.</p>` : '')
    : '<p class="text-secondary">Még nincs értékelés.</p>';
}

// ----- Média néző -----

let media = { type: null, index: 0 };

function showMedia() {
  const isVideo = media.type === 'video';
  const list = isVideo ? videos : photos;
  const item = list[media.index];

  $('mediaTitle').textContent = item.title;
  $('mediaInfo').textContent = isVideo
    ? `${numFmt.format(item.views)} megtekintés • ${dateFmt.format(new Date(item.createdAt))}${item.durationSeconds ? ' • ' + formatDuration(item.durationSeconds) : ''}`
    : `${media.index + 1} / ${list.length}${item.description ? ' • ' + item.description : ''}`;

  $('mediaView').innerHTML = isVideo
    ? `<video src="${item.url}" controls autoplay playsinline ${item.thumbnailUrl ? `poster="${item.thumbnailUrl}"` : ''}></video>`
    : `<img src="${item.url}" alt="${escapeHtml(item.title)}">`;

  $('mediaPrev').disabled = media.index === 0;
  $('mediaNext').disabled = media.index === list.length - 1;

  // Megtekintés rögzítése a szerveren
  if (isVideo) {
    api(`/media/${item.id}/views`, { method: 'POST' }).then(() => { item.views++; }).catch(() => {});
  }
}

function openMedia(type, index) {
  media = { type, index };
  showMedia();
  bootstrap.Modal.getOrCreateInstance($('mediaModal')).show();
}

// ----- Meghívás -----

function todayStr() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

function updateFeeHint() {
  const type = $('evFeeType').value;
  $('feeAmountWrap').classList.toggle('d-none', type !== 'amount');

  const hint = $('feeHint');
  const amount = Number($('evFee').value) || 0;
  hint.classList.remove('warn');

  if (band.priceType === 'free') {
    hint.textContent = 'Ez a zenekar ingyenes fellépést is vállal.';
  } else if (band.priceType === 'deal') {
    hint.textContent = 'A zenekar díja megegyezés szerint alakul.';
  } else if (type === 'free' || (type === 'amount' && amount > 0 && amount < band.price)) {
    hint.textContent = `Figyelem: a zenekar díja ${numFmt.format(band.price)} Ft-tól indul, ezért lehet, hogy elutasítja az ajánlatot.`;
    hint.classList.add('warn');
  } else {
    hint.textContent = `A zenekar díja: ${numFmt.format(band.price)} Ft-tól.`;
  }
}

function setInvalid(input, invalid) {
  input.classList.toggle('is-invalid', invalid);
  return !invalid;
}

function validateInvite() {
  let ok = true;
  ok = setInvalid($('evName'), !$('evName').value.trim()) && ok;
  ok = setInvalid($('evPlace'), !$('evPlace').value.trim()) && ok;
  ok = setInvalid($('evTime'), !$('evTime').value) && ok;

  const date = $('evDate').value;
  ok = setInvalid($('evDate'), !date || date < todayStr()) && ok;

  if ($('evFeeType').value === 'amount') {
    ok = setInvalid($('evFee'), !(Number($('evFee').value) >= 1000)) && ok;
  } else {
    setInvalid($('evFee'), false);
  }
  return ok;
}

function feeText(type, amount) {
  if (type === 'free') return 'Ingyenes';
  if (type === 'deal') return 'Megegyezés szerint';
  return `${numFmt.format(amount)} Ft`;
}

// Meghívást csak bejelentkezett szervező (zenekarkereső) küldhet
function inviteBlockedReason() {
  const s = Session.get();
  if (!s) return 'login';
  if (s.accountType !== 'organizer') return 'band';
  return null;
}

function showInviteGate() {
  const reason = inviteBlockedReason();
  const gate = $('inviteGate');
  gate.classList.toggle('d-none', !reason);
  $('inviteForm').classList.toggle('d-none', !!reason);
  if (reason === 'login') {
    const next = encodeURIComponent(`profil.html?id=${band.id}&invite=1`);
    gate.innerHTML = `
      <i class="bi bi-person-lock"></i>
      <h3>Jelentkezz be a meghíváshoz</h3>
      <p>Meghívást zenekarkereső (szervező) fiókkal tudsz küldeni.</p>
      <a href="auth.html?mode=login&next=${next}" class="btn btn-primary-glow w-100">Bejelentkezés</a>
      <a href="auth.html?type=kereso&next=${next}" class="btn btn-outline-light w-100 mt-2">Regisztráció szervezőként</a>`;
  } else if (reason === 'band') {
    gate.innerHTML = `
      <i class="bi bi-music-note-beamed"></i>
      <h3>Zenekar fiókkal vagy bejelentkezve</h3>
      <p>Meghívást csak zenekarkereső fiókkal lehet küldeni.</p>`;
  }
}

async function submitInvite(e) {
  e.preventDefault();
  if (!validateInvite()) {
    $('inviteForm').querySelector('.is-invalid').focus();
    return;
  }

  const btn = $('inviteForm').querySelector('button[type="submit"]');
  btn.disabled = true;

  let inv;
  try {
    inv = await api('/invitations', {
      method: 'POST',
      body: {
        bandId: band.id,
        event: $('evName').value.trim(),
        date: $('evDate').value,
        time: $('evTime').value,
        place: $('evPlace').value.trim(),
        length: $('evLength').value,
        feeType: $('evFeeType').value,
        fee: Number($('evFee').value) || null,
        message: $('evMsg').value.trim()
      }
    });
  } catch (err) {
    btn.disabled = false;
    const shown = showFieldErrors(err, { event: $('evName'), date: $('evDate'), time: $('evTime'), place: $('evPlace'), fee: $('evFee'), message: $('evMsg') });
    if (!shown) showToast(err.message);
    if (err.status === 401) showInviteGate();
    return;
  }
  btn.disabled = false;

  const rows = [
    ['Esemény', inv.event],
    ['Időpont', `${dateFmt.format(new Date(inv.date + 'T00:00:00'))}, ${inv.time}`],
    ['Helyszín', inv.place],
    ['Hossz', inv.length],
    ['Díj', feeText(inv.feeType, inv.fee)],
    ['Állapot', 'Függőben']
  ];
  $('inviteSummary').innerHTML = rows.map(([k, v]) => `<div><span>${k}</span><strong>${escapeHtml(v)}</strong></div>`).join('');

  $('inviteForm').classList.add('d-none');
  $('inviteSuccess').classList.remove('d-none');
}

function resetInvite() {
  $('inviteForm').reset();
  $('inviteForm').querySelectorAll('.is-invalid').forEach(el => el.classList.remove('is-invalid'));
  $('evTime').value = '20:00';
  $('msgCount').textContent = '0';
  updateFeeHint();
  $('inviteSuccess').classList.add('d-none');
  $('inviteForm').classList.remove('d-none');
  showInviteGate();
}

// ----- Indulás -----

async function loadBand(id) {
  const [b, m, r] = await Promise.all([
    api(`/bands/${id}`),
    api(`/bands/${id}/media`),
    api(`/bands/${id}/reviews`, { query: { size: 50 } }),
    Favorites.init()
  ]);
  band = b;
  videos = m.filter(x => x.type === 'video');
  photos = m.filter(x => x.type === 'image');
  reviews = r;
}

document.addEventListener('DOMContentLoaded', async () => {
  const id = Number(new URLSearchParams(location.search).get('id'));

  try {
    if (!id) throw new ApiError(404, null);
    await loadBand(id);
  } catch (err) {
    $('notFound').classList.remove('d-none');
    if (err.status !== 404) $('notFound').innerHTML = apiErrorHtml(err);
    return;
  }

  $('profile').classList.remove('d-none');
  renderHeader();
  renderAbout();
  renderVideos();
  renderPhotos();
  renderReviews();

  // Kedvenc és megosztás
  $('favBtn').addEventListener('click', () => {
    const isFav = Favorites.toggle(band.id);
    updateFavButton();
    showToast(isFav ? 'Hozzáadva a kedvencekhez' : 'Eltávolítva a kedvencek közül');
  });
  $('shareBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      showToast('Link a vágólapra másolva');
    } catch {
      showToast('Nem sikerült másolni. A címsorból kimásolhatod a linket.');
    }
  });

  // Értékelésekre ugrás
  const openReviews = e => {
    e.preventDefault();
    bootstrap.Tab.getOrCreateInstance($('tab-reviews-btn')).show();
    $('tab-reviews-btn').scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  $('ratingLink').addEventListener('click', openReviews);
  document.addEventListener('click', e => {
    if (e.target.closest('#allReviewsBtn')) openReviews(e);
  });

  // Videók és képek megnyitása
  document.addEventListener('click', e => {
    const v = e.target.closest('[data-video]');
    if (v) openMedia('video', Number(v.dataset.video));
    const p = e.target.closest('[data-photo]');
    if (p) openMedia('photo', Number(p.dataset.photo));
  });
  $('mediaPrev').addEventListener('click', () => { media.index--; showMedia(); });
  $('mediaNext').addEventListener('click', () => { media.index++; showMedia(); });
  $('mediaModal').addEventListener('keydown', e => {
    const list = media.type === 'video' ? videos : photos;
    if (e.key === 'ArrowLeft' && media.index > 0) { media.index--; showMedia(); }
    if (e.key === 'ArrowRight' && media.index < list.length - 1) { media.index++; showMedia(); }
  });
  // Bezáráskor a videó leáll, és a megtekintésszám frissül
  $('mediaModal').addEventListener('hidden.bs.modal', () => {
    $('mediaView').innerHTML = '';
    if (media.type === 'video') { renderVideos(); renderAbout(); }
  });

  // Meghívás űrlap
  $('inviteBand').textContent = band.name;
  $('evDate').min = todayStr();
  $('evFeeType').addEventListener('change', updateFeeHint);
  $('evFee').addEventListener('input', updateFeeHint);
  $('evMsg').addEventListener('input', () => { $('msgCount').textContent = $('evMsg').value.length; });
  $('inviteForm').addEventListener('input', e => e.target.classList.remove('is-invalid'));
  $('inviteForm').addEventListener('submit', submitInvite);
  $('newInviteBtn').addEventListener('click', resetInvite);
  updateFeeHint();
  showInviteGate();

  // ?invite=1 esetén a meghívás panel rögtön nyitva
  if (new URLSearchParams(location.search).get('invite') === '1') {
    bootstrap.Offcanvas.getOrCreateInstance($('invitePanel')).show();
  }
});
