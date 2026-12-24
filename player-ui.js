/* Joueur sélectionné, partagé par EduStar et ses jeux (sites voisins : même stockage local) : bloc « Joueur » des
 * pages de profil. Source lisible ; les jeux en embarquent une copie.
 *
 *   PlayerUI.configure({
 *     games: ['orthostar', 'verbstar'],   // préfixes de stockage des jeux : un joueur est créé dans chacun
 *     primaryClass, ghostClass, inputClass,   // classes des boutons et champs de la page (facultatif)
 *     restoreHost: function () { adaptateur de ScoringUI (avec restore) : ajoute « Restaurer depuis un autre poste » }, facultatif
 *     helpUrl: 'aide.html',               // page d'aide ouverte par le (i) de « Mes groupes »
 *     onSelect: function (nom) {},        // le joueur sélectionné change (le jeu adopte ce joueur ; peut renvoyer une promesse)
 *     onLogout: function () {},           // facultatif : « Se déconnecter » ; le jeu oublie son joueur et redessine le profil (sinon onChange)
 *     onChange: function () {}            // la page se redessine
 *   });
 *   PlayerUI.selected()                   // nom du joueur sélectionné et connu, ou ''
 *   PlayerUI.select(nom)                  // mémorise la sélection (sans appeler onSelect)
 *   PlayerUI.render(element, { locked })  // dessine le bloc ; locked : partie en cours, pas de changement possible
 *   PlayerUI.renderOnline(element, host)  // section « Mes groupes » (ScoringUI.mount, host : voir scoring-ui.js)
 *
 * Stockage (le même que celui des jeux) : `<jeu>:players_list` (tableau de noms), `<jeu>:profile:<nom>` = { category },
 * `<jeu>:leaderboard:<nom>` = { name, category, totalStars } ; la sélection est `edustar:selected`. */
