// ===== Bandify – zenekar fiók nézetei =====

const BandViews = (() => {
  let mediaTab = 'video';
  let incomingFilter = 'all';
  const uploadQueue = [];

  const IMAGE_TYPES = MEDIA_LIMITS.image.types;

  // =========================================================
  //  PROFILOM – profil szerkesztése
  // =========================================================

  function profileCompleteness(p, hasAvatar, hasCover) {
    const checks = [
      !!p.name, !!p.short, (p.about || '').length >= 50, (p.styles || []).length > 0,
      (p.members || []).length > 0, hasAvatar, hasCover,
      Object.values(p.socials || {}).some(Boolean)
    ];
    return Math.round(checks.filter(Boolean).length / checks.length * 100);
  }

  function memberRow(m = { name: '', role: '' }) {
    return `
      <div class="member-row">
        <input type="text" class="form-control" name="memberName" placeholder="Név" maxlength="60" value="${escapeHtml(m.name)}" aria-label="Tag neve">
        <input type="text" class="form-control" name="memberRole" placeholder="Hangszer / szerep" maxlength="40" value="${escapeHtml(m.role)}" aria-label="Hangszer">
        <button type="button" class="btn btn-icon" data-remove-member aria-label="Tag törlése"><i class="bi bi-trash"></i></button>
      </div>`;
  }

  async function profile(view) {
    const p = await api('/me/band');
    p.styles = p.styles || [];
    p.members = p.members || [];
    p.socials = p.socials || {};
    Object.keys(p.socials).forEach(k => { if (!p.socials[k]) p.socials[k] = ''; });

    // A még el nem mentett képek (mentéskor kerülnek az adatbázisba)
    const pending = { avatar: undefined, cover: undefined };

    view.innerHTML = `
      <div class="dash-head">
        <div>
          <h1>Profilom</h1>
          <p class="text-secondary mb-0">Ezt látják a szervezők a nyilvános profilodon.</p>
        </div>
        <div class="completeness" id="completeness"></div>
      </div>

      <form id="bandForm" novalidate>
        <!-- Borító és profilkép -->
        <section class="dash-card p-0 overflow-hidden mb-4">
          <div class="edit-cover" id="coverPreview">
            <label class="edit-cover-btn">
              <i class="bi bi-camera"></i> Borítókép módosítása
              <input type="file" accept="image/jpeg,image/png,image/webp" id="coverInput" class="visually-hidden">
            </label>
          </div>
          <div class="edit-head">
            <label class="edit-avatar" id="avatarPreview" title="Profilkép módosítása">
              <span class="edit-avatar-overlay"><i class="bi bi-camera"></i></span>
              <input type="file" accept="image/jpeg,image/png,image/webp" id="avatarInput" class="visually-hidden" aria-label="Profilkép feltöltése">
            </label>
            <div>
              <h2 class="h4 fw-bold mb-1" id="previewName"></h2>
              <div class="d-flex flex-wrap gap-1" id="previewTags"></div>
              <small class="text-secondary d-block mt-1">JPG, PNG vagy WebP, max. 5 MB</small>
            </div>
          </div>
        </section>

        <div class="row g-4">
          <div class="col-xl-7">
            <section class="dash-card">
              <h2 class="dash-card-title">Alapadatok</h2>
              <div class="row g-3">
                <div class="col-md-8">
                  <label class="form-label" for="bName">Zenekar neve *</label>
                  <input type="text" class="form-control" id="bName" maxlength="60" value="${escapeHtml(p.name || '')}" required>
                  <div class="invalid-feedback">Add meg a zenekar nevét.</div>
                </div>
                <div class="col-md-4">
                  <label class="form-label" for="bFounded">Alapítás éve</label>
                  <input type="number" class="form-control" id="bFounded" min="1950" max="${new Date().getFullYear()}" value="${escapeHtml(p.founded || '')}">
                  <div class="invalid-feedback">1950 és ${new Date().getFullYear()} között.</div>
                </div>
                <div class="col-md-6">
                  <label class="form-label" for="bCity">Város</label>
                  <select class="form-select" id="bCity">
                    ${allCities().map(c => `<option ${c === p.city ? 'selected' : ''}>${c}</option>`).join('')}
                  </select>
                </div>
                <div class="col-12">
                  <label class="form-label d-flex justify-content-between" for="bShort">
                    <span>Rövid leírás (a keresőben ez látszik)</span><small class="text-secondary"><span id="shortCount">0</span>/200</small>
                  </label>
                  <input type="text" class="form-control" id="bShort" maxlength="200" value="${escapeHtml(p.short || '')}">
                </div>
                <div class="col-12">
                  <label class="form-label d-flex justify-content-between" for="bAbout">
                    <span>Részletes bemutatkozás</span><small class="text-secondary"><span id="aboutCount">0</span>/1500</small>
                  </label>
                  <textarea class="form-control" id="bAbout" rows="6" maxlength="1500" placeholder="Mióta zenéltek, kik vagytok, kik inspirálnak, hol léptetek már fel...">${escapeHtml(p.about || '')}</textarea>
                </div>
              </div>
            </section>

            <section class="dash-card mt-4">
              <h2 class="dash-card-title">Zenestílusok</h2>
              <p class="small text-secondary">Válassz legalább egyet (max. 5).</p>
              <div class="d-flex flex-wrap gap-2" id="styleToggles">
                ${allStyles().map(s => `
                  <button type="button" class="style-chip ${p.styles.includes(s) ? 'selected' : ''}" data-style="${escapeHtml(s)}" aria-pressed="${p.styles.includes(s)}">
                    ${escapeHtml(s)}
                  </button>`).join('')}
              </div>
              <div class="invalid-feedback d-block d-none" id="styleError">Válassz legalább egy stílust.</div>
            </section>

            <section class="dash-card mt-4">
              <div class="d-flex justify-content-between align-items-center mb-3">
                <h2 class="dash-card-title mb-0">Tagok</h2>
                <button type="button" class="btn btn-sm btn-ghost" id="addMember"><i class="bi bi-plus-lg"></i> Tag hozzáadása</button>
              </div>
              <div id="memberRows">${p.members.map(memberRow).join('')}</div>
            </section>
          </div>

          <div class="col-xl-5">
            <section class="dash-card">
              <h2 class="dash-card-title">Fellépési információk</h2>

              <span class="form-label d-block">Díjazás</span>
              <div class="segmented mb-2" role="radiogroup" aria-label="Díjazás">
                ${[['free', 'Ingyenes'], ['deal', 'Megegyezés'], ['amount', 'Fix ár']].map(([v, l]) => `
                  <input type="radio" class="btn-check" name="priceType" id="pt-${v}" value="${v}" ${(p.priceType || 'free') === v ? 'checked' : ''}>
                  <label for="pt-${v}">${l}</label>`).join('')}
              </div>
              <div class="mb-3 ${p.priceType === 'amount' ? '' : 'd-none'}" id="priceWrap">
                <label class="form-label" for="bPrice">Ár (Ft-tól)</label>
                <input type="number" class="form-control" id="bPrice" min="1000" step="1000" value="${escapeHtml(p.price || '')}">
                <div class="invalid-feedback">Adj meg legalább 1 000 Ft-ot.</div>
              </div>

              <label class="form-label d-flex justify-content-between mt-3" for="bTravel">
                <span>Vállalt távolság</span><span class="range-value" id="travelValue"></span>
              </label>
              <input type="range" class="form-range" id="bTravel" min="10" max="300" step="10" value="${p.travel || 50}">

              <label class="form-label mt-3" for="bLength">Fellépés hossza</label>
              <select class="form-select" id="bLength">
                ${Meta.data.performanceLengths.map(l => `<option ${l === p.length ? 'selected' : ''}>${l}</option>`).join('')}
              </select>

              <div class="form-check form-switch mt-3">
                <input class="form-check-input" type="checkbox" role="switch" id="bEquipment" ${p.equipment ? 'checked' : ''}>
                <label class="form-check-label" for="bEquipment">Van saját hangosításunk</label>
              </div>
            </section>

            <section class="dash-card mt-4">
              <h2 class="dash-card-title">Közösségi oldalak</h2>
              ${[['facebook', 'Facebook', 'bi-facebook'], ['youtube', 'YouTube', 'bi-youtube'], ['instagram', 'Instagram', 'bi-instagram'], ['spotify', 'Spotify', 'bi-spotify']].map(([k, l, icon]) => `
                <div class="icon-field mb-2">
                  <i class="bi ${icon} social-${k}" aria-hidden="true"></i>
                  <input type="url" class="form-control" name="social" data-key="${k}" placeholder="${l} link (https://...)" value="${escapeHtml(p.socials[k] || '')}" aria-label="${l} link">
                  <div class="invalid-feedback">https://-sel kezdődő linket adj meg.</div>
                </div>`).join('')}
            </section>
          </div>
        </div>

        <div class="save-bar">
          <span class="text-secondary small" id="saveState">Minden módosítás mentve.</span>
          <button type="submit" class="btn btn-primary-glow px-4">Változások mentése</button>
        </div>
      </form>`;

    // ----- előnézet -----

    let selectedStyles = [...p.styles];

    // src: a szerveren lévő kép URL-je, vagy egy még fel nem töltött fájl
    function setImage(el, src) {
      const url = src instanceof Blob ? blobUrl(src) : src;
      el.style.backgroundImage = url ? `url('${url}')` : '';
      el.classList.toggle('has-image', !!url);
    }

    setImage($('avatarPreview'), p.avatarUrl);
    setImage($('coverPreview'), p.coverUrl);

    function updatePreview() {
      $('previewName').textContent = $('bName').value.trim() || 'Zenekar neve';
      $('previewTags').innerHTML = selectedStyles.map(s => `<span class="tag">${escapeHtml(s)}</span>`).join('') || '<small class="text-secondary">Nincs stílus kiválasztva</small>';
      $('shortCount').textContent = $('bShort').value.length;
      $('aboutCount').textContent = $('bAbout').value.length;
      $('travelValue').textContent = `max. ${$('bTravel').value} km`;
      $('priceWrap').classList.toggle('d-none', currentPriceType() !== 'amount');

      const pct = profileCompleteness(
        { name: $('bName').value.trim(), short: $('bShort').value.trim(), about: $('bAbout').value, styles: selectedStyles, members: readMembers(), socials: readSocials() },
        $('avatarPreview').classList.contains('has-image'),
        $('coverPreview').classList.contains('has-image')
      );
      $('completeness').innerHTML = `
        <div class="d-flex justify-content-between small mb-1"><span>Profil kitöltöttsége</span><strong>${pct}%</strong></div>
        <div class="progress-thin"><span style="width:${pct}%"></span></div>`;
    }

    const currentPriceType = () => view.querySelector('input[name="priceType"]:checked').value;

    function readMembers() {
      return [...view.querySelectorAll('.member-row')].map(r => ({
        name: r.querySelector('[name="memberName"]').value.trim(),
        role: r.querySelector('[name="memberRole"]').value.trim()
      })).filter(m => m.name);
    }

    function readSocials() {
      const out = {};
      view.querySelectorAll('input[name="social"]').forEach(i => { out[i.dataset.key] = i.value.trim(); });
      return out;
    }

    function markDirty() {
      $('saveState').textContent = 'Nem mentett módosítások';
      $('saveState').classList.add('text-warning');
    }

    // ----- képfeltöltés -----

    function handleImage(input, kind, el) {
      const file = input.files[0];
      input.value = '';
      if (!file) return;
      if (!IMAGE_TYPES.includes(file.type)) {
        toast('Csak JPG, PNG vagy WebP képet tölthetsz fel.');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast('A kép túl nagy (max. 5 MB).');
        return;
      }
      pending[kind] = file;
      setImage(el, file);
      updatePreview();
      markDirty();
    }

    $('avatarInput').addEventListener('change', e => handleImage(e.target, 'avatar', $('avatarPreview')));
    $('coverInput').addEventListener('change', e => handleImage(e.target, 'cover', $('coverPreview')));

    // ----- események -----

    $('bandForm').addEventListener('input', () => { updatePreview(); markDirty(); });
    $('bandForm').addEventListener('change', () => { updatePreview(); markDirty(); });

    $('styleToggles').addEventListener('click', e => {
      const chip = e.target.closest('[data-style]');
      if (!chip) return;
      const s = chip.dataset.style;
      if (selectedStyles.includes(s)) {
        selectedStyles = selectedStyles.filter(x => x !== s);
      } else if (selectedStyles.length >= 5) {
        toast('Legfeljebb 5 stílust választhatsz.');
        return;
      } else {
        selectedStyles.push(s);
      }
      chip.classList.toggle('selected', selectedStyles.includes(s));
      chip.setAttribute('aria-pressed', selectedStyles.includes(s));
      $('styleError').classList.add('d-none');
      updatePreview();
      markDirty();
    });

    $('addMember').addEventListener('click', () => {
      $('memberRows').insertAdjacentHTML('beforeend', memberRow());
      $('memberRows').lastElementChild.querySelector('input').focus();
      markDirty();
    });
    $('memberRows').addEventListener('click', e => {
      const btn = e.target.closest('[data-remove-member]');
      if (!btn) return;
      btn.closest('.member-row').remove();
      updatePreview();
      markDirty();
    });

    // ----- mentés -----

    $('bandForm').addEventListener('submit', async e => {
      e.preventDefault();
      let ok = true;
      const invalid = (el, bad) => { el.classList.toggle('is-invalid', bad); if (bad) ok = false; };

      invalid($('bName'), !$('bName').value.trim());
      const year = Number($('bFounded').value);
      invalid($('bFounded'), $('bFounded').value !== '' && (year < 1950 || year > new Date().getFullYear()));
      if (currentPriceType() === 'amount') invalid($('bPrice'), !(Number($('bPrice').value) >= 1000));
      view.querySelectorAll('input[name="social"]').forEach(i => invalid(i, i.value.trim() !== '' && !/^https:\/\/\S+\.\S+/.test(i.value.trim())));
      $('styleError').classList.toggle('d-none', selectedStyles.length > 0);
      if (!selectedStyles.length) ok = false;

      if (!ok) {
        (view.querySelector('.is-invalid') || $('styleToggles')).scrollIntoView({ behavior: 'smooth', block: 'center' });
        toast('Javítsd a pirossal jelölt mezőket.');
        return;
      }

      const saveBtn = view.querySelector('.save-bar button[type="submit"]');
      saveBtn.disabled = true;
      try {
        // Először a képek (külön végpont, multipart), utána az adatok
        for (const kind of ['avatar', 'cover']) {
          if (!pending[kind]) continue;
          const form = new FormData();
          form.append('file', pending[kind]);
          await api(`/me/band/${kind}`, { method: 'PUT', form });
          pending[kind] = undefined;
        }
        await api('/me/band', {
          method: 'PUT',
          body: {
            name: $('bName').value.trim(),
            founded: $('bFounded').value ? year : null,
            city: $('bCity').value,
            short: $('bShort').value.trim(),
            about: $('bAbout').value.trim(),
            styles: selectedStyles,
            priceType: currentPriceType(),
            price: currentPriceType() === 'amount' ? Number($('bPrice').value) : null,
            travel: Number($('bTravel').value),
            length: $('bLength').value,
            equipment: $('bEquipment').checked,
            members: readMembers(),
            socials: readSocials()
          }
        });
      } catch (err) {
        saveBtn.disabled = false;
        const map = { name: $('bName'), founded: $('bFounded'), city: $('bCity'), price: $('bPrice'), file: $('avatarPreview') };
        view.querySelectorAll('input[name="social"]').forEach(i => { map['socials.' + i.dataset.key] = i; });
        if (err.fieldErrors.styles) $('styleError').classList.remove('d-none');
        if (!showFieldErrors(err, map)) toast(err.message);
        else toast('Javítsd a pirossal jelölt mezőket.');
        return;
      }
      saveBtn.disabled = false;

      $('saveState').textContent = 'Minden módosítás mentve.';
      $('saveState').classList.remove('text-warning');
      await refreshSidebar();
      toast('Profil mentve');
    });

    updatePreview();
  }

  // =========================================================
  //  MÉDIATÁR – képek és videók feltöltése
  // =========================================================

  async function mediaLibrary(view) {
    view.innerHTML = `
      <div class="dash-head">
        <div>
          <h1>Médiatár</h1>
          <p class="text-secondary mb-0">Tölts fel videókat és képeket, hogy a szervezők megismerjenek.</p>
        </div>
        <label class="btn btn-primary-glow mb-0">
          <i class="bi bi-cloud-arrow-up me-2"></i>Új feltöltés
          <input type="file" id="uploadInput" class="visually-hidden" multiple accept="video/mp4,video/webm,image/jpeg,image/png,image/webp">
        </label>
      </div>
      <div id="mediaContent"><div class="text-center py-5"><div class="spinner-border text-light" role="status"><span class="visually-hidden">Betöltés...</span></div></div></div>`;

    $('uploadInput').addEventListener('change', e => {
      queueFiles([...e.target.files]);
      e.target.value = '';
    });

    await drawMedia();
  }

  async function drawMedia() {
    const box = $('mediaContent');
    if (!box) return;

    let items;
    try {
      items = await api('/me/media');
    } catch (err) {
      box.innerHTML = apiErrorHtml(err);
      return;
    }

    const videos = items.filter(m => m.type === 'video');
    const images = items.filter(m => m.type === 'image');
    const list = mediaTab === 'video' ? videos : images;
    const lim = MEDIA_LIMITS[mediaTab];

    box.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
        ${pillTabs([['video', 'Videók', videos.length], ['image', 'Képek', images.length]], mediaTab, 'data-media-tab')}
        <div class="usage">
          <span>${list.length} / ${lim.maxCount} ${mediaTab === 'video' ? 'videó' : 'kép'}</span>
          <div class="progress-thin"><span style="width:${Math.min(100, list.length / lim.maxCount * 100)}%"></span></div>
        </div>
      </div>

      <div class="media-grid">
        <label class="dropzone" id="dropzone" tabindex="0">
          <i class="bi bi-cloud-arrow-up"></i>
          <strong>Húzd ide a fájlokat, vagy válaszd ki őket</strong>
          <span>${lim.label}</span>
          <input type="file" class="visually-hidden" multiple accept="${lim.types.join(',')}" id="dropInput">
        </label>
        ${list.map(m => mediaTile(m, m.featured)).join('')}
      </div>
      ${list.length === 0 ? `<p class="text-secondary text-center mt-4 mb-0">Még nincs feltöltött ${mediaTab === 'video' ? 'videód' : 'képed'}.</p>` : ''}`;

    // fájl kiválasztás és húzás
    const dz = $('dropzone');
    $('dropInput').addEventListener('change', e => { queueFiles([...e.target.files]); e.target.value = ''; });
    dz.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('dropInput').click(); } });
    ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('drag'); }));
    dz.addEventListener('drop', e => queueFiles([...e.dataTransfer.files]));

    box.onclick = async e => {
      const tab = e.target.closest('[data-media-tab]');
      if (tab) { mediaTab = tab.dataset.mediaTab; drawMedia(); return; }

      const open = e.target.closest('[data-open-media]');
      if (open) { openViewer(open.dataset.openMedia); return; }

      const action = e.target.closest('[data-media-action]');
      if (!action) return;
      e.preventDefault();
      const id = action.dataset.id;
      const item = items.find(m => m.id === id);
      if (action.dataset.mediaAction === 'edit') editMedia(item);
      if (action.dataset.mediaAction === 'feature') {
        try {
          await api('/me/band/featured-video', { method: 'PUT', body: { mediaId: item.featured ? null : id } });
          toast(item.featured ? 'Kiemelés megszüntetve' : 'Beállítva kiemelt videónak');
        } catch (err) {
          toast(err.message);
        }
        drawMedia();
      }
      if (action.dataset.mediaAction === 'delete') {
        const ok = await confirmDialog({ title: 'Törlöd?', text: `„${item.title}” véglegesen törlődik.`, okText: 'Törlés', danger: true });
        if (!ok) return;
        try {
          await api(`/me/media/${id}`, { method: 'DELETE' });
          toast('Törölve');
        } catch (err) {
          toast(err.message);
        }
        drawMedia();
      }
    };
  }

  function mediaTile(m, featured) {
    const src = (m.type === 'video' ? m.thumbnailUrl : m.url) || '';
    return `
      <article class="media-tile">
        <button type="button" class="media-thumb" data-open-media="${m.id}" aria-label="Megnyitás: ${escapeHtml(m.title)}"
                style="${src ? `background-image:url('${src}')` : ''}">
          ${m.type === 'video' ? `<span class="play-icon sm"><i class="bi bi-play-fill"></i></span>` : ''}
          ${m.durationSeconds ? `<span class="video-duration">${formatDuration(m.durationSeconds)}</span>` : ''}
          ${featured ? '<span class="featured-badge"><i class="bi bi-star-fill"></i> Kiemelt</span>' : ''}
          ${!src ? '<i class="bi bi-film no-thumb"></i>' : ''}
        </button>
        <div class="media-info">
          <div class="overflow-hidden">
            <strong title="${escapeHtml(m.title)}">${escapeHtml(m.title)}</strong>
            <small>${m.type === 'video' ? `${numFmt.format(m.views || 0)} megtekintés • ` : ''}${dateFmt.format(new Date(m.createdAt)).replace(/\s/g, '')}</small>
          </div>
          <div class="dropdown">
            <button type="button" class="btn btn-icon btn-sm" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Műveletek">
              <i class="bi bi-three-dots"></i>
            </button>
            <ul class="dropdown-menu dropdown-menu-end">
              <li><button class="dropdown-item" type="button" data-open-media="${m.id}"><i class="bi bi-eye me-2"></i>Megnyitás</button></li>
              <li><button class="dropdown-item" type="button" data-media-action="edit" data-id="${m.id}"><i class="bi bi-pencil me-2"></i>Cím és leírás</button></li>
              ${m.type === 'video' ? `<li><button class="dropdown-item" type="button" data-media-action="feature" data-id="${m.id}"><i class="bi bi-star me-2"></i>${featured ? 'Kiemelés megszüntetése' : 'Kiemelt videó'}</button></li>` : ''}
              <li><hr class="dropdown-divider"></li>
              <li><button class="dropdown-item text-danger" type="button" data-media-action="delete" data-id="${m.id}"><i class="bi bi-trash me-2"></i>Törlés</button></li>
            </ul>
          </div>
        </div>
      </article>`;
  }

  // ----- feltöltés -----

  async function queueFiles(files) {
    if (!files.length) return;
    let items = [];
    try {
      items = await api('/me/media');
    } catch (err) {
      toast(err.message);
      return;
    }
    const count = {
      video: items.filter(m => m.type === 'video').length + uploadQueue.filter(f => mediaKind(f) === 'video').length,
      image: items.filter(m => m.type === 'image').length + uploadQueue.filter(f => mediaKind(f) === 'image').length
    };
    const errors = [];
    files.forEach(f => {
      const err = checkMediaFile(f, count);
      if (err) {
        errors.push(err);
      } else {
        count[mediaKind(f)]++;
        uploadQueue.push(f);
      }
    });
    if (errors.length) toast(errors.join(' '));

    if (!$('appModal').classList.contains('show') && uploadQueue.length) openUpload();
  }

  function openUpload() {
    const file = uploadQueue.shift();
    if (!file) return;
    const kind = mediaKind(file);
    const previewUrl = blobUrl(file);
    const defaultTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80);
    let customThumb = null;

    modal.open({
      title: kind === 'video' ? 'Videó feltöltése' : 'Kép feltöltése',
      size: 'modal-lg',
      body: `
        <form id="uploadForm" novalidate>
          <div class="row g-4">
            <div class="col-md-6">
              <div class="upload-preview">
                ${kind === 'video'
                  ? `<video src="${previewUrl}" controls muted playsinline></video>`
                  : `<img src="${previewUrl}" alt="Előnézet">`}
              </div>
              <p class="small text-secondary mt-2 mb-0 text-truncate">${escapeHtml(file.name)} • ${formatSize(file.size)}</p>
              ${uploadQueue.length ? `<p class="small text-accent mb-0">Még ${uploadQueue.length} fájl vár feltöltésre.</p>` : ''}
            </div>
            <div class="col-md-6">
              <div class="mb-3">
                <label class="form-label" for="upTitle">Cím *</label>
                <input type="text" class="form-control" id="upTitle" maxlength="80" value="${escapeHtml(defaultTitle)}" required>
                <div class="invalid-feedback">Adj címet a ${kind === 'video' ? 'videónak' : 'képnek'}.</div>
              </div>
              <div class="mb-3">
                <label class="form-label d-flex justify-content-between" for="upDesc"><span>Leírás</span><small class="text-secondary"><span id="upDescCount">0</span>/1000</small></label>
                <textarea class="form-control" id="upDesc" rows="5" maxlength="1000" placeholder="${kind === 'video' ? 'Hol és mikor készült a felvétel? Melyik dal szól?' : 'Mi látható a képen?'}"></textarea>
              </div>
              ${kind === 'video' ? `
                <div class="mb-1">
                  <label class="form-label" for="upThumb">Bélyegkép (nem kötelező)</label>
                  <input type="file" class="form-control" id="upThumb" accept="image/jpeg,image/png,image/webp">
                  <div class="form-text">Ha nem adsz meg, a videó egyik képkockáját használjuk.</div>
                </div>` : ''}
            </div>
          </div>
        </form>`,
      footer: `
        <button type="button" class="btn btn-outline-light" data-bs-dismiss="modal">Mégse</button>
        <button type="submit" form="uploadForm" class="btn btn-primary-glow px-4" id="upSubmit">Feltöltés</button>`
    });

    $('upDesc').addEventListener('input', () => { $('upDescCount').textContent = $('upDesc').value.length; });
    $('upThumb')?.addEventListener('change', e => {
      const f = e.target.files[0];
      if (f && (!IMAGE_TYPES.includes(f.type) || f.size > 5 * 1024 * 1024)) {
        toast('A bélyegkép JPG, PNG vagy WebP legyen, max. 5 MB.');
        e.target.value = '';
        customThumb = null;
        return;
      }
      customThumb = f || null;
    });

    let saved = false;
    $('uploadForm').addEventListener('submit', async e => {
      e.preventDefault();
      const title = $('upTitle').value.trim();
      $('upTitle').classList.toggle('is-invalid', !title);
      if (!title) return;

      const btn = $('upSubmit');
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Feltöltés...';

      try {
        const form = new FormData();
        form.append('file', file);
        form.append('title', title);
        form.append('description', $('upDesc').value.trim());
        if (kind === 'video') {
          // A bélyegképet és a hosszt a böngésző számolja ki
          const t = await videoThumbnail(file);
          const thumb = customThumb || t.blob;
          if (thumb) form.append('thumbnail', thumb, 'thumbnail.jpg');
          if (t.duration && isFinite(t.duration)) form.append('durationSeconds', t.duration);
        }
        await api('/me/media', { method: 'POST', form });
        saved = true;
        mediaTab = kind;
        modal.close();
        toast(`„${title}” feltöltve`);
      } catch (err) {
        btn.disabled = false;
        btn.textContent = 'Feltöltés';
        toast(err.message);
      }
    });

    $('appModal').addEventListener('hidden.bs.modal', () => {
      drawMedia();
      if (!saved && uploadQueue.length === 0) return;
      if (uploadQueue.length) setTimeout(openUpload, 150);
    }, { once: true });
  }

  function editMedia(item) {
    modal.open({
      title: 'Cím és leírás szerkesztése',
      body: `
        <form id="editMediaForm" novalidate>
          <div class="mb-3">
            <label class="form-label" for="emTitle">Cím *</label>
            <input type="text" class="form-control" id="emTitle" maxlength="80" value="${escapeHtml(item.title)}">
            <div class="invalid-feedback">A cím nem lehet üres.</div>
          </div>
          <label class="form-label" for="emDesc">Leírás</label>
          <textarea class="form-control" id="emDesc" rows="5" maxlength="1000">${escapeHtml(item.description || '')}</textarea>
        </form>`,
      footer: `
        <button type="button" class="btn btn-outline-light" data-bs-dismiss="modal">Mégse</button>
        <button type="submit" form="editMediaForm" class="btn btn-primary-glow">Mentés</button>`
    });
    $('editMediaForm').addEventListener('submit', async e => {
      e.preventDefault();
      const title = $('emTitle').value.trim();
      $('emTitle').classList.toggle('is-invalid', !title);
      if (!title) return;
      try {
        await api(`/me/media/${item.id}`, { method: 'PATCH', body: { title, description: $('emDesc').value.trim() } });
      } catch (err) {
        toast(err.message);
        return;
      }
      modal.close();
      toast('Mentve');
      drawMedia();
    });
  }

  async function openViewer(id) {
    const items = await api('/me/media');
    const m = items.find(x => x.id === id);
    if (!m) return;
    const url = m.url;

    if (m.type === 'video') {
      api(`/media/${m.id}/views`, { method: 'POST' }).catch(() => {});
      m.views++;
    }

    modal.open({
      title: m.title,
      size: 'modal-xl',
      body: `
        <div class="viewer">
          ${m.type === 'video'
            ? `<video src="${url}" controls autoplay playsinline></video>`
            : `<img src="${url}" alt="${escapeHtml(m.title)}">`}
        </div>
        <div class="viewer-meta">
          <small class="text-secondary">
            ${m.type === 'video' ? `${numFmt.format(m.views)} megtekintés • ` : ''}${longDateFmt.format(new Date(m.createdAt))} • ${formatSize(m.sizeBytes)}
          </small>
          ${m.description ? `<p class="mt-2 mb-0">${escapeHtml(m.description)}</p>` : '<p class="mt-2 mb-0 text-secondary fst-italic">Nincs leírás.</p>'}
        </div>`
    });
    // a videó leállítása bezáráskor, és a megtekintésszám frissítése a rácsban
    $('appModal').addEventListener('hidden.bs.modal', () => {
      $('appModalBody').innerHTML = '';
      drawMedia();
    }, { once: true });
  }

  // =========================================================
  //  MEGHÍVÁSOK – bejövő meghívások
  // =========================================================

  let incomingList = [];   // GET /api/invitations

  async function loadIncoming() {
    const list = await api('/invitations');
    incomingList = list.sort((a, b) => a.date.localeCompare(b.date));
    return incomingList;
  }

  async function incoming(view) {
    await loadIncoming();
    const draw = () => {
      const list = incomingList;
      const counts = s => list.filter(i => i.status === s).length;
      const shown = incomingFilter === 'all' ? list : list.filter(i => i.status === incomingFilter);

      $('incomingBlock').innerHTML = `
        ${pillTabs([
          ['all', 'Összes', list.length],
          ['pending', 'Függőben', counts('pending')],
          ['accepted', 'Elfogadva', counts('accepted')],
          ['declined', 'Elutasítva', counts('declined')],
          ['done', 'Teljesítve', counts('done')]
        ], incomingFilter, 'data-filter')}
        <div class="invite-list mt-3">
          ${shown.length ? shown.map(inv => `
            <div class="invite-row ${inv.status === 'pending' ? 'is-new' : ''}">
              <div class="row-avatar org-initial">${escapeHtml(inv.organizerName[0])}</div>
              <div class="invite-main">
                <strong>${escapeHtml(inv.organizerName)}</strong>
                <small>${escapeHtml(inv.event)} • ${escapeHtml(inv.place.split(',')[0])}</small>
              </div>
              <div class="invite-date">${formatDate(inv.date)} • ${escapeHtml(inv.time)}<small>${escapeHtml(feeText(inv))}</small></div>
              <div class="invite-status">${statusBadge(inv.status)}</div>
              <button type="button" class="btn btn-sm ${inv.status === 'pending' ? 'btn-primary-glow' : 'btn-ghost'}" data-invite="${inv.id}">
                ${inv.status === 'pending' ? 'Válaszolok' : 'Részletek'} <i class="bi bi-arrow-right"></i>
              </button>
            </div>`).join('') : emptyState('bi-envelope-open', 'Nincs meghívás', 'Ebben a kategóriában nincs meghívásod. Egy kitöltött profil és pár videó sokat segít!')}
        </div>`;
    };

    view.innerHTML = `
      <div class="dash-head">
        <div>
          <h1>Meghívások</h1>
          <p class="text-secondary mb-0">A szervezőktől kapott fellépési ajánlatok.</p>
        </div>
      </div>
      <section class="dash-card" id="incomingBlock"></section>`;
    draw();

    view.addEventListener('click', e => {
      const f = e.target.closest('[data-filter]');
      if (f) { incomingFilter = f.dataset.filter; draw(); return; }
      const d = e.target.closest('[data-invite]');
      if (d) openIncoming(Number(d.dataset.invite), draw);
    });
  }

  function openIncoming(id, redraw) {
    const inv = incomingList.find(i => i.id === id);
    const pending = inv.status === 'pending';

    const rows = [
      ['Szervező', escapeHtml(inv.organizerName)],
      ['Esemény', escapeHtml(inv.event)],
      ['Időpont', `${longDateFmt.format(new Date(inv.date + 'T00:00:00'))}, ${escapeHtml(inv.time)}`],
      ['Helyszín', escapeHtml(inv.place)],
      ['Fellépés hossza', escapeHtml(inv.length)],
      ['Felajánlott díj', escapeHtml(feeText(inv))],
      ['Állapot', statusBadge(inv.status)]
    ];
    if (inv.organizerContact) {
      const c = inv.organizerContact;
      rows.push(['Elérhetőség', `<a href="mailto:${escapeHtml(c.email)}" class="link-accent">${escapeHtml(c.email)}</a>${c.phone ? ' • ' + escapeHtml(c.phone) : ''}`]);
    }

    modal.open({
      title: pending ? 'Válasz a meghívásra' : 'Meghívás részletei',
      body: `
        <dl class="detail-list">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
        ${inv.message ? `<div class="detail-msg"><span>Üzenet a szervezőtől</span><p>${escapeHtml(inv.message)}</p></div>` : ''}
        ${inv.reply ? `<div class="detail-msg reply"><span>A ti válaszotok</span><p>${escapeHtml(inv.reply)}</p></div>` : ''}
        ${pending ? `
          <label class="form-label mt-3" for="replyText">Válasz üzenet (nem kötelező)</label>
          <textarea class="form-control" id="replyText" rows="3" maxlength="500" placeholder="pl. Szívesen megyünk! / Sajnos arra a napra már foglaltak vagyunk."></textarea>` : ''}`,
      footer: pending ? `
        <button type="button" class="btn btn-outline-danger me-auto" data-answer="declined"><i class="bi bi-x-lg me-1"></i>Elutasítás</button>
        <button type="button" class="btn btn-primary-glow" data-answer="accepted"><i class="bi bi-check-lg me-1"></i>Elfogadás</button>`
        : '<button type="button" class="btn btn-outline-light" data-bs-dismiss="modal">Bezárás</button>'
    });

    $('appModalFooter').querySelectorAll('[data-answer]').forEach(btn => btn.addEventListener('click', async () => {
      const accept = btn.dataset.answer === 'accepted';
      try {
        await api(`/invitations/${inv.id}/${accept ? 'accept' : 'decline'}`, {
          method: 'POST',
          body: { reply: $('replyText').value.trim() }
        });
      } catch (err) {
        toast(err.message);
        return;
      }
      modal.close();
      toast(accept ? 'Meghívás elfogadva.' : 'Meghívás elutasítva');
      await loadIncoming();
      redraw();
      refreshSidebar();
    }));
  }

  // =========================================================
  //  STATISZTIKÁK
  // =========================================================

  async function stats(view) {
    const [stat, videos] = await Promise.all([api('/me/band/stats'), api('/me/media', { query: { type: 'video' } })]);
    const counts = stat.invitations;
    const total = counts.pending + counts.accepted + counts.declined + counts.done;

    const card = (icon, label, value) => `
      <div class="col-6 col-xl-3"><div class="stat-card"><i class="bi ${icon}"></i><div><strong>${value}</strong><span>${label}</span></div></div></div>`;

    const byStatus = ['pending', 'accepted', 'declined', 'done'].map(s => [STATUS[s], counts[s]]);
    const max = Math.max(1, ...byStatus.map(([, n]) => n));
    const top = [...videos].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);

    view.innerHTML = `
      <div class="dash-head"><div><h1>Statisztikák</h1><p class="text-secondary mb-0">Hogyan teljesít a profilod.</p></div></div>

      <div class="row g-3 mb-4">
        ${card('bi-eye', 'Profil megtekintés', numFmt.format(stat.profileViews))}
        ${card('bi-play-circle', 'Videó megtekintés', numFmt.format(stat.videoViews))}
        ${card('bi-envelope-paper', 'Kapott meghívás', total)}
        ${card('bi-graph-up-arrow', 'Elfogadási arány', stat.acceptRate + '%')}
      </div>

      <div class="row g-4">
        <div class="col-xl-6">
          <section class="dash-card h-100">
            <h2 class="dash-card-title">Meghívások állapot szerint</h2>
            <div class="bar-chart">
              ${byStatus.map(([s, n]) => `
                <div class="bar-row">
                  <span>${s.label}</span>
                  <div class="bar-track"><div class="bar-fill ${s.cls}" style="width:${n / max * 100}%"></div></div>
                  <strong>${n}</strong>
                </div>`).join('')}
            </div>
          </section>
        </div>
        <div class="col-xl-6">
          <section class="dash-card h-100">
            <h2 class="dash-card-title">Legnézettebb videóid</h2>
            ${top.length ? `<ol class="top-list">${top.map(v => `
              <li><span class="text-truncate">${escapeHtml(v.title)}</span><strong>${numFmt.format(v.views || 0)}</strong></li>`).join('')}</ol>`
              : emptyState('bi-camera-video', 'Még nincs videód', 'Tölts fel egy koncertfelvételt a Médiatárban!', '<a href="#mediatar" class="btn btn-primary-glow btn-sm">Médiatár</a>')}
          </section>
        </div>
      </div>`;
  }

  return {
    routes: {
      profilom: { label: 'Profilom', icon: 'bi-person', render: profile },
      mediatar: { label: 'Médiatár', icon: 'bi-collection-play', render: mediaLibrary },
      meghivasok: {
        label: 'Meghívások', icon: 'bi-envelope-paper', render: incoming,
        badge: () => Session.get().pendingInvitations || ''
      },
      statisztikak: { label: 'Statisztikák', icon: 'bi-bar-chart', render: stats },
      beallitasok: { label: 'Beállítások', icon: 'bi-gear', render: renderSettings }
    }
  };
})();
