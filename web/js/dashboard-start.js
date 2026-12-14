// ===== Bandify – fiók oldal indítása =====

document.addEventListener('DOMContentLoaded', async () => {
  // Bejelentkezés nélkül nem lehet a fiók oldalra jönni
  if (!Session.get()) {
    location.replace('auth.html?mode=login');
    return;
  }

  try {
    await Promise.all([Meta.load(), Session.refresh(), Favorites.init()]);
  } catch (err) {
    if (err.status === 401) {
      location.replace('auth.html?mode=login');
      return;
    }
    $('view').innerHTML = apiErrorHtml(err);
    return;
  }

  Object.assign(ROUTES, Session.isBand() ? BandViews.routes : OrgViews.routes);
  window.addEventListener('hashchange', route);
  route();
});