(function (root) {
  'use strict';
  var SELECTED_KEY = 'edustar:selected';
  var CATEGORIES = { 1: 'collégien ou étranger', 2: 'lycéen ou adulte' };
  var HANDICAP = { 1: 0, 2: 1 }; // étoiles retirées à chaque exercice (lycéen ou adulte : 1)
  var options = { games: [] };

  // Style propre au bloc : cartes de choix, champs et formulaire encadré ; reprend les couleurs de la page quand elle les définit.
  var CSS = '.pu-block{--pu-accent:var(--h1,var(--accent,#345ab2));--pu-line:var(--border,var(--line,#c9d3ea));--pu-surface:var(--surface,#fff);--pu-soft:var(--h1-soft,#e3eaf8)}' +
    '.pu-form{margin:.6rem 0;padding:12px 14px;max-width:34rem;display:grid;gap:.7rem;border:1px solid var(--pu-line);border-radius:10px;background:var(--pu-surface);box-shadow:0 3px 10px rgba(30,50,100,.15)}' +
    '.pu-form label.pu-field{display:grid;gap:3px;font-weight:700}' +
    '.pu-form input[type=text]{font:inherit;font-weight:400;padding:7px 10px;border:1px solid var(--pu-line);border-radius:6px;max-width:100%;background:var(--pu-surface);color:inherit}' +
    '.pu-cats{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}' +
    '.pu-cat{position:relative;display:flex;align-items:center;gap:10px;padding:10px 12px;border:2px solid var(--pu-line);border-radius:10px;cursor:pointer;background:var(--pu-surface);transition:transform .12s}' +
    '.pu-cat:hover{transform:translateY(-1px);filter:brightness(.97)}' +
    '.pu-cat input{position:absolute;opacity:0;pointer-events:none}' +
    '.pu-cat.on,.pu-cat:has(input:checked){border-color:var(--pu-accent);background:var(--pu-soft)}' +
    '.pu-cat img{flex:none;margin:0}' +
    '.pu-cat strong{display:block}' +
    '.pu-cat span.pu-malus{display:block;font-size:.9em;opacity:.8}' +
    '.pu-cat.on strong,.pu-cat:has(input:checked) strong{color:var(--pu-accent)}' +
    '.pu-cats.invalid .pu-cat{border-color:#d4561d}' +
    '.pu-players{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin:.3rem 0}' +
    '.pu-player{font:inherit;text-align:left;cursor:pointer;display:flex;align-items:center;gap:10px;padding:8px 12px;border:2px solid var(--pu-line);border-radius:10px;background:var(--pu-surface);color:inherit}' +
    '.pu-player:hover{border-color:var(--pu-accent);transform:translateY(-1px)}' +
    '.pu-pen:first-of-type{margin-left:auto}.pu-pen{font:inherit;font-size:1.2em;line-height:1;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.7);background:rgba(255,255,255,.18);color:#fff;cursor:pointer}.pu-pen:hover{background:rgba(255,255,255,.35)}.pu-edit{background:#fff;border-color:#fff;display:inline-flex;align-items:center;justify-content:center;padding:0}.pu-edit:hover{background:#fff7d6}' +
    '.pu-player.on{background:var(--pu-accent);border-color:var(--pu-accent);color:#fff;cursor:default}.pu-player.on:hover{transform:none}.pu-player.on small{opacity:.9}' +
    '.pu-player img{flex:none;margin:0}' +
    '.pu-player strong{display:block}.pu-player small{display:block;opacity:.75}' +
    '.pu-info{display:inline-flex;align-items:center;justify-content:center;width:1.1rem;height:1.1rem;margin-left:.2rem;border:2px solid currentColor;border-radius:50%;font:700 .75rem/1 sans-serif;text-decoration:none;cursor:help;opacity:.7;vertical-align:middle}.pu-info:hover,.pu-info:focus{opacity:1}' +
    '.pu-msg{margin:0;color:#b3261e;font-weight:600}';
  var GROUPS_HELP = 'Un groupe permet de comparer tes scores avec ceux d\'autres joueurs. Tes étoiles et tes challenges sont alors publiés sur le cloud, avec ton pseudo et ta description, visibles par les membres. Un groupe se crée sur demande. Rien n\'est publié sans que tu le décides.';
  var styled = false;
  function ensureStyle() {
    if (styled || !root.document) return;
    styled = true;
    var style = root.document.createElement('style');
    style.textContent = CSS;
    root.document.head.appendChild(style);
  }
  // Crayon jaune dessiné (visible sur le fond bleu de la carte).
  var PENCIL = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 21l1.2-5L16 4.2a2 2 0 0 1 2.8 0l1 1a2 2 0 0 1 0 2.8L8 20 3 21z" fill="#f7c325" stroke="#7a5a00" stroke-width="1.2" stroke-linejoin="round"/><path d="M15 5.2l3.8 3.8" stroke="#7a5a00" stroke-width="1.2"/><path d="M3 21l1.2-5 3.8 3.8L3 21z" fill="#f3d9a4" stroke="#7a5a00" stroke-width="1.2" stroke-linejoin="round"/><path d="M3 21l.6-2.5 1.9 1.9L3 21z" fill="#333"/></svg>';
  // Icône de déconnexion : flèche qui sort d'un cadre ouvert.
  var LOGOUT = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="#c0392b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4"/><path d="M16 8l4 4-4 4"/><path d="M20 12H9"/></svg>';
  function icon(category, size) { return root.ScoringUI && root.ScoringUI.categoryIcon ? root.ScoringUI.categoryIcon(category, size) : ''; }
  function malus(category) { return HANDICAP[category] ? 'Malus : −' + HANDICAP[category] + ' étoile par exercice' : 'Sans malus'; }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function read(key) { try { return JSON.parse(root.localStorage.getItem(key)); } catch (e) { return null; } }
  function write(key, value) { root.localStorage.setItem(key, JSON.stringify(value)); }
  function same(a, b) { return String(a).toLowerCase() === String(b).toLowerCase(); }

  /** Joueurs de tous les jeux, sans doublon (casse ignorée), dans l'ordre alphabétique. */
  function players() {
    var found = [];
    options.games.forEach(function (game) {
      var list = read(game + ':players_list');
      (Array.isArray(list) ? list : []).forEach(function (name) {
        if (typeof name === 'string' && name && !found.some(function (n) { return same(n, name); })) found.push(name);
      });
    });
    return found.sort(function (a, b) { return a.localeCompare(b, 'fr', { sensitivity: 'base' }); });
  }

  function categoryOf(name) {
    for (var i = 0; i < options.games.length; i++) {
      var profile = read(options.games[i] + ':profile:' + name);
      if (profile && CATEGORIES[profile.category]) return profile.category;
    }
    return null;
  }

  function selected() {
    var name = '';
    try { name = root.localStorage.getItem(SELECTED_KEY) || ''; } catch (e) { return ''; }
    return players().filter(function (n) { return n === name; })[0] || '';
  }
  function select(name) { try { root.localStorage.setItem(SELECTED_KEY, name); } catch (e) { /* stockage indisponible */ } }

  /** Crée le joueur dans tous les jeux, au format des jeux, et le sélectionne. */
  var DESCRIPTION_KEY = 'edustar:description:';
  function create(name, category, description) {
    if (!name) throw new Error('Indique un pseudo.');
    if (!CATEGORIES[category]) throw new Error('Choisis ta catégorie : collégien ou adulte.');
    if (players().some(function (n) { return same(n, name); })) throw new Error('Ce pseudo existe déjà sur ce navigateur.');
    options.games.forEach(function (game) {
      var list = read(game + ':players_list');
      list = Array.isArray(list) ? list : [];
      list.push(name);
      write(game + ':players_list', list);
      write(game + ':profile:' + name, { category: category });
      if (!root.localStorage.getItem(game + ':leaderboard:' + name)) write(game + ':leaderboard:' + name, { name: name, category: category, totalStars: 0 });
    });
    if (description) { try { root.localStorage.setItem(DESCRIPTION_KEY + name, description); } catch (e) { /* stockage indisponible */ } }
    select(name);
  }

  var NICKNAME_KEY = 'edustar:nickname:';
  function suggestedNickname(name) {
    var plain = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]/g, '');
    return (plain || 'Joueur').slice(0, 20);
  }
  function nicknameOf(name) {
    var stored = '';
    try { stored = root.localStorage.getItem(NICKNAME_KEY + name) || ''; } catch (e) { /* stockage indisponible */ }
    return stored || suggestedNickname(name);
  }
  function descriptionOf(name) {
    try { return root.localStorage.getItem(DESCRIPTION_KEY + name) || ''; } catch (e) { return ''; }
  }

  // Les réglages s'ajoutent aux précédents : le menu peut déclarer les jeux sans effacer les actions de la page.
  function configure(next) { options = Object.assign({ games: [] }, options, next); }

  function button(label, cls, onClick) {
    var b = root.document.createElement('button');
    b.type = 'button'; b.className = cls || ''; b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }
  async function pick(name) {
    select(name);
    if (options.onSelect) await options.onSelect(name);
    if (options.onChange) options.onChange();
  }

  /* Stylo de la carte : formulaire sous la carte, pseudo et description (la catégorie ne se change pas). Le pseudo et la
   * description servent dans les groupes ; s'ils existent déjà en ligne, ils y sont mis à jour. */
  function editForm(box, name) {
    var doc = root.document, category = categoryOf(name), S = root.Scoring;
    var form = doc.createElement('form');
    form.className = 'pu-form';
    form.innerHTML = '<label class="pu-field">Pseudo <input type="text" name="pu-nick" maxlength="20" autocomplete="off" value="' + esc(nicknameOf(name)) + '"></label>' +
      '<label class="pu-field">Description <input type="text" name="pu-desc" maxlength="40" autocomplete="off" placeholder="Facultative, visible dans les groupes" value="' + esc(descriptionOf(name)) + '"></label>' +
      (CATEGORIES[category] ? '<div><div style="font-weight:700;margin-bottom:4px">Je suis</div><div class="pu-cats"><div class="pu-cat on">' + icon(category, 40) +
        '<span><strong>' + esc(CATEGORIES[category].charAt(0).toUpperCase() + CATEGORIES[category].slice(1)) + '</strong><span class="pu-malus">' + esc(malus(category)) + '</span></span></div></div></div>' : '') +
      '<div><button type="submit" class="' + esc(options.primaryClass || '') + '">Enregistrer</button> <button type="button" name="pu-cancel" class="' + esc(options.ghostClass || '') + '">Annuler</button></div><p class="pu-msg"></p>';
    form.querySelector('[name=pu-cancel]').addEventListener('click', function () { box.textContent = ''; });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var nick = form.elements['pu-nick'].value.trim(), desc = form.elements['pu-desc'].value.trim(), msg = form.querySelector('.pu-msg');
      if (!/^[a-zA-Z0-9]{1,20}$/.test(nick)) { msg.textContent = 'Pseudo : lettres et chiffres, 20 au plus.'; return; }
      if (desc.length > 40) { msg.textContent = 'Description : 40 caractères au plus.'; return; }
      try {
        root.localStorage.setItem(NICKNAME_KEY + name, nick);
        root.localStorage.setItem(DESCRIPTION_KEY + name, desc);
        if (S && S.state(name).exists) S.updateProfile(name, { nickname: nick, description: desc });
      } catch (error) { msg.textContent = 'Enregistrement impossible.'; return; }
      box.textContent = '';
    });
    box.textContent = '';
    box.appendChild(form);
    form.elements['pu-nick'].focus();
  }

  /** Section « Mes groupes » : le panneau de scores en ligne, affiché dans la page. */
  function renderOnline(element, host, backupElement) {
    var doc = root.document;
    element.textContent = '';
    var section = doc.createElement('section');
    section.id = 'pu-online';
    var title = doc.createElement('h2');
    title.append('Mes groupes ');
    var info = doc.createElement('a');
    info.className = 'pu-info';
    info.href = options.helpUrl || 'aide.html';
    info.textContent = 'i';
    info.title = GROUPS_HELP + ' Cliquer pour l\'aide complète.';
    info.setAttribute('aria-label', 'Aide sur les groupes');
    title.appendChild(info);
    var inner = doc.createElement('div');
    section.append(title, inner);
    element.appendChild(section);
    if (backupElement) host.backupMount = backupElement;
    host.helpUrl = host.helpUrl || options.helpUrl || 'aide.html';
    if (root.ScoringUI) root.ScoringUI.mount(inner, host);
    else inner.textContent = 'Les scores en ligne ne sont pas disponibles dans cette version.';
  }

  // Scores partageables du joueur pour tous les jeux, lus dans le stockage local (entrée `<jeu>:leaderboard:<pseudo>` que
  // chaque jeu tient à jour) : le formulaire de partage propose ainsi les scores de n'importe quel jeu, où qu'il soit.
  var SHARE_GAMES = [{ id: 'orthostar', name: 'OrthoStar', challenge: true }, { id: 'verbstar', name: 'VerbStar' }];
  var FIRST_RELEASE_MONTH = '2026-12';
  function shareMetrics(name) {
    var d = new Date(), month = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
    var label = new Date(d.getFullYear(), d.getMonth(), 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    function entry(game) { try { return JSON.parse(root.localStorage.getItem(game + ':leaderboard:' + name)) || {}; } catch (e) { return {}; } }
    var list = [];
    SHARE_GAMES.forEach(function (g) {
      list.push({
        id: g.id + '/stars:' + month, name: 'stars:' + month, game: g.id,
        label: g.name + ' : total d\'étoiles de ' + label,
        format: function (v) { return '★ ' + v; },
        value: function () { return Number(entry(g.id).totalStars) || 0; }
      });
      if (g.challenge) {
        list.push({
          id: g.id + '/challenge:' + month, name: 'challenge:' + month, game: g.id,
          label: g.name + ' : challenge total de ' + label,
          format: function (v) { return v + ' pts'; },
          value: function () { var e = entry(g.id); return (e.challengeMonth || FIRST_RELEASE_MONTH) === month ? Number(e.challenge) || 0 : 0; }
        });
      }
    });
    return list;
  }

  /* Désélectionne le joueur (ses données restent) : la page repasse en mode sans joueur. */
  async function logout() {
    try { root.localStorage.removeItem(SELECTED_KEY); } catch (e) { /* stockage indisponible */ }
    if (options.onLogout) await options.onLogout();
    else if (options.onChange) options.onChange();
  }

  function newPlayerForm(box) {
    var doc = root.document;
    var form = doc.createElement('form');
    form.className = 'pu-form';
    form.innerHTML = '<label class="pu-field">Pseudo du joueur <input type="text" name="pu-nick" maxlength="20" autocomplete="off" placeholder="Mon pseudo"></label>' +
      '<label class="pu-field">Description <input type="text" name="pu-desc" maxlength="40" autocomplete="off" placeholder="Facultative, visible dans les groupes"></label>' +
      '<div><div style="font-weight:700;margin-bottom:4px">Je suis (obligatoire)</div><div class="pu-cats">' + Object.keys(CATEGORIES).map(function (c) {
        var label = CATEGORIES[c].charAt(0).toUpperCase() + CATEGORIES[c].slice(1);
        return '<label class="pu-cat"><input type="radio" name="pu-cat" value="' + c + '">' + icon(Number(c), 40) +
          '<span><strong>' + esc(label) + '</strong><span class="pu-malus">' + esc(malus(Number(c))) + '</span></span></label>';
      }).join('') + '</div></div>' +
      '<div><button type="submit" class="' + esc(options.primaryClass || '') + '">Créer le joueur</button></div><p class="pu-msg"></p>';
    Array.prototype.forEach.call(form.querySelectorAll('input[name="pu-cat"]'), function (r) {
      r.addEventListener('change', function () {
        Array.prototype.forEach.call(form.querySelectorAll('.pu-cat'), function (l) { l.classList.toggle('on', l.querySelector('input').checked); });
      });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var chosen = form.querySelector('input[name="pu-cat"]:checked');
      try { create(form.elements['pu-nick'].value.trim(), chosen ? Number(chosen.value) : 0, form.elements['pu-desc'].value.trim()); }
      catch (error) { form.querySelector('.pu-msg').textContent = error.message; return; }
      pick(selected());
    });
    box.appendChild(form);
    form.elements['pu-nick'].focus();
  }

  /** Bloc « Joueur » : joueur sélectionné (avec modification), choix d'un autre joueur, nouveau joueur. */
  function render(element, opts) {
    ensureStyle();
    var doc = root.document, locked = !!(opts && opts.locked), current = selected(), all = players();
    element.textContent = '';
    var box = doc.createElement('section');
    box.className = 'pu-block';
    box.style.cssText = 'margin:.5rem 0 1rem';
    var formBox = doc.createElement('div'); // formulaire sous les cartes : modification ou nouveau joueur
    function toggleEdit(name) { if (formBox.firstChild) formBox.textContent = ''; else editForm(formBox, name); }
    var title = doc.createElement('h2');
    title.style.margin = '0';
    title.textContent = current ? 'Joueur connecté : ' + current : 'Choisis un joueur';
    box.appendChild(title);
    if (!all.length) {
      var none = doc.createElement('p');
      none.className = 'muted';
      none.textContent = 'Aucun joueur sur ce navigateur pour le moment : crée le premier.';
      box.appendChild(none);
    }
    if (all.length) {
      var row = doc.createElement('div');
      row.className = 'pu-players';
      all.forEach(function (name) {
        var on = name === current, cat = categoryOf(name);
        if (locked && !on) return;
        var inner = icon(cat, 34) + '<span><strong>' + esc(name) + '</strong><small>' + (cat ? esc(CATEGORIES[cat]) : '') + '</small></span>';
        var card;
        if (on) {
          // Carte du joueur connecté : pas un bouton (elle contient le stylo de modification).
          card = doc.createElement('div');
          card.className = 'pu-player on';
          card.setAttribute('aria-current', 'true');
          card.innerHTML = inner;
          var pen = button('', 'pu-pen pu-edit', function () { toggleEdit(current); });
          pen.innerHTML = PENCIL;
          pen.title = 'Modifier mon pseudo et ma description';
          pen.setAttribute('aria-label', 'Modifier mon pseudo et ma description');
          card.appendChild(pen);
          if (!locked) {
            var plug = button('', 'pu-pen pu-edit', logout);
            plug.innerHTML = LOGOUT;
            plug.style.marginLeft = '6px';
            plug.title = 'Se déconnecter';
            plug.setAttribute('aria-label', 'Se déconnecter');
            card.appendChild(plug);
          }
        } else {
          card = button('', 'pu-player', function () { pick(name); });
          card.innerHTML = inner;
        }
        row.appendChild(card);
      });
      box.appendChild(row);
    }
    box.appendChild(formBox);
    if (locked) {
      var note = doc.createElement('p');
      note.className = 'muted';
      note.textContent = 'Une partie est en cours : termine-la pour changer de joueur.';
      box.appendChild(note);
    } else {
      var actions = doc.createElement('div');
      actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:.4rem;margin:.2rem 0';
      actions.appendChild(button('Nouveau joueur', options.primaryClass, function () {
        if (formBox.firstChild) formBox.textContent = ''; else newPlayerForm(formBox);
      }));
      if (!selected() && options.restoreHost && root.ScoringUI && root.ScoringUI.mountRestore) {
        actions.appendChild(button('Restaurer depuis un autre poste', options.ghostClass, function () {
          if (formBox.firstChild) formBox.textContent = ''; else root.ScoringUI.mountRestore(formBox, options.restoreHost());
        }));
      }
      box.appendChild(actions);
    }
    element.appendChild(box);
  }

  root.PlayerUI = { configure: configure, players: players, categoryOf: categoryOf, selected: selected, select: select, descriptionOf: descriptionOf, nicknameOf: nicknameOf, create: create, render: render, renderOnline: renderOnline, shareMetrics: shareMetrics };
})(typeof window !== 'undefined' ? window : globalThis);
