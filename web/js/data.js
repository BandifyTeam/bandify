// ===== Bandify – megjelenítési adatok =====
// A zenekarok, városok és stílusok a szerverről jönnek (js/api.js). Itt csak a díszítéshez kellő dolgok vannak.

const GENRE_ICONS = {
  Rock: 'bi-lightning-charge',
  Indie: 'bi-vinyl',
  Alternative: 'bi-shuffle',
  Pop: 'bi-stars',
  Punk: 'bi-fire',
  Jazz: 'bi-music-note-beamed',
  Blues: 'bi-moon-stars',
  Metal: 'bi-hammer',
  Elektronikus: 'bi-soundwave',
  Folk: 'bi-tree',
  'Hip-hop': 'bi-mic',
  Funk: 'bi-emoji-sunglasses'
};

// Ha egy zenekarnak még nincs feltöltött képe, a két háttérképből vágunk ki egy részt, eltérő színárnyalattal
const IMG = ['Assets/landingpage.png', 'Assets/login.png'];

// Ismételhető "véletlen" szám, hogy ugyanaz a zenekar mindig ugyanazt a képkivágást kapja
function seeded(id, n) {
  const x = Math.sin(id * 9301 + n * 49297) * 233280;
  return x - Math.floor(x);
}

// CSS a kép helyére: feltöltött kép, vagy a fenti kivágás
function bandImageStyle(id, url) {
  if (url) return `background-image:url('${url}'); background-position:center; background-size:cover;`;
  const img = IMG[id % 2];
  const pos = `${Math.floor(seeded(id, 7) * 100)}% ${Math.floor(seeded(id, 8) * 100)}%`;
  const hue = Math.round(seeded(id, 9) * 300 - 150);
  return `background-image:url('${img}'); background-position:${pos}; filter:hue-rotate(${hue}deg);`;
}
