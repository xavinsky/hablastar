/* Bascule clair/sombre : bouton rond tout à droite de la barre du haut (même principe que Memoria).
 * Sans choix explicite, le thème du navigateur s'applique (feuilles de style, `prefers-color-scheme`). Un choix pose
 * `data-theme="light"|"dark"` sur <html> et se garde dans `localStorage["edustar:theme"]`, commun à EduStar et à ses
 * jeux. Ce fichier est identique dans chaque site ; il se charge dans <head> pour éviter un flash de la mauvaise teinte. */
(function () {
  var KEY = 'edustar:theme', root = document.documentElement;
  function stored() { try { var v = localStorage.getItem(KEY); return v === 'dark' || v === 'light' ? v : null; } catch (e) { return null; } }
  function isDark() {
    var explicit = root.getAttribute('data-theme');
    if (explicit === 'dark') return true;
    if (explicit === 'light') return false;
    return !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  }
  function sync(button) {
    button.setAttribute('aria-pressed', String(isDark()));
    var label = isDark() ? 'Passer en mode clair' : 'Passer en mode sombre';
    button.setAttribute('aria-label', label); button.title = label;
  }
  var choice = stored();
  if (choice) root.setAttribute('data-theme', choice);
  window.addEventListener('storage', function (event) {
    if (event.key !== KEY) return;
    var value = stored();
    if (value) root.setAttribute('data-theme', value); else root.removeAttribute('data-theme');
    var button = document.getElementById('theme-toggle');
    if (button) sync(button);
  });
  document.addEventListener('DOMContentLoaded', function () {
    var nav = document.querySelector('nav.nav');
    if (!nav || document.getElementById('theme-toggle')) return;
    var button = document.createElement('button');
    button.type = 'button'; button.id = 'theme-toggle';
    button.innerHTML =
      '<svg class="icon-sun" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 3v2M12 19v2M5.64 5.64l1.42 1.42M16.94 16.94l1.42 1.42M3 12h2M19 12h2M5.64 18.36l1.42-1.42M16.94 7.06l1.42-1.42"/></svg>' +
      '<svg class="icon-moon" viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M20.6 15.3A9 9 0 0 1 8.7 3.4 9 9 0 1 0 20.6 15.3Z"/></svg>';
    button.addEventListener('click', function () {
      var next = isDark() ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem(KEY, next); } catch (e) { /* stockage indisponible : le choix vaut pour cette page */ }
      sync(button);
    });
    sync(button);
    nav.appendChild(button);
  });
})();
