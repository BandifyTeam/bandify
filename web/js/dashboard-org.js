// ===== Bandify – szervező (zenekarkereső) fiók nézetei =====

const OrgViews = (() => {
  let inviteFilter = 'all';
  let inviteSearch = '';

  // ----- Adatok (szerverről) -----

  let invites = [];          // GET /api/invitations
  let bandImages = {};       // zenekar id -> kép URL (a sorok képeihez)

  async function loadInvites() {
    const list = await api('/invitations');
    invites = list.sort((a, b) => a.date.localeCompare(b.date));

    // A meghívott zenekarok képei (egy kéréssel)
    const ids = [...new Set(invites.map(i => i.bandId).filter(Boolean))].filter(id => !(id in bandImages));
    if (ids.length) {
      try {
        const page = await api('/bands', { query: { ids: ids.join(','), size: 48 } });
        page.items.forEach(b => { bandImages[b.id] = b.coverUrl || b.avatarUrl || null; });
      } catch { /* kép nélkül is megy */ }
    }
    return invites;
  }

  function bandThumb(bandId, url, cls = 'row-avatar') {
    if (!bandId) return `<div class="${cls} placeholder-avatar"><i class="bi bi-music-note"></i></div>`;
    return `<div class="${cls}" style="${bandImageStyle(bandId, url)}"></div>`;
  }

  // ----- Meghívás lista -----

  function inviteRows(list) {
    return list.map(inv => {
      return `
        <div class="invite-row">
          ${bandThumb(inv.bandId, bandImages[inv.bandId])}
          <div class="invite-main">
            <strong>${escapeHtml(inv.bandName)}</strong>
            <small>${escapeHtml(inv.event)} • ${escapeHtml(inv.place)}</small>
          </div>
          <div class="invite-date">${formatDate(inv.date)} • ${escapeHtml(inv.time)}</div>
          <div class="invite-status">${statusBadge(inv.status)}</div>
          <button type="button" class="btn btn-sm btn-ghost" data-invite="${inv.id}">Részletek <i class="bi bi-arrow-right"></i></button>
        </div>`;
    }).join('');
  }

  function invitesBlock(list, { limit = 0, withSearch = false } = {}) {
    const counts = {
      all: list.length,
      pending: list.filter(i => i.status === 'pending').length,
      accepted: list.filter(i => i.status === 'accepted').length,
      declined: list.filter(i => i.status === 'declined' || i.status === 'cancelled').length,
      done: list.filter(i => i.status === 'done').length
    };

    let filtered = list.filter(i => {
      if (inviteFilter === 'all') return true;
      if (inviteFilter === 'declined') return i.status === 'declined' || i.status === 'cancelled';
      return i.status === inviteFilter;
    });
    const q = inviteSearch.trim().toLowerCase();
    if (withSearch && q) {
      filtered = filtered.filter(i => (i.bandName + ' ' + i.event + ' ' + i.place).toLowerCase().includes(q));
    }
    const shown = limit ? filtered.slice(0, limit) : filtered;

    return `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        ${pillTabs([
          ['all', 'Összes', counts.all],
          ['pending', 'Függőben', counts.pending],
          ['accepted', 'Elfogadva', counts.accepted],
          ['declined', 'Elutasítva', counts.declined],
          ['done', 'Teljesítve', counts.done]
        ], inviteFilter, 'data-filter')}
        ${withSearch ? `
          <div class="nav-search mini-search">
            <i class="bi bi-search" aria-hidden="true"></i>
            <input type="search" class="form-control" id="inviteSearch" placeholder="Keresés..." value="${escapeHtml(inviteSearch)}" aria-label="Keresés a meghívások között">
          </div>` : ''}
      </div>
      <div class="invite-list">
        ${shown.length ? inviteRows(shown) : emptyState('bi-envelope', 'Nincs meghívás', 'Ebben a kategóriában még nincs meghívásod.', '<a href="zenekarok.html" class="btn btn-primary-glow btn-sm">Zenekarok böngészése</a>')}
      </div>
      ${limit && filtered.length > limit ? `<a href="#meghivasok" class="link-accent d-inline-block mt-3">Összes meghívás (${filtered.length}) <i class="bi bi-arrow-right"></i></a>` : ''}`;
  }

  function bindInviteBlock(container, rerenderBlock) {
    container.addEventListener('click', e => {
      const f = e.target.closest('[data-filter]');
      if (f) {
        inviteFilter = f.dataset.filter;
        rerenderBlock();
        return;
      }
      const d = e.target.closest('[data-invite]');
      if (d) openInvite(Number(d.dataset.invite));
    });
  }

  // ----- Meghívás részletei -----

  function openInvite(id) {
    const inv = invites.find(i => i.id === id);
    if (!inv) return;

    const rows = [
      ['Zenekar', inv.bandId ? `<a href="profil.html?id=${inv.bandId}" class="link-accent">${escapeHtml(inv.bandName)}</a>` : `${escapeHtml(inv.bandName)} <small class="text-secondary">(törölt fiók)</small>`],
      ['Esemény', escapeHtml(inv.event)],
      ['Időpont', `${longDateFmt.format(new Date(inv.date + 'T00:00:00'))}, ${escapeHtml(inv.time)}`],
      ['Helyszín', escapeHtml(inv.place)],
      ['Fellépés hossza', escapeHtml(inv.length || '–')],
      ['Felajánlott díj', escapeHtml(feeText(inv))],
      ['Állapot', statusBadge(inv.status)]
    ];

    let footer = '<button type="button" class="btn btn-outline-light" data-bs-dismiss="modal">Bezárás</button>';
    if (inv.status === 'pending') footer = '<button type="button" class="btn btn-outline-danger me-auto" id="cancelInvite">Meghívás visszavonása</button>' + footer;
    if (inv.status === 'done' && !inv.reviewed) footer = '<button type="button" class="btn btn-primary-glow" id="reviewInvite"><i class="bi bi-star me-1"></i>Értékelés írása</button>' + footer;

    modal.open({
      title: 'Meghívás részletei',
      body: `
        <dl class="detail-list">
          ${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}
        </dl>
        ${inv.message ? `<div class="detail-msg"><span>A te üzeneted</span><p>${escapeHtml(inv.message)}</p></div>` : ''}
        ${inv.reply ? `<div class="detail-msg reply"><span>A zenekar válasza</span><p>${escapeHtml(inv.reply)}</p></div>` : ''}
        ${inv.reviewed ? '<p class="small text-secondary mb-0 mt-3"><i class="bi bi-check2-circle text-success"></i> Ezt a fellépést már értékelted.</p>' : ''}`,
      footer
    });

    $('cancelInvite')?.addEventListener('click', async () => {
      try {
        await api(`/invitations/${inv.id}/cancel`, { method: 'POST' });
      } catch (err) {
        toast(err.message);
        return;
      }
      modal.close();
      toast('Meghívás visszavonva');
      rerender();
    });
    $('reviewInvite')?.addEventListener('click', () => openReview(inv.id));
  }

  function openReview(id) {
    const inv = invites.find(i => i.id === id);

    modal.open({
      title: `Értékelés: ${inv.bandName}`,
      body: `
        <form id="reviewForm" novalidate>
          <p class="text-secondary small">${escapeHtml(inv.event)} • ${formatDate(inv.date)}</p>
          <fieldset class="star-input mb-3">
            <legend class="form-label">Hány csillagot adsz?</legend>
            ${[5, 4, 3, 2, 1].map(n => `
              <input type="radio" name="stars" id="star${n}" value="${n}" ${n === 5 ? 'checked' : ''}>
              <label for="star${n}" title="${n} csillag"><i class="bi bi-star-fill"></i><span class="visually-hidden">${n} csillag</span></label>`).join('')}
          </fieldset>
          <label class="form-label" for="reviewText">Vélemény</label>
          <textarea class="form-control" id="reviewText" rows="4" maxlength="600" placeholder="Hogy sikerült a fellépés?"></textarea>
          <div class="invalid-feedback">Írj legalább pár szót (min. 10 karakter).</div>
        </form>`,
      footer: `
        <button type="button" class="btn btn-outline-light" data-bs-dismiss="modal">Mégse</button>
        <button type="submit" form="reviewForm" class="btn btn-primary-glow">Értékelés küldése</button>`
    });

    $('reviewForm').addEventListener('submit', async e => {
      e.preventDefault();
      const text = $('reviewText').value.trim();
      if (text.length < 10) {
        $('reviewText').classList.add('is-invalid');
        return;
      }
      const stars = Number(document.querySelector('input[name="stars"]:checked').value);
      try {
        await api(`/invitations/${inv.id}/review`, { method: 'POST', body: { stars, text } });
      } catch (err) {
        toast(err.message);
        return;
      }
      modal.close();
      toast('Köszönjük az értékelést!');
      rerender();
    });
  }

  // ----- Kedvencek -----

  function favoritesPanel(favs) {
    return `
      <section class="dash-card h-100">
        <div class="d-flex justify-content-between align-items-center mb-3">
          <h2 class="dash-card-title mb-0">Kedvenc zenekaraid</h2>
          <a href="#kedvencek" class="link-accent small">Összes megtekintése <i class="bi bi-arrow-right"></i></a>
        </div>
        ${favs.length ? `
          <div class="fav-circles">
            ${favs.slice(0, 6).map(b => `
              <div class="fav-circle">
                <a href="profil.html?id=${b.id}" class="fav-circle-img" aria-label="${escapeHtml(b.name)} profilja">
                  ${bandThumb(b.id, b.coverUrl || b.avatarUrl, 'circle-img')}
                </a>
                <a href="profil.html?id=${b.id}" class="fav-circle-name">${escapeHtml(b.name)}</a>
                <button type="button" class="fav-circle-btn" data-unfav="${b.id}" aria-label="${escapeHtml(b.name)} eltávolítása a kedvencekből" title="Eltávolítás">
                  <i class="bi bi-heart-fill"></i>
                </button>
              </div>`).join('')}
          </div>` : emptyState('bi-heart', 'Még nincs kedvenced', 'A zenekarok kártyáján a szív ikonnal mentheted el őket.', '<a href="zenekarok.html" class="btn btn-primary-glow btn-sm">Zenekarok böngészése</a>')}
      </section>`;
  }

  // ----- Nézetek -----

  async function dashboard(view) {
    const [list, favs] = await Promise.all([loadInvites(), Favorites.bands()]);
    let favList = favs;
    const profile = { name: Session.get().displayName };
    const stat = (icon, label, value, cls = '') => `
      <div class="col-6 col-xl-3">
        <div class="stat-card ${cls}">
          <i class="bi ${icon}"></i>
          <div><strong>${value}</strong><span>${label}</span></div>
        </div>
      </div>`;

    const draw = () => {
      view.innerHTML = `
        <div class="dash-head">
          <div>
            <h1>Szia${profile.name ? ', ' + escapeHtml(profile.name) : ''}!</h1>
            <p class="text-secondary mb-0">Itt látod a meghívásaid állapotát és a kedvenc zenekaraidat.</p>
          </div>
          <a href="zenekarok.html" class="btn btn-primary-glow"><i class="bi bi-search me-2"></i>Zenekar keresése</a>
        </div>

        <div class="row g-3 mb-4">
          ${stat('bi-envelope-paper', 'Összes meghívás', list.length)}
          ${stat('bi-hourglass-split', 'Függőben', list.filter(i => i.status === 'pending').length, 'st-pending-card')}
          ${stat('bi-check2-circle', 'Elfogadva', list.filter(i => i.status === 'accepted').length, 'st-accepted-card')}
          ${stat('bi-heart', 'Kedvenc zenekar', Favorites.load().length)}
        </div>

        <div class="row g-4">
          <div class="col-xxl-8">
            <section class="dash-card">
              <h2 class="dash-card-title">Meghívásaim</h2>
              <div id="inviteBlock">${invitesBlock(list, { limit: 5 })}</div>
            </section>
          </div>
          <div class="col-xxl-4" id="favPanel">${favoritesPanel(favList)}</div>
        </div>`;
    };

    draw();
    bindInviteBlock(view, () => { $('inviteBlock').innerHTML = invitesBlock(invites, { limit: 5 }); });
    view.addEventListener('click', e => {
      const btn = e.target.closest('[data-unfav]');
      if (!btn) return;
      const id = Number(btn.dataset.unfav);
      Favorites.toggle(id);
      favList = favList.filter(b => b.id !== id);
      $('favPanel').innerHTML = favoritesPanel(favList);
      renderSidebar();
      toast('Eltávolítva a kedvencek közül');
    });
  }

  async function invitesView(view) {
    await loadInvites();
    const draw = () => {
      $('inviteBlock').innerHTML = invitesBlock(invites, { withSearch: true });
      const input = $('inviteSearch');
      input.addEventListener('input', () => {
        inviteSearch = input.value;
        const pos = input.selectionStart;
        draw();
        $('inviteSearch').focus();
        $('inviteSearch').setSelectionRange(pos, pos);
      });
    };

    view.innerHTML = `
      <div class="dash-head">
        <div>
          <h1>Meghívásaim</h1>
          <p class="text-secondary mb-0">Az összes elküldött meghívásod és a zenekarok válaszai.</p>
        </div>
        <a href="zenekarok.html" class="btn btn-primary-glow"><i class="bi bi-plus-lg me-2"></i>Új meghívás</a>
      </div>
      <section class="dash-card"><div id="inviteBlock"></div></section>`;
    draw();
    bindInviteBlock(view, draw);
  }

  async function favorites(view) {
    let favs = await Favorites.bands();
    const draw = () => {
      $('favGrid').innerHTML = favs.length
        ? `<div class="row g-3 g-xl-4">${favs.map(b => bandCard(b, '', 'col-sm-6 col-lg-4 col-xxl-3')).join('')}</div>`
        : emptyState('bi-heart', 'Még nincs kedvenced', 'Böngéssz a zenekarok között, és a szív ikonnal mentsd el, akik tetszenek.', '<a href="zenekarok.html" class="btn btn-primary-glow btn-sm">Zenekarok böngészése</a>');
    };
    view.innerHTML = `
      <div class="dash-head"><div><h1>Kedvencek</h1><p class="text-secondary mb-0">Az elmentett zenekaraid egy helyen.</p></div></div>
      <div id="favGrid"></div>`;
    draw();
    bindFavoriteButtons($('favGrid'), (id, isFav) => {
      renderSidebar();
      if (!isFav) {
        favs = favs.filter(b => b.id !== id);
        draw();
        toast('Eltávolítva a kedvencek közül');
      }
    });
  }

  async function profile(view) {
    const p = await api('/me/organizer');
    const types = Meta.data.orgTypes;

    view.innerHTML = `
      <div class="dash-head"><div><h1>Profilom</h1><p class="text-secondary mb-0">Ezeket az adatokat látják a zenekarok, amikor meghívást kapnak tőled.</p></div></div>
      <div class="row g-4">
        <div class="col-xl-8">
          <form class="dash-card" id="orgForm" novalidate>
            <div class="row g-3">
              <div class="col-md-7">
                <label class="form-label" for="orgName">Név / szervezet neve *</label>
                <input type="text" class="form-control" id="orgName" maxlength="80" value="${escapeHtml(p.name || '')}" required>
                <div class="invalid-feedback">Add meg a neved vagy a szervezet nevét.</div>
              </div>
              <div class="col-md-5">
                <label class="form-label" for="orgType">Típus</label>
                <select class="form-select" id="orgType">
                  ${types.map(t => `<option ${t === p.orgType ? 'selected' : ''}>${t}</option>`).join('')}
                </select>
              </div>
              <div class="col-md-6">
                <label class="form-label" for="orgCity">Város</label>
                <select class="form-select" id="orgCity">
                  ${allCities().map(c => `<option ${c === p.city ? 'selected' : ''}>${c}</option>`).join('')}
                </select>
              </div>
              <div class="col-md-6">
                <label class="form-label" for="orgPhone">Telefonszám (csak elfogadott meghívás után látható)</label>
                <input type="tel" class="form-control" id="orgPhone" maxlength="20" value="${escapeHtml(p.phone || '')}" placeholder="+36 30 123 4567">
              </div>
              <div class="col-12">
                <label class="form-label" for="orgAbout">Rövid bemutatkozás</label>
                <textarea class="form-control" id="orgAbout" rows="4" maxlength="400" placeholder="Milyen helyszín vagy, milyen eseményeket szervezel?">${escapeHtml(p.about || '')}</textarea>
              </div>
            </div>
            <div class="d-flex justify-content-end mt-4">
              <button type="submit" class="btn btn-primary-glow px-4">Mentés</button>
            </div>
          </form>
        </div>
        <div class="col-xl-4">
          <section class="dash-card text-center" id="orgPreview"></section>
        </div>
      </div>`;

    const preview = () => {
      const name = $('orgName').value.trim() || 'Névtelen szervező';
      $('orgPreview').innerHTML = `
        <p class="small text-secondary text-uppercase fw-semibold mb-3">Így látnak a zenekarok</p>
        <div class="org-avatar">${escapeHtml(name[0].toUpperCase())}</div>
        <h3 class="h5 fw-bold mt-3 mb-1">${escapeHtml(name)}</h3>
        <p class="text-secondary small mb-2">${escapeHtml($('orgType').value)} • ${escapeHtml($('orgCity').value)}</p>
        <p class="small mb-0">${escapeHtml($('orgAbout').value.trim() || 'Még nincs bemutatkozás.')}</p>`;
    };
    preview();
    $('orgForm').addEventListener('input', preview);
    $('orgForm').addEventListener('change', preview);

    $('orgForm').addEventListener('submit', async e => {
      e.preventDefault();
      const name = $('orgName').value.trim();
      $('orgName').classList.toggle('is-invalid', !name);
      if (!name) return;
      try {
        await api('/me/organizer', {
          method: 'PUT',
          body: {
            name,
            orgType: $('orgType').value,
            city: $('orgCity').value,
            phone: $('orgPhone').value.trim(),
            about: $('orgAbout').value.trim()
          }
        });
      } catch (err) {
        if (!showFieldErrors(err, { name: $('orgName'), phone: $('orgPhone'), about: $('orgAbout') })) toast(err.message);
        return;
      }
      await refreshSidebar();
      toast('Profil mentve');
    });
  }

  return {
    routes: {
      iranyitopult: { label: 'Irányítópult', icon: 'bi-grid-1x2', render: dashboard },
      kedvencek: { label: 'Kedvencek', icon: 'bi-heart', render: favorites, badge: () => Favorites.load().length || '' },
      meghivasok: { label: 'Meghívások', icon: 'bi-envelope-paper', render: invitesView },
      profilom: { label: 'Profilom', icon: 'bi-person', render: profile },
      beallitasok: { label: 'Beállítások', icon: 'bi-gear', render: renderSettings }
    }
  };
})();
