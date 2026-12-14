// ===== Bandify – közös állapotok és fájl-segédek =====

const STATUS = {
  pending:  { label: 'Függőben',  cls: 'st-pending' },
  accepted: { label: 'Elfogadva', cls: 'st-accepted' },
  declined: { label: 'Elutasítva', cls: 'st-declined' },
  done:     { label: 'Teljesítve', cls: 'st-done' },
  cancelled:{ label: 'Lemondva',  cls: 'st-declined' }
};

// ----- localStorage segédek (csak kényelmi adatokhoz, pl. kijelentkezett kedvencek) -----

const LS = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch { /* nem elérhető */ }
  }
};

// ----- Feltöltési korlátok (a szerver is ellenőrzi, itt csak gyors visszajelzés) -----

const MEDIA_LIMITS = {
  video: { types: ['video/mp4', 'video/webm'], maxMB: 100, maxCount: 10, label: 'MP4, WebM • max. 100 MB' },
  image: { types: ['image/jpeg', 'image/png', 'image/webp'], maxMB: 5, maxCount: 30, label: 'JPG, PNG, WebP • max. 5 MB' }
};

function mediaKind(file) {
  if (MEDIA_LIMITS.video.types.includes(file.type)) return 'video';
  if (MEDIA_LIMITS.image.types.includes(file.type)) return 'image';
  return null;
}

// Ellenőrzés: típus, méret, darabszám. Hibaüzenetet ad vissza, vagy null-t ha minden rendben.
function checkMediaFile(file, existingCount) {
  const kind = mediaKind(file);
  if (!kind) return `„${file.name}”: nem támogatott formátum. Videó: MP4, WebM. Kép: JPG, PNG, WebP.`;
  const lim = MEDIA_LIMITS[kind];
  if (file.size > lim.maxMB * 1024 * 1024) return `„${file.name}”: túl nagy fájl (max. ${lim.maxMB} MB).`;
  if (existingCount[kind] >= lim.maxCount) return `Elérted a maximumot: ${lim.maxCount} ${kind === 'video' ? 'videó' : 'kép'}.`;
  return null;
}

// Videó bélyegkép és hossz: a videó egyik képkockáját canvasra rajzoljuk (így a szervernek nem kell videót feldolgoznia)
function videoThumbnail(file) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    let finished = false;
    const done = (blob, duration) => {
      if (finished) return;
      finished = true;
      URL.revokeObjectURL(url);
      resolve({ blob, duration });
    };

    video.addEventListener('loadedmetadata', () => {
      video.currentTime = Math.min(1, video.duration / 2 || 0);
    }, { once: true });

    video.addEventListener('seeked', () => {
      const canvas = document.createElement('canvas');
      const w = 640;
      canvas.width = w;
      canvas.height = Math.round(w * (video.videoHeight / video.videoWidth || 9 / 16));
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(blob => done(blob, video.duration), 'image/jpeg', 0.8);
    }, { once: true });

    video.addEventListener('error', () => done(null, 0), { once: true });
    setTimeout(() => done(null, 0), 8000);
  });
}

function formatDuration(sec) {
  if (!sec || !isFinite(sec)) return '';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatSize(bytes) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

// A navigáció profil gombja: bejelentkezve a fiók oldalra visz
document.addEventListener('DOMContentLoaded', () => {
  const s = Session.get();
  if (!s) return;
  const label = s.displayName || s.email;
  document.querySelectorAll('.avatar-btn').forEach(a => {
    a.href = 'fiok.html';
    a.title = label;
    a.setAttribute('aria-label', 'Fiókom');
    a.innerHTML = s.avatarUrl
      ? `<span class="avatar-initial" style="background:url('${s.avatarUrl}') center/cover"></span>`
      : `<span class="avatar-initial">${escapeHtml(label[0].toUpperCase())}</span>`;
  });
  document.querySelectorAll('[data-login-link]').forEach(a => {
    a.href = 'fiok.html';
    a.textContent = 'Fiókom';
  });
});
