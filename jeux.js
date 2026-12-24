/* Moteur de jeu, adapté d'OrthoStar. Ce qui est propre au jeu (nom, rubriques, concours) est dans config.js ;
   les questions sont dans questions-data.js, produit à partir de donnees/. */
(function () {
'use strict';
var JEU = window.JEU;

var KINDS = {};
JEU.rubriques.forEach(function (r) { KINDS[r.id] = { name: r.nom, hint: r.aide }; });
var KIND_ORDER = JEU.rubriques.map(function (r) { return r.id; });

// Regroupements de rubriques proposés en plus de chacune (config.js), par exemple « Toute l'histoire ».
var GROUPS = JEU.groupes || [];
var LEVELS = { 1: { name: 'Niveau 1', lvl: 'facile' }, 2: { name: 'Niveau 2', lvl: 'moyen' }, 3: { name: 'Niveau 3', lvl: 'difficile' } };
var LEVEL_ORDER = [1, 2, 3];


// Catégorie du joueur : le handicap retire des niveaux de risque et des étoiles. Au challenge total, il retire aussi
// un point par bonne réponse (au minimum 1) et remplace des questions faciles par des questions difficiles
// (`challengeCells` : questions par rubrique et par niveau).
var CATEGORIES = {
  1: { name: 'Collégien ou étranger', handicap: 0, challengeCells: { 1: 10, 2: 10, 3: 10 } },
  2: { name: 'Lycéen ou adulte', handicap: 1, challengeCells: { 1: 5, 2: 10, 3: 15 } }
};
var CATEGORY_ORDER = [1, 2];

var WIN_THRESHOLD = 100;
var LOSE_THRESHOLD = -30;
var QUESTION_LIMIT = 40;
var MIN_VICTORY_POINTS_FOR_STARS = 100;

// Un facteur de risque par niveau d'étoiles. À partir de 3★, le nombre de
// questions est multiplié pour que la victoire reste atteignable malgré des
// gains plus faibles.
var STAR_FACTORS = [
  { stars: 1, factor: 10,  multiplier: 1 },
  { stars: 2, factor: 1,   multiplier: 1 },
  { stars: 3, factor: 0.5, multiplier: 2 },
  { stars: 4, factor: 0.3, multiplier: 4 },
  { stars: 5, factor: 0.1, multiplier: 6 }
];

// Challenge total : questions réparties par rubrique et par niveau selon la catégorie (dans la limite de la banque),
// par séries de 6 (niveau 1, 2, 3, puis on recommence) ; une bonne réponse rapporte son niveau en points, moins le
// handicap (au minimum 1) ; la partie s'arrête à la 3e erreur.
var CHALLENGE_SERIES = 6;
var CHALLENGE_MAX_ERRORS = 3;

/* ================= OUTILS ================= */
function $(id) { return document.getElementById(id); }
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function shuffle(a) {
  a = a.slice();
  for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
function plural(n, word) { return n + ' ' + word + (n > 1 ? 's' : ''); }
// Étoiles pleines et vides, sur le maximum accessible (5 moins le handicap).
function starGlyphs(n, max) { max = max || 5; return '★'.repeat(n) + '☆'.repeat(Math.max(0, max - n)); }
function maxStars(h) { return 5 - (h || 0); }
function factorForStars(n) {
  var hit = STAR_FACTORS.filter(function (s) { return s.stars === clamp(n, 1, 5); })[0];
  return hit ? hit.factor : 10;
}
function multiplierForFactor(f) {
  var hit = STAR_FACTORS.filter(function (s) { return s.factor === f; })[0];
  return hit ? hit.multiplier : 1;
}
// Gain et perte dérivés du facteur : gain × perte reste à peu près constant.
function computeGainLoss(factor) {
  var f = clamp(factor, 0.1, 10);
  return { gain: Math.max(1, Math.round(10 * Math.sqrt(f))), loss: Math.max(1, Math.round(10 / Math.sqrt(f))) };
}

// Une question par ligne des fichiers de donnees/ : une bonne réponse (indice 0) et trois pièges.
var QUESTIONS = (window.QUESTIONS_DATA || []).map(function (q) {
  return { id: q.k + '|' + q.q, kind: q.k, level: q.d, q: { q: q.q, o: [q.ok].concat(q.ko), ok: [0], e: q.e, t: q.t, u: q.u } };
});
function countsFor(kinds, level) {
  return QUESTIONS.filter(function (x) { return kinds.indexOf(x.kind) >= 0 && (level == null || x.level === level); }).length;
}


/* ================= MOIS ET RÉVISIONS ================= */
// Le challenge total et les classements en ligne sont mensuels. Une grosse version paraît chaque mois ; entre deux,
// seuls des correctifs paraissent et ils ne touchent pas aux étoiles. Les étoiles d'une ligne de score durent donc
// tant que la version mensuelle ne modifie pas l'exercice : un exercice est une rubrique à un niveau, une ligne qui
// en regroupe plusieurs (toutes les rubriques, tous les niveaux) dépend de chacun d'eux.
// Mois de la première publication : base des lignes sans révision. Ne jamais le changer (toutes les étoiles
// repartiraient de zéro).
var FIRST_RELEASE_MONTH = '2026-12';
// Exercices modifiés par une version mensuelle, par `rubrique:niveau` (ex. 'lexique:3') : mois (AAAA-MM) de cette
// version. Les lignes de score obtenues avant ce mois sont remises à zéro. Ne se modifie que pour la version
// mensuelle, jamais pour un correctif.
var REVISIONS = {};
function currentMonth() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
function monthLabel(m) { var p = m.split('-'); return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); }
function cellRevision(kind, level) { return REVISIONS[kind + ':' + level] || FIRST_RELEASE_MONTH; }
// Révision d'une sélection : la plus récente de ses exercices (les mois AAAA-MM se comparent comme du texte).
function comboRevision(kinds, levels) {
  var rev = FIRST_RELEASE_MONTH;
  kinds.forEach(function (k) { levels.forEach(function (l) { if (cellRevision(k, l) > rev) rev = cellRevision(k, l); }); });
  return rev;
}
function recordIsCurrent(r) { return (r.rev || FIRST_RELEASE_MONTH) === comboRevision(r.kinds || [], r.levels || []); }

/* ================= COMBINAISONS, RECORDS, ÉTOILES ================= */
// Une combinaison = un ensemble de rubriques + un ensemble de niveaux.
function sortedKinds(k) { return k.slice().sort(function (a, b) { return KIND_ORDER.indexOf(a) - KIND_ORDER.indexOf(b); }); }
function sortedLevels(l) { return l.slice().sort(function (a, b) { return a - b; }); }
function comboKey(kinds, levels) { return sortedKinds(kinds).join('+') + '|' + sortedLevels(levels).join('+'); }
function comboHtml(kinds, levels) {
  var key = sortedKinds(kinds).join('+'), group = GROUPS.filter(function (g) { return sortedKinds(g.rubriques).join('+') === key; })[0];
  return (group ? '<span class="kind-tag">' + group.nom + '</span>' : sortedKinds(kinds).map(function (k) { return '<span class="kind-tag k-' + k + '">' + KINDS[k].name + '</span>'; }).join('')) +
    sortedLevels(levels).map(function (l) { return '<span class="lvl-cube lv-' + l + '">' + l + '</span>'; }).join('');
}
// Étoiles du niveau de risque, avant handicap.
function baseStarsFor(r) {
  if (!r || !r.victory) return 0;
  if (r.factor <= 0.1) return 5;
  if (r.factor <= 0.3) return 4;
  if (r.factor <= 0.5) return 3;
  if (r.factor <= 1) return 2;
  return 1;
}
// Étoiles réellement gagnées : le handicap de la catégorie du joueur au moment
// de la partie est retiré.
function starsFor(r) { return Math.max(0, baseStarsFor(r) - ((r && r.handicap) || 0)); }
function handicap() { return CATEGORIES[state.category || 1].handicap; }
// Une victoire bat toujours une non-victoire ; entre deux victoires, le facteur
// le plus petit l'emporte ; sinon le meilleur score, puis le plus petit facteur.
function isBetterRecord(a, b) {
  if (!b) return true;
  if (a.victory && !b.victory) return true;
  if (!a.victory && b.victory) return false;
  if (a.victory && b.victory) return a.factor !== b.factor ? a.factor < b.factor : a.points > b.points;
  return a.points !== b.points ? a.points > b.points : a.factor < b.factor;
}
function totalStarsOf(records) {
  return Object.keys(records).reduce(function (s, k) { return s + starsFor(records[k]); }, 0);
}

/* ================= STOCKAGE (navigateur uniquement) ================= */
var PREFIX = JEU.id + ':';
var memoryStore = {};
var lsOk = true;
try { localStorage.setItem(PREFIX + '__test__', '1'); localStorage.removeItem(PREFIX + '__test__'); } catch (e) { lsOk = false; }
function lsGet(k) {
  if (lsOk) { try { return localStorage.getItem(PREFIX + k); } catch (e) {} }
  return Object.prototype.hasOwnProperty.call(memoryStore, PREFIX + k) ? memoryStore[PREFIX + k] : null;
}
function lsSet(k, v) {
  if (lsOk) { try { localStorage.setItem(PREFIX + k, v); return; } catch (e) {} }
  memoryStore[PREFIX + k] = v;
}
function lsDelete(k) {
  if (lsOk) { try { localStorage.removeItem(PREFIX + k); return; } catch (e) {} }
  delete memoryStore[PREFIX + k];
}
function lsKeys(prefix) {
  var full = PREFIX + prefix, out = [];
  if (lsOk) {
    try {
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(full) === 0) out.push(k.slice(PREFIX.length)); }
      return out;
    } catch (e) {}
  }
  return Object.keys(memoryStore).filter(function (k) { return k.indexOf(full) === 0; }).map(function (k) { return k.slice(PREFIX.length); });
}
function loadJson(k, dflt) { try { var raw = lsGet(k); return raw ? JSON.parse(raw) : dflt; } catch (e) { return dflt; } }
function saveJson(k, v) { try { lsSet(k, JSON.stringify(v)); } catch (e) {} }

function loadKnownPlayers() { return loadJson('players_list', []); }
function saveKnownPlayers(l) { saveJson('players_list', l); }
function loadCategory(p) { var c = loadJson('profile:' + p, {}).category; if (c > 2) c = 2; return CATEGORIES[c] ? c : null; }
function saveCategory(p, c) { saveJson('profile:' + p, { category: c }); }
function loadStats(p) { return loadJson('stats:' + p, {}); }
function saveStats(p, s) { saveJson('stats:' + p, s); }
// Seules les sélections « un niveau » et « tous les niveaux » existent.
// Les lignes dont un exercice a été modifié depuis sont retirées, et notées pour le profil.
function loadRecords(p) {
  var records = loadJson('records:' + p, {}), dropped = false, reset = [];
  Object.keys(records).forEach(function (k) {
    var n = (records[k].levels || []).length;
    if (n > 1 && n < LEVEL_ORDER.length) { delete records[k]; dropped = true; }
    else if (!recordIsCurrent(records[k])) { reset.push(k); delete records[k]; dropped = true; }
  });
  if (reset.length) noteReset(p, reset);
  if (dropped) { saveJson('records:' + p, records); updateLeaderboard(p); }
  return records;
}
function noteReset(p, keys) {
  var note = loadJson('reset:' + p, null), month = currentMonth();
  var all = note && note.month === month ? note.keys : [];
  keys.forEach(function (k) { if (all.indexOf(k) < 0) all.push(k); });
  saveJson('reset:' + p, { month: month, keys: all });
}
function resetNoteHtml(p) {
  var note = loadJson('reset:' + p, null);
  if (!note || note.month !== currentMonth() || !note.keys.length) return '';
  return '<div class="muted">Étoiles remises à zéro en ' + monthLabel(note.month) + ', exercice modifié : ' + note.keys.map(function (k) {
    var parts = k.split('|'), kinds = parts[0].split('+'), levels = parts[1].split('+');
    return kinds.map(function (x) { return KINDS[x] ? KINDS[x].name : x; }).join(' + ') + ' ' + (levels.length > 1 ? 'tous niveaux' : 'niveau ' + levels[0]);
  }).join(', ') + '.</div>';
}
function saveRecords(p, r) { saveJson('records:' + p, r); updateLeaderboard(p); }
// Meilleur challenge total du joueur pour un mois (par défaut le mois courant) : { points, answered, completed, ts }.
// Un mois a sa propre clé : le challenge repart de zéro chaque mois. Un record sans mois est celui du mois de publication.
function loadChallenge(p, month) {
  month = month || currentMonth();
  var c = loadJson('challenge:' + p + ':' + month, null);
  return c || (month === FIRST_RELEASE_MONTH ? loadJson('challenge:' + p, null) : null);
}
function saveChallengeRecord(p, record) { saveJson('challenge:' + p + ':' + currentMonth(), record); }
function loadConcours(p) { return loadJson('concours:' + p, null); }
function updateLeaderboard(p) {
  var c = loadChallenge(p), k = loadConcours(p);
  saveJson('leaderboard:' + p, { name: p, category: loadCategory(p), totalStars: totalStarsOf(loadRecords(p)), challenge: c ? c.points : 0, challengeMonth: currentMonth(), concours: k ? k.points : null });
}
function loadLeaderboard() {
  var month = currentMonth();
  var list = lsKeys('leaderboard:').map(function (k) { return loadJson(k, null); }).filter(Boolean);
  // Le challenge d'un mois passé ne compte plus.
  list.forEach(function (e) { if ((e.challengeMonth || FIRST_RELEASE_MONTH) !== month) e.challenge = 0; });
  list.sort(function (a, b) { return (b.totalStars || 0) - (a.totalStars || 0); });
  return list;
}

/* ================= ÉTAT ================= */
var state = {
  screen: 'player',
  player: '',
  category: null,
  knownPlayers: loadKnownPlayers(),
  kindSel: null, // une rubrique de KIND_ORDER, ou 'all' pour toutes
  pickSource: 'suggest', // exercice du haut : 'suggest' (tiré au sort), 'custom' (réglé à la main), 'max' (plus rien à proposer)
  levels: { 1: true, 2: false, 3: false, 4: false },
  factor: 10,
  records: {},
  stats: {},
  pool: [],
  activeKinds: [],
  activeLevels: [],
  levelCycle: 0,
  drawReason: null,
  drawLevel: null,
  current: null,
  revealed: false,
  lastCorrect: null,
  lastDelta: 0,
  points: 0,
  gain: 10,
  loss: 10,
  limit: QUESTION_LIMIT,
  pendingEnd: null,
  session: null,
  mode: 'normal', // 'normal' (partie réglée) ou 'challenge' (challenge total)
  plan: [], // challenge : rubrique et niveau de chaque question, dans l'ordre
  errors: 0
};
var app = $('app');

/* ================= ÉCRAN 1 : JOUEUR ================= */
function renderPlayerSelect() {
  state.screen = 'player';
  app.innerHTML = '<p class="muted">Choisis d\'abord un joueur, ou crée-en un, dans ton profil.</p>';
}

/* ================= ÉCRAN 2 : CONFIGURATION ================= */
// Une seule rubrique, ou toutes : jamais deux.
function setupKinds() { return state.kindSel ? kindsOf(state.kindSel) : []; }
function setupLevels() {
  var kinds = setupKinds();
  return LEVEL_ORDER.filter(function (x) { return state.levels[x] && countsFor(kinds, x) > 0; });
}

function renderSetup() {
  state.screen = 'setup';
  var gl = computeGainLoss(state.factor);
  app.innerHTML =
    // Deux façons de choisir l'exercice : automatique (tiré au sort à l'arrivée) ou choisi à la main.
    '<div class="mode-switch" id="modeSwitch"><button type="button" data-m="auto">Automatique</button>' +
    '<button type="button" data-m="choose">Choisir un exercice</button></div>' +
    '<div class="next-box" id="autoPanel"><div class="next-label" id="pickLabel"></div><div class="next-pick" id="pickSummary"></div></div>' +
    '<div id="choosePanel" hidden>' +
    '<h3>Rubrique <span class="h-note">(une seule, ou toutes)</span></h3><div class="chips" id="kindPicker">' + KIND_ORDER.map(function (k) {
      return '<button type="button" class="chip kind k-' + k + '" data-k="' + k + '">' +
        '<strong>' + KINDS[k].name + '</strong><span>' + KINDS[k].hint + '</span><span class="count" data-count-kind="' + k + '"></span></button>';
    }).join('') +
    GROUPS.map(function (g) {
      return '<button type="button" class="chip kind k-all" data-k="' + g.id + '"><strong>' + g.nom + '</strong><span>Ses thèmes mélangés</span><span class="count" data-count-kind="' + g.id + '"></span></button>';
    }).join('') +
    '<button type="button" class="chip kind k-all" data-k="all"><strong>Toutes les rubriques</strong><span>Toutes mélangées</span><span class="count" data-count-kind="all"></span></button>' +
    '</div>' +
    '<h3>Niveaux de difficulté <span class="h-note">(un niveau, ou tous)</span></h3><div class="chips" id="levelPicker">' + LEVEL_ORDER.map(function (l) {
      return '<button type="button" class="chip level lv-' + l + (state.levels[l] ? ' on' : '') + '" data-l="' + l + '">' +
        '<strong>' + LEVELS[l].name + '</strong><span data-level-desc="' + l + '">' + LEVELS[l].lvl + '</span><span class="count" data-count-level="' + l + '"></span></button>';
    }).join('') +
    '<button type="button" class="chip level lv-all" data-l="all"><strong>Tous les niveaux</strong><span>de 1 à 3</span><span class="count" data-count-level="all"></span></button>' +
    '</div>' +
    '<h3>Facteur de risque</h3>' +
    '<div class="combo-status" id="comboStatus"></div>' +
    '<div class="stars-picker" id="factorPicker">' + STAR_FACTORS.filter(function (s) { return s.stars > handicap(); }).map(function (s) {
      return '<button type="button" class="star-opt' + (state.factor === s.factor ? ' on' : '') + '" data-f="' + s.factor + '">' +
        '<span class="star-glyphs">' + starGlyphs(s.stars - handicap(), maxStars(handicap())) + '</span><span>×' + s.factor + (s.multiplier > 1 ? ' · ' + s.multiplier + '× questions' : '') + '</span></button>';
    }).join('') + '</div>' +
    '<div class="risk-preview"><span class="gain">Bonne réponse <b id="gainPreview">+' + gl.gain + '</b></span>' +
    '<span class="loss">Mauvaise réponse <b id="lossPreview">−' + gl.loss + '</b></span></div></div>' +
    '<div class="actions"><button class="btn primary big-btn" id="startBtn" type="button">Commencer</button>' +
    '<button class="btn ghost" id="suggestBtn" type="button" title="Tirer un autre exercice conseillé">🎲 Tirer un exo</button>' +
    '<button class="btn ghost" id="harderBtn" type="button" title="Ajouter une étoile : plus de risque, plus de mérite">＋ ★ Plus difficile</button></div>' +
    concoursBoxHtml() + challengeBoxHtml();

  Array.prototype.forEach.call(document.querySelectorAll('#modeSwitch button'), function (b) {
    b.addEventListener('click', function () {
      showSetupMode(b.getAttribute('data-m'));
      if (b.getAttribute('data-m') === 'auto') applySuggestion(); else { state.pickSource = 'custom'; refreshSetup(); }
    });
  });

  $('suggestBtn').addEventListener('click', applySuggestion);
  $('harderBtn').addEventListener('click', function () {
    var cur = STAR_FACTORS.filter(function (x) { return x.factor === state.factor; })[0];
    if (cur && cur.stars < 5) { state.factor = factorForStars(cur.stars + 1); refreshFactor(); }
  });
  Array.prototype.forEach.call(document.querySelectorAll('#kindPicker .chip'), function (b) {
    b.addEventListener('click', function () { state.pickSource = 'custom'; state.kindSel = b.getAttribute('data-k'); refreshSetup(); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('#levelPicker .chip'), function (b) {
    b.addEventListener('click', function () { state.pickSource = 'custom'; clickLevel(b.getAttribute('data-l')); refreshSetup(); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('#factorPicker .star-opt'), function (b) {
    b.addEventListener('click', function () { state.pickSource = 'custom'; state.factor = parseFloat(b.getAttribute('data-f')); refreshFactor(); });
  });
  $('startBtn').addEventListener('click', startGame);
  $('challengeBtn').addEventListener('click', startChallenge);
  $('concoursBtn').addEventListener('click', startConcours);
  showSetupMode('auto');
  applySuggestion();
}
function showSetupMode(m) {
  Array.prototype.forEach.call(document.querySelectorAll('#modeSwitch button'), function (b) { b.classList.toggle('on', b.getAttribute('data-m') === m); });
  $('autoPanel').hidden = m !== 'auto';
  $('choosePanel').hidden = m !== 'choose';
  $('suggestBtn').hidden = m !== 'auto';
  $('harderBtn').hidden = m !== 'auto';
}

// Sélections de niveaux autorisées : un seul niveau, ou tous les niveaux.
function selectedLevels() { return LEVEL_ORDER.filter(function (x) { return state.levels[x]; }); }
function setLevels(list) { LEVEL_ORDER.forEach(function (x) { state.levels[x] = list.indexOf(x) >= 0; }); }
function clickLevel(v) { setLevels(v === 'all' ? LEVEL_ORDER.slice() : [+v]); }

function refreshFactor() {
  Array.prototype.forEach.call(document.querySelectorAll('#factorPicker .star-opt'), function (b) {
    b.classList.toggle('on', parseFloat(b.getAttribute('data-f')) === state.factor);
  });
  var g = computeGainLoss(state.factor);
  $('gainPreview').textContent = '+' + g.gain;
  $('lossPreview').textContent = '−' + g.loss;
  refreshSummary();
}
// Bloc du haut : l'exercice qui sera joué, tiré au sort ou choisi à la main.
function refreshSummary() {
  var kinds = setupKinds(), levels = setupLevels();
  $('pickLabel').textContent = state.pickSource === 'custom' ? 'Ta sélection' : '🎲 Exercice conseillé';
  if (!kinds.length || !levels.length) {
    $('pickSummary').innerHTML = '<span class="muted">Choisis une rubrique et un niveau.</span>';
    return;
  }
  var opt = STAR_FACTORS.filter(function (x) { return x.factor === state.factor; })[0];
  $('harderBtn').disabled = opt.stars >= 5;
  $('pickSummary').innerHTML = '<span class="combo">' + comboHtml(kinds, levels) + '</span> ' +
    '<span class="star-glyphs has">' + starGlyphs(opt.stars - handicap(), maxStars(handicap())) + '</span> <span class="muted">(×' + state.factor + ')</span>' +
    (state.pickSource === 'max' ? '<div class="muted">Toutes les lignes ont le maximum d\'étoiles. Bravo ! Choisis librement un exercice.</div>' : '');
}

// Met à jour les compteurs, affiche le meilleur résultat de la sélection et
// présélectionne le niveau d'étoiles suivant.
function contentText(kinds, level) { return plural(countsFor(kinds, level), 'question'); }
/* Exercice conseillé : une rubrique au hasard, puis une ligne de score au
   hasard parmi les prochaines marches de cette rubrique. */
var LEVEL_SETS = [[1], [2], [3], [1, 2, 3]];
var KIND_SELS = KIND_ORDER.concat(GROUPS.map(function (g) { return g.id; }), ['all']);
function kindsOf(sel) {
  if (sel === 'all') return KIND_ORDER.slice();
  var group = GROUPS.filter(function (g) { return g.id === sel; })[0];
  return group ? group.rubriques.slice() : [sel];
}
function lineStars(kinds, levels) { return starsFor(state.records[comboKey(kinds, levels)]); }
// Prochaines marches d'une rubrique : chaque ligne ouverte qui n'a pas encore
// Prochaines marches d'une rubrique : chaque ligne ouverte qui n'a pas encore
// le maximum d'étoiles, avec une étoile de plus que son meilleur résultat. Un
// niveau seul est toujours ouvert ; « tous les niveaux » s'ouvre quand chacun
// en a une.
function nextSteps(sel) {
  var kinds = kindsOf(sel), max = maxStars(handicap()), single = {}, out = [];
  LEVEL_ORDER.forEach(function (l) { single[l] = lineStars(kinds, [l]); });
  LEVEL_SETS.forEach(function (lv) {
    if (lv.some(function (l) { return countsFor(kinds, l) === 0; })) return;
    var open = lv.length === 1 || lv.every(function (l) { return single[l] >= 1; });
    var stars = lineStars(kinds, lv);
    if (open && stars < max) out.push({ sel: sel, levels: lv, stars: stars + 1 });
  });
  return out;
}
function suggestion() {
  var sels = shuffle(KIND_SELS);
  for (var i = 0; i < sels.length; i++) {
    var steps = nextSteps(sels[i]);
    if (steps.length) return steps[Math.floor(Math.random() * steps.length)];
  }
  return null;
}
function applySuggestion() {
  var s = suggestion();
  if (!s) { state.pickSource = 'max'; refreshSetup(); return; }
  state.pickSource = 'suggest';
  state.kindSel = s.sel;
  setLevels(s.levels);
  refreshSetup();
  state.factor = factorForStars(s.stars + handicap());
  refreshFactor();
}

function refreshSetup() {
  var kinds = setupKinds(), levels = setupLevels();
  KIND_ORDER.forEach(function (k) { document.querySelector('[data-count-kind="' + k + '"]').textContent = contentText([k], null); });
  GROUPS.concat([{ id: 'all', rubriques: KIND_ORDER }]).forEach(function (g) { document.querySelector('[data-count-kind="' + g.id + '"]').textContent = contentText(g.rubriques, null); });
  Array.prototype.forEach.call(document.querySelectorAll('#kindPicker .chip'), function (b) {
    b.classList.toggle('on', b.getAttribute('data-k') === state.kindSel);
  });
  LEVEL_ORDER.forEach(function (l) { document.querySelector('[data-count-level="' + l + '"]').textContent = contentText(kinds, l); });
  document.querySelector('[data-count-level="all"]').textContent = contentText(kinds, null);
  var all = selectedLevels().length === LEVEL_ORDER.length;
  Array.prototype.forEach.call(document.querySelectorAll('#levelPicker .chip'), function (b) {
    var v = b.getAttribute('data-l');
    b.classList.toggle('on', v === 'all' ? all : (!all && !!state.levels[+v]));
  });
  var ready = kinds.length > 0 && levels.length > 0;
  $('startBtn').disabled = !ready;
  if (!ready) {
    $('comboStatus').innerHTML = '<span class="muted">' + (kinds.length ? 'Choisis au moins un niveau.' : 'Choisis une rubrique, ou toutes.') + '</span>';
    refreshSummary();
    return;
  }
  var r = state.records[comboKey(kinds, levels)] || null, stars = starsFor(r);
  var cubes = '<span class="combo">' + comboHtml(kinds, levels) + '</span> ';
  if (!r) $('comboStatus').innerHTML = cubes + 'Aucune partie jouée avec cette sélection.';
  else if (r.victory) $('comboStatus').innerHTML = cubes + 'Meilleur niveau : <span class="star-glyphs">' + starGlyphs(stars, maxStars(r.handicap)) + '</span> <span class="muted">(×' + r.factor + ')</span>';
  else $('comboStatus').innerHTML = cubes + 'Pas encore de victoire — meilleur score : <b>' + r.points + ' pts</b>';
  var base = baseStarsFor(r);
  state.factor = factorForStars(clamp(base ? base + 1 : 1, handicap() + 1, 5));
  refreshFactor();
}

/* ================= CHALLENGE TOTAL ================= */
// Ordre des questions : séries de 6 questions d'un même niveau, du niveau 1 au niveau 3, puis un nouveau tour. Dans une
// série, les rubriques sont mélangées. Une rubrique ne fournit pas plus de questions qu'elle n'en a.
function challengePlan() {
  var series = {};
  LEVEL_ORDER.forEach(function (l) {
    var cells = [];
    for (var i = 0; i < challengeCells()[l]; i++) KIND_ORDER.forEach(function (k) { if (i < countsFor([k], l)) cells.push({ kind: k, level: l }); });
    series[l] = [];
    for (var j = 0; j < cells.length; j += CHALLENGE_SERIES) series[l].push(shuffle(cells.slice(j, j + CHALLENGE_SERIES)));
  });
  var plan = [];
  for (var round = 0; LEVEL_ORDER.some(function (l) { return series[l].length > round; }); round++)
    LEVEL_ORDER.forEach(function (l) { if (series[l][round]) plan = plan.concat(series[l][round]); });
  return plan;
}
function challengeCells() { return CATEGORIES[state.category || 1].challengeCells; }
function challengeGain(level) { return Math.max(1, level - handicap()); }
function challengeMax(plan) { return plan.reduce(function (s, c) { return s + challengeGain(c.level); }, 0); }
function challengeCellsText() {
  var cells = challengeCells(), same = LEVEL_ORDER.every(function (l) { return cells[l] === cells[1]; });
  if (same) return 'jusqu\'à ' + cells[1] + ' par rubrique et par niveau';
  return 'jusqu\'à ' + LEVEL_ORDER.map(function (l) { return cells[l] + ' au niveau ' + l; }).join(', ') + ' par rubrique : plus de questions difficiles';
}
function challengeBoxHtml() {
  var plan = challengePlan(), best = loadChallenge(state.player);
  return '<div class="next-box challenge-box"><div class="next-label">🏆 Challenge total · ' + monthLabel(currentMonth()) + '</div>' +
    '<div class="next-pick">' + plan.length + ' questions : ' + challengeCellsText() + ', par séries de ' + CHALLENGE_SERIES + ' (niveau 1, 2, 3, puis on recommence). ' +
    'Chaque bonne réponse rapporte son niveau en points' + (handicap() ? ', moins ' + plural(handicap(), 'point') + ' (handicap de ta catégorie, au minimum 1)' : '') + ' (' + challengeMax(plan) + ' au maximum). La partie s\'arrête à la ' + CHALLENGE_MAX_ERRORS + 'e erreur.</div>' +
    '<div class="muted">' + (best ? 'Ton record du mois : <b>' + best.points + ' pts</b>' + (best.completed ? ' (challenge terminé)' : ' · ' + plural(best.answered, 'question')) : 'Pas encore de record ce mois-ci.') + ' Le classement du challenge repart de zéro chaque mois.</div>' +
    '<div class="actions"><button class="btn primary" id="challengeBtn" type="button">Lancer le challenge</button></div></div>';
}
function startChallenge() {
  state.mode = 'challenge';
  state.plan = challengePlan();
  state.activeKinds = KIND_ORDER.slice();
  state.activeLevels = [state.plan[0].level];
  state.limit = state.plan.length;
  state.stats = loadStats(state.player);
  resetSession();
  nextQuestion();
  renderQuiz();
}
// Garde le meilleur score ; renvoie { best, isNew }.
function saveChallenge() {
  var s = state.session, before = loadChallenge(state.player);
  var cand = { points: state.points, answered: s.correct + s.wrong, completed: state.errors < CHALLENGE_MAX_ERRORS && s.played >= state.limit, handicap: handicap(), ts: Date.now() };
  var isNew = !before || cand.points > before.points;
  if (isNew) { saveChallengeRecord(state.player, cand); updateLeaderboard(state.player); }
  return { best: isNew ? cand : before, isNew: isNew && cand.points > 0 };
}

/* ================= PARTIE ================= */
function startGame() {
  if (!setupKinds().length || !setupLevels().length) return;
  state.mode = 'normal';
  state.activeKinds = setupKinds();
  state.activeLevels = setupLevels();
  state.pool = QUESTIONS.filter(function (x) { return state.activeKinds.indexOf(x.kind) >= 0 && state.activeLevels.indexOf(x.level) >= 0; });
  var gl = computeGainLoss(state.factor);
  state.gain = gl.gain; state.loss = gl.loss;
  state.limit = QUESTION_LIMIT * multiplierForFactor(state.factor);
  state.stats = loadStats(state.player);
  state.records = loadRecords(state.player);
  resetSession();
  nextQuestion();
  renderQuiz();
}
function resetSession() {
  state.points = 0;
  state.pendingEnd = null;
  state.levelCycle = 0;
  state.session = { correct: 0, wrong: 0, seen: {}, played: 0 };
  state.errors = 0;
}

// Poids de tirage d'une question, calculé sur les 10 dernières tentatives de
// CE joueur : plus d'erreurs ou plus longtemps sans la revoir = plus de chances.
function drawWeight(x) {
  var s = state.stats[x.id];
  if (!s || !s.attempts || !s.attempts.length) return 31;
  var fails = s.attempts.filter(function (a) { return !a.correct; }).length;
  var days = (Date.now() - s.attempts[s.attempts.length - 1].ts) / 86400000;
  return 1 + fails * 3 + Math.min(30, days);
}
// Choix du niveau : le plus facile sous 21 points, le plus difficile au-dessus
// de 79, sinon rotation régulière du plus facile au plus difficile.
function pickLevel() {
  var lv = sortedLevels(state.activeLevels);
  if (lv.length === 1) return { level: lv[0], reason: 'unique' };
  if (state.points < 21) return { level: lv[0], reason: 'low' };
  if (state.points > 79) return { level: lv[lv.length - 1], reason: 'high' };
  var level = lv[state.levelCycle % lv.length];
  state.levelCycle++;
  return { level: level, reason: 'rotation' };
}
function weighted(c) {
  var w = c.map(drawWeight), total = w.reduce(function (a, b) { return a + b; }, 0), r = Math.random() * total;
  for (var i = 0; i < c.length; i++) { r -= w[i]; if (r <= 0) return c[i]; }
  return c[c.length - 1];
}
// Une question ne revient jamais dans la même partie, sauf si toute la sélection est épuisée.
function pickFromLevel(level) {
  var seen = state.session.seen;
  function fresh(x) { return !seen[x.id]; }
  var c = state.pool.filter(function (x) { return x.level === level && fresh(x); });
  if (!c.length) c = state.pool.filter(fresh);
  if (!c.length) c = state.pool.filter(function (x) { return x.level === level && (!state.current || x.id !== state.current.x.id); });
  if (!c.length) c = state.pool.slice();
  // Rubriques à égalité : d'abord une rubrique au hasard, puis une question pondérée dans cette rubrique.
  var kinds = KIND_ORDER.filter(function (k) { return c.some(function (x) { return x.kind === k; }); });
  if (kinds.length > 1) {
    var kind = kinds[Math.floor(Math.random() * kinds.length)];
    c = c.filter(function (x) { return x.kind === kind; });
  }
  return weighted(c);
}

function nextQuestion() {
  var x;
  if (state.mode === 'challenge') {
    var cell = state.plan[Math.min(state.session.played, state.plan.length - 1)];
    state.activeLevels = [cell.level];
    state.pool = QUESTIONS.filter(function (q) { return q.kind === cell.kind && q.level === cell.level; });
    state.drawReason = 'challenge'; state.drawLevel = cell.level;
    x = pickFromLevel(cell.level);
  } else {
    var p = pickLevel();
    state.drawReason = p.reason; state.drawLevel = p.level;
    x = pickFromLevel(p.level);
  }
  state.current = { x: x, order: shuffle(x.q.o.map(function (_, i) { return i; })), chosen: [] };
  state.revealed = false;
  state.session.played++;
}
function drawHint() {
  var n = LEVELS[state.drawLevel].name;
  if (state.drawReason === 'low') return 'Palier forcé (< 21 pts) · ' + n;
  if (state.drawReason === 'high') return 'Palier forcé (> 79 pts) · ' + n;
  if (state.drawReason === 'unique') return 'Seul niveau sélectionné';
  return 'Rotation régulière · ' + n;
}

function recordAttempt(id, correct) {
  var s = state.stats[id] || { attempts: [] };
  s.attempts.push({ correct: correct, ts: Date.now() });
  if (s.attempts.length > 10) s.attempts.shift();
  state.stats[id] = s;
}

function answer() {
  if (state.revealed) return;
  var cur = state.current, q = cur.x.q;
  if (!cur.chosen.length) return;
  var allGood = cur.chosen.every(function (i) { return q.ok.indexOf(i) >= 0; });
  var correct = allGood && cur.chosen.length === q.ok.length;
  // Seulement une partie des orthographes admises, sans erreur : ni réussite
  // ni échec, le score ne bouge pas.
  state.lastNeutral = allGood && !correct;
  state.revealed = true;
  if (state.lastNeutral) {
    state.lastCorrect = null;
    state.lastDelta = 0;
    if (state.session.played >= state.limit) state.pendingEnd = state.mode === 'challenge' ? 'victory' : 'limit';
    renderQuiz();
    return;
  }
  recordAttempt(cur.x.id, correct);
  saveStats(state.player, state.stats);
  if (correct) state.session.correct++; else state.session.wrong++;
  var seen = state.session.seen[cur.x.id] = state.session.seen[cur.x.id] || { correct: 0, wrong: 0, x: cur.x };
  if (correct) seen.correct++; else seen.wrong++;
  if (state.mode === 'challenge') {
    state.lastDelta = correct ? challengeGain(cur.x.level) : 0;
    state.points += state.lastDelta;
    if (!correct) state.errors++;
    state.lastCorrect = correct;
    if (state.errors >= CHALLENGE_MAX_ERRORS) state.pendingEnd = 'defeat';
    else if (state.session.played >= state.limit) state.pendingEnd = 'victory';
    renderQuiz();
    return;
  }
  state.lastDelta = correct ? state.gain : -state.loss;
  state.points += state.lastDelta;
  state.lastCorrect = correct;
  state.revealed = true;
  if (state.points >= WIN_THRESHOLD) state.pendingEnd = 'victory';
  else if (state.points <= LOSE_THRESHOLD) state.pendingEnd = 'defeat';
  else if (state.session.played >= state.limit) state.pendingEnd = 'limit';
  renderQuiz();
}
function advance() {
  if (state.pendingEnd) { renderResults(state.pendingEnd); return; }
  nextQuestion();
  renderQuiz();
}

// Question, précédée du texte à lire quand il y en a un ; lien vers le chapitre du cours après la réponse.
function textHtml(q) { return q.t ? '<div class="texte">' + esc(q.t) + '</div>' : ''; }
function courseLink(q) { return q.u ? '<a href="' + esc(q.u) + '" target="_blank" rel="noopener">Voir le cours</a>' : ''; }


function renderQuiz() {
  state.screen = 'quiz';
  var cur = state.current, x = cur.x, q = x.q;
  var ratio = clamp((state.points - LOSE_THRESHOLD) / (WIN_THRESHOLD - LOSE_THRESHOLD), 0, 1) * 100;
  var remaining = Math.max(0, state.limit - state.session.played);

  var opts = cur.order.map(function (i, n) {
    var cls = 'opt';
    if (state.revealed) {
      if (q.ok.indexOf(i) >= 0) cls += (state.lastNeutral && cur.chosen.indexOf(i) < 0) ? ' missed' : ' good';
      else if (cur.chosen.indexOf(i) >= 0) cls += ' bad';
    } else if (cur.chosen.indexOf(i) >= 0) cls += ' sel';
    return '<button type="button" class="' + cls + '" data-i="' + i + '"' + (state.revealed ? ' disabled' : '') + '><kbd>' + (n + 1) + '</kbd> ' + esc(q.o[i]) + '</button>';
  }).join('');

  var feedback = '';
  if (state.revealed) {
    var right = q.ok.map(function (i) { return '<b>' + esc(q.o[i]) + '</b>'; }).join(' et ');
    var missed = q.ok.filter(function (i) { return cur.chosen.indexOf(i) < 0; }).map(function (i) { return '<b>' + esc(q.o[i]) + '</b>'; }).join(' et ');
    var next = '<div class="actions"><button class="btn primary" id="nextBtn" type="button">' + (state.pendingEnd ? 'Voir le résultat' : 'Continuer') + '</button></div>';
    // Réponse juste : Continuer vient avant l'explication, pour enchaîner sur
    // téléphone sans faire défiler ; sinon l'explication passe d'abord.
    var early = state.lastCorrect === true;
    feedback = '<div class="feedback ' + (state.lastNeutral ? 'fb-neutral' : state.lastCorrect ? 'fb-ok' : 'fb-ko') + '">' +
      '<div class="fb-title"><span>' + (state.lastNeutral ? '≈ Attention : il existait d\'autres orthographes possibles : ' + missed + '.'
        : state.lastCorrect ? '✓ Bien joué.' : '✗ Réponse : ' + right) + '</span>' +
      '<span class="fb-pts">' + (state.lastNeutral ? '±0' : state.mode === 'challenge' && !state.lastCorrect ? 'Erreur ' + state.errors + '/' + CHALLENGE_MAX_ERRORS
        : state.lastDelta > 0 ? '+' + state.lastDelta : '−' + (-state.lastDelta)) + '</span></div>' +
      (state.lastNeutral ? '<div class="muted">Ni réussite ni erreur : le score ne change pas.</div>' : '') +
      (early ? next : '') +
      '<div>' + esc(q.e) + '</div>' +
      '<div>' + courseLink(q) + '</div></div>' +
      (early ? '' : next);
  }

  // Le score vient sous la question et les réponses : sur téléphone, on répond
  // sans avoir à faire défiler l'écran.
  var score = state.mode === 'challenge' ? challengeScoreHtml() :
    '<div class="quiz-score"><div class="quiz-top"><div><div class="points ' + (state.points >= 0 ? 'pos' : 'neg') + '">' + (state.points > 0 ? '+' : '') + String(state.points).replace('-', '−') + '</div><div class="muted">points · ' + esc(state.player) + '</div></div>' +
    '<button type="button" class="btn ghost" id="stopBtn">Terminer</button></div>' +
    '<div class="gauge"><div class="gauge-marker" style="left:' + ratio + '%"></div></div>' +
    '<div class="gauge-labels"><span>Défaite −' + (-LOSE_THRESHOLD) + '</span><span>Victoire ' + WIN_THRESHOLD + '</span></div>' +
    '<div class="draw-hint muted">' + drawHint() + ' · ' + plural(remaining, 'question') + ' restante' + (remaining > 1 ? 's' : '') + '</div></div>';

  app.innerHTML =
    '<div class="qcard lv-border-' + x.level + '">' +
    '<div class="qtags"><span class="kind-tag k-' + x.kind + '">' + KINDS[x.kind].name + '</span><span class="lvl-cube lv-' + x.level + '">' + x.level + '</span></div>' +
    textHtml(q) + '<div class="question">' + esc(q.q) + '</div>' +
    '<div class="options" id="options">' + opts + '</div>' +
    feedback + '</div>' + score;

  $('stopBtn').addEventListener('click', function () { renderResults('stopped'); });
  if ($('nextBtn')) $('nextBtn').addEventListener('click', advance);
  if (!state.revealed) {
    $('options').addEventListener('click', function (e) { var b = e.target.closest('.opt'); if (b) choose(+b.getAttribute('data-i')); });
  }
}
function challengeScoreHtml() {
  var n = state.session.played, ratio = clamp(100 * n / state.limit, 0, 100), lv = state.drawLevel;
  var lives = '';
  for (var i = 0; i < CHALLENGE_MAX_ERRORS; i++) lives += i < state.errors ? '✗' : '●';
  return '<div class="quiz-score"><div class="quiz-top"><div><div class="points pos">' + state.points + '</div><div class="muted">points · ' + esc(state.player) + '</div></div>' +
    '<button type="button" class="btn ghost" id="stopBtn">Terminer</button></div>' +
    '<div class="gauge"><div class="gauge-marker" style="left:' + ratio + '%"></div></div>' +
    '<div class="gauge-labels"><span>Question ' + n + ' / ' + state.limit + '</span><span class="lives" title="Erreurs : ' + state.errors + ' sur ' + CHALLENGE_MAX_ERRORS + '">' + lives + '</span></div>' +
    '<div class="draw-hint muted">Challenge total · ' + LEVELS[lv].name + ' · une bonne réponse rapporte ' + plural(challengeGain(lv), 'point') + '</div></div>';
}
function choose(i) { state.current.chosen = [i]; answer(); }

/* ================= RÉSULTATS ================= */
function saveRecordFor(mode) {
  var key = comboKey(state.activeKinds, state.activeLevels);
  var cand = { factor: state.factor, points: state.points, victory: mode === 'victory' && state.points >= MIN_VICTORY_POINTS_FOR_STARS,
    handicap: handicap(), kinds: sortedKinds(state.activeKinds), levels: sortedLevels(state.activeLevels),
    rev: comboRevision(state.activeKinds, state.activeLevels) };
  var before = starsFor(state.records[key]);
  if (isBetterRecord(cand, state.records[key] || null)) {
    state.records[key] = cand;
    saveRecords(state.player, state.records);
  }
  return starsFor(state.records[key]) - before;
}

function renderResults(mode) {
  state.screen = 'result';
  var s = state.session, total = s.correct + s.wrong, pct = total ? Math.round(100 * s.correct / total) : 0;
  var challenge = state.mode === 'challenge';
  var labels = challenge
    ? { victory: ['Challenge terminé : toutes les questions !', 'win'], defeat: [CHALLENGE_MAX_ERRORS + ' erreurs : fin du challenge', 'stop'], stopped: ['Challenge interrompu', 'stop'] }
    : { victory: ['Partie gagnée', 'win'], defeat: ['Partie perdue', 'lose'], limit: ['Limite de questions atteinte', 'stop'], stopped: ['Partie interrompue', 'stop'] };
  var newStars = challenge ? 0 : saveRecordFor(mode);
  var ch = challenge ? saveChallenge() : null;

  var byLevel = {}; LEVEL_ORDER.forEach(function (l) { byLevel[l] = { c: 0, w: 0 }; });
  Object.keys(s.seen).forEach(function (id) { var e = s.seen[id]; byLevel[e.x.level].c += e.correct; byLevel[e.x.level].w += e.wrong; });
  var worst = Object.keys(s.seen).map(function (id) { return s.seen[id]; }).filter(function (e) { return e.wrong > 0; })
    .sort(function (a, b) { return b.wrong - a.wrong; }).slice(0, 5);

  app.innerHTML =
    '<div class="result-hero"><div class="status ' + labels[mode][1] + '">' + labels[mode][0] + '</div>' +
    '<div class="big ' + labels[mode][1] + '">' + String(state.points).replace('-', '−') + ' pts</div>' +
    '<div class="muted">' + pct + ' % de réussite · ' + s.correct + ' bonne' + (s.correct > 1 ? 's' : '') + ' réponse' + (s.correct > 1 ? 's' : '') + ' sur ' + total + '</div>' +
    (ch ? '<div class="muted">Question ' + s.played + ' / ' + state.limit + '</div>' +
      (ch.isNew ? '<div class="new-stars">🏆 Nouveau record !</div>' : '<div class="muted">Ton record : <b>' + ch.best.points + ' pts</b></div>') : '') +
    (newStars > 0 ? '<div class="new-stars">+' + newStars + ' ★ — ' + starGlyphs(starsFor(state.records[comboKey(state.activeKinds, state.activeLevels)]), maxStars(handicap())) + '</div>' : '') +
    '</div>' +
    '<div class="breakdown">' + LEVEL_ORDER.map(function (l) {
      var t = byLevel[l], n = t.c + t.w, p = n ? Math.round(100 * t.c / n) : 0;
      return '<div class="bd-row"><span class="lvl-cube lv-' + l + '">' + l + '</span><span class="bd-name">' + LEVELS[l].name + '</span>' +
        '<span class="bd-track"><span class="bd-fill lv-bg-' + l + '" style="width:' + p + '%"></span></span><span class="bd-num">' + (n ? p + ' %' : '—') + '</span></div>';
    }).join('') + '</div>' +
    (worst.length ? '<h3>À revoir en priorité</h3><ul class="worst">' + worst.map(function (e) {
      var q = e.x.q;
      return '<li><span>' + esc(q.q) + ' → <b>' + esc(q.o[0]) + '</b></span> ' + courseLink(q) + '</li>';
    }).join('') + '</ul>' : '') +
    // Profil et classement sont dans le menu : ici, seulement reprendre une
    // partie interrompue, ou en commencer une nouvelle depuis les réglages.
    '<div class="actions">' + (mode === 'stopped' ? '<button class="btn primary" id="resumeBtn" type="button">Reprendre où j\'en étais</button>' : '') +
    '<button class="btn ' + (mode === 'stopped' ? 'ghost' : 'primary') + '" id="newGameBtn" type="button">Nouvelle partie</button></div>';

  if ($('resumeBtn')) $('resumeBtn').addEventListener('click', function () { nextQuestion(); renderQuiz(); });
  $('newGameBtn').addEventListener('click', renderSetup);
}

/* ================= PROFIL ================= */
// Profil et classement ont leur propre onglet : ils s'affichent à côté de
// l'écran de jeu sans le remplacer, une partie en cours reste intacte.
function goTab(tab) { if (location.hash !== '#' + tab) location.hash = '#' + tab; else showTab(tab); }
// Le menu affiche le joueur en cours : « Profil Xavier ».
function refreshProfileLabel() {
  var a = document.querySelector('.nav [data-tab="profil"]');
  if (a) a.textContent = hasPlayer() ? 'Profil ' + state.player.trim() : 'Profil';
}
function showTab(tab) {
  // Sans joueur sélectionné, « Jouer » renvoie au profil, où l'on choisit ou crée un joueur.
  if (tab === 'jeu' && !busy() && !hasPlayer()) { goTab('profil'); return; }
  if (tab === 'profil') renderProfile();
  else if (tab === 'classement') renderLeaderboard();
}
function hasPlayer() { var n = state.player.trim(); return !!n && state.knownPlayers.indexOf(n) >= 0 && !!state.category; }

/* Adopte le joueur sélectionné dans le bloc « Joueur » (partagé avec EduStar et les autres jeux). */
function adoptPlayer(name) {
  // Joueur créé dans EduStar ou un autre jeu : il est inscrit ici avec sa catégorie.
  var category = loadCategory(name) || (window.PlayerUI && window.PlayerUI.categoryOf(name)) || null;
  if (category && !loadCategory(name)) saveCategory(name, category);
  state.knownPlayers = loadKnownPlayers();
  if (category && state.knownPlayers.indexOf(name) < 0) { state.knownPlayers.push(name); saveKnownPlayers(state.knownPlayers); }
  state.player = name; state.category = category;
  state.records = loadRecords(name); saveRecords(name, state.records);
  refreshProfileLabel();
}
function configurePlayerUI() {
  if (!window.PlayerUI) return;
  window.PlayerUI.configure({
    games: ['orthostar', 'verbstar', 'hablastar', 'atlasstar'], primaryClass: 'btn primary', ghostClass: 'btn ghost', inputClass: 'text-input',
    helpUrl: '../edustar/aide.html',
    onSelect: adoptPlayer,
    onLogout: function () { state.player = ''; state.category = null; state.records = {}; refreshProfileLabel(); renderProfile(); },
    onChange: function () { if (!busy()) renderSetup(); goTab('jeu'); }
  });
}
function renderProfile() {
  var box = $('profileApp');
  configurePlayerUI();
  var shared = window.PlayerUI && window.PlayerUI.selected();
  if (shared && !busy() && shared !== state.player.trim()) adoptPlayer(shared);
  box.innerHTML = '<div id="playerBlock"></div><div id="profileRest"></div>';
  if (window.PlayerUI) {
    window.PlayerUI.render($('playerBlock'), { locked: busy() });
  }
  if (!hasPlayer()) return;
  box = $('profileRest');
  var entries = Object.keys(state.records).map(function (k) { return { key: k, r: state.records[k], stars: starsFor(state.records[k]) }; })
    .sort(function (a, b) { return b.stars !== a.stars ? b.stars - a.stars : b.r.points - a.r.points; });
  var total = entries.reduce(function (s, e) { return s + e.stars; }, 0);

  box.innerHTML =
    '<div class="result-hero"><div class="status stop">Scores</div><div class="muted">' + CATEGORIES[state.category].name + '</div>' +
    '<div class="total-stars">★ ' + total + ' <span class="muted">étoile' + (total > 1 ? 's' : '') + ' au total</span></div>' +
    (function () { var c = loadChallenge(state.player); return c ? '<div class="muted">🏆 Challenge de ' + monthLabel(currentMonth()) + ' : record de <b>' + c.points + ' pts</b>' + (c.completed ? ' (terminé)' : ' · ' + plural(c.answered, 'question')) + '</div>' : ''; })() +
    (function () { var c = loadConcours(state.player); return c ? '<div class="muted">🎓 Concours blanc : record de <b>' + fr(c.points) + ' / ' + c.max + '</b></div>' : ''; })() +
    '<div class="muted">' + entries.length + ' ligne' + (entries.length > 1 ? 's' : '') + ' de score jouée' + (entries.length > 1 ? 's' : '') + ' sur ' + (KIND_SELS.length * LEVEL_SETS.length) + '</div>' + resetNoteHtml(state.player) + '</div>' +
    (entries.length ? '<div class="profile-list">' + entries.map(function (e) {
      return '<div class="profile-row"><div><div class="combo">' + comboHtml(e.r.kinds, e.r.levels) + '</div>' +
        '<div class="muted">facteur ×' + e.r.factor + (e.r.victory ? ' · victoire' : ' · ' + e.r.points + ' pts') + '</div></div>' +
        '<div class="star-glyphs' + (e.stars ? ' has' : '') + '">' + starGlyphs(e.stars, maxStars(e.r.handicap)) + '</div>' +
        (e.stars === 0 ? '<button type="button" class="btn ghost trash" data-del="' + esc(e.key) + '" title="Supprimer cette ligne">Supprimer</button>' : '<span></span>') + '</div>';
    }).join('') + '</div>' : '<p class="muted">Aucune partie terminée pour l\'instant. Joue une partie pour remplir ton profil !</p>') +
    '<div class="reset-block">' +
    '<button type="button" class="btn ghost" id="purgeBtn">Réinitialiser mes statistiques de questions</button><div id="purgeZone"></div></div>';

  Array.prototype.forEach.call(document.querySelectorAll('.trash'), function (b) {
    b.addEventListener('click', function () { delete state.records[b.getAttribute('data-del')]; saveRecords(state.player, state.records); renderProfile(); });
  });
  $('purgeBtn').addEventListener('click', function () {
    $('purgeZone').innerHTML = '<div class="purge-confirm">Effacer les statistiques de questions de « ' + esc(state.player) + ' » ? ' +
      '<button type="button" class="btn danger" id="purgeYes">Oui, effacer</button> <button type="button" class="btn ghost" id="purgeNo">Annuler</button></div>';
    $('purgeYes').addEventListener('click', function () {
      lsDelete('stats:' + state.player); state.stats = {};
      $('purgeZone').innerHTML = '<p class="ok-msg">Statistiques réinitialisées. Étoiles et records conservés.</p>';
    });
    $('purgeNo').addEventListener('click', function () { $('purgeZone').innerHTML = ''; });
  });
}

/* ================= CLASSEMENT ================= */
function renderLeaderboard() {
  var list = loadLeaderboard(), me = state.player.trim();
  var stars = list.map(function (e) {
    return { name: e.name, category: e.category, value: e.totalStars || 0, me: e.name === me };
  });
  var challenge = list.filter(function (e) { return e.challenge > 0; }).sort(function (a, b) { return b.challenge - a.challenge; }).map(function (e) {
    return { name: e.name, category: e.category, value: e.challenge, me: e.name === me };
  });
  var concours = list.filter(function (e) { return e.concours != null; }).sort(function (a, b) { return b.concours - a.concours; }).map(function (e) {
    return { name: e.name, value: e.concours, me: e.name === me };
  });
  function ranking(title, rows, format) {
    if (!rows.length) return '';
    return '<h3>' + title + '</h3><div class="profile-list">' + rows.map(function (r, i) {
      return '<div class="profile-row' + (r.me ? ' me' : '') + '"><div class="lb-name"><span class="lb-rank">' + (i + 1) + '</span>' + esc(r.name) + '</div><div>' + format(r.value) + '</div><span></span></div>';
    }).join('') + '</div>';
  }
  $('leaderboardApp').innerHTML = '<h2>Classement</h2>' + (list.length
    ? ranking('Étoiles', stars, function (v) { return '★ ' + v; }) + ranking('Challenge du mois', challenge, function (v) { return v + ' pts'; }) +
      ranking('Concours blanc', concours, function (v) { return fr(v) + ' pts'; })
    : '<p class="muted">Personne au classement pour l\'instant.</p>');
}

/* ================= CLAVIER ================= */
document.addEventListener('keydown', function (e) {
  if (state.screen === 'concours' && !$('jeu').hidden && /^[1-4]$/.test(e.key) && e.target.tagName !== 'INPUT') {
    var opts = document.querySelectorAll('#options .opt');
    if (opts[+e.key - 1]) opts[+e.key - 1].click();
    return;
  }
  if (state.screen !== 'quiz' || $('jeu').hidden) return;
  if (e.target && e.target.tagName === 'INPUT') return;
  var cur = state.current;
  if (e.key === 'Enter') {
    e.preventDefault();
    if (state.revealed) advance();
    return;
  }
  if (!state.revealed && /^[1-9]$/.test(e.key)) {
    var n = +e.key - 1;
    if (n < cur.order.length) choose(cur.order[n]);
  }
});

/* ================= CONCOURS BLANC ================= */
// Conditions du concours : nombre de questions et points par rubrique (config.js), temps limité, aucune correction avant
// la fin, une erreur retire la moitié des points, sans réponse : 0. La question de date départage les ex aequo.
var exam = null, chrono = null;
function busy() { return state.screen === 'quiz' || state.screen === 'concours'; }
function fr(n) { return String(n).replace('.', ',').replace('-', '−'); }
function concoursMax() { return JEU.concours.parts.reduce(function (s, p) { return s + p.n * p.pts; }, 0); }
function concoursCount() { return JEU.concours.parts.reduce(function (s, p) { return s + p.n; }, 0); }
function concoursBoxHtml() {
  var best = loadConcours(state.player);
  return '<div class="next-box challenge-box"><div class="next-label">🎓 Concours blanc · ' + esc(JEU.concours.nom) + '</div>' +
    '<div class="next-pick">' + concoursCount() + ' questions en ' + JEU.concours.minutes + ' minutes, sur ' + concoursMax() + ' points : ' +
    JEU.concours.parts.map(function (p) { return p.n + ' ' + p.nom.toLowerCase() + ' à ' + p.pts + ' points'; }).join(', ') +
    '. Une erreur retire la moitié des points, sans réponse : 0. Correction à la fin.</div>' +
    '<div class="muted">' + (best ? 'Ton record : <b>' + fr(best.points) + ' / ' + best.max + '</b>' : 'Pas encore de concours blanc.') + '</div>' +
    '<div class="actions"><button class="btn primary" id="concoursBtn" type="button">Passer le concours blanc</button></div></div>';
}
function startConcours() {
  state.stats = loadStats(state.player);
  var list = [];
  JEU.concours.parts.forEach(function (p) {
    var pool = QUESTIONS.filter(function (x) { return p.rubriques.indexOf(x.kind) >= 0; });
    for (var i = 0; i < p.n && pool.length; i++) {
      var x = weighted(pool);
      pool.splice(pool.indexOf(x), 1);
      list.push({ x: x, pts: p.pts, part: p.nom, order: shuffle([0, 1, 2, 3]), choice: null });
    }
  });
  var d = JEU.concours.dates[Math.floor(Math.random() * JEU.concours.dates.length)];
  exam = { list: list, i: 0, date: d, year: '', end: Date.now() + JEU.concours.minutes * 60000 };
  state.screen = 'concours';
  clearInterval(chrono);
  chrono = setInterval(tick, 1000);
  renderConcours();
}
function timeLeft() {
  var s = Math.max(0, Math.round((exam.end - Date.now()) / 1000));
  return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
}
function tick() {
  if (Date.now() >= exam.end) { finishConcours(); return; }
  if ($('chrono')) $('chrono').textContent = timeLeft();
}
// Une question à la fois ; on peut revenir en arrière et changer sa réponse. La dernière page est la question de date.
function renderConcours() {
  var n = exam.list.length, last = exam.i >= n, cur = exam.list[exam.i];
  var body = last
    ? '<div class="question">Question ' + (n + 1) + ' (départage) : ' + esc(exam.date.q) + '</div>' +
      '<div class="field"><input class="text-input" id="year" type="number" inputmode="numeric" value="' + esc(exam.year) + '" placeholder="Année"></div>' +
      '<div class="muted">' + plural(exam.list.filter(function (e) { return e.choice === null; }).length, 'question') + ' sans réponse.</div>'
    : '<div class="qtags"><span class="kind-tag k-' + cur.x.kind + '">' + KINDS[cur.x.kind].name + '</span><span class="muted">' + cur.pts + ' points</span></div>' +
      textHtml(cur.x.q) + '<div class="question">' + esc(cur.x.q.q) + '</div><div class="options" id="options">' + cur.order.map(function (i, k) {
        return '<button type="button" class="opt' + (cur.choice === i ? ' sel' : '') + '" data-i="' + i + '"><kbd>' + (k + 1) + '</kbd> ' + esc(cur.x.q.o[i]) + '</button>';
      }).join('') + '</div>';
  app.innerHTML =
    '<div class="quiz-top"><div class="muted">' + (last ? 'Fin' : 'Question ' + (exam.i + 1) + ' / ' + n) + ' · ' + esc(state.player) + '</div>' +
    '<div class="chrono" id="chrono">' + timeLeft() + '</div></div>' +
    '<div class="qcard">' + body + '</div>' +
    '<div class="actions">' + (exam.i ? '<button class="btn ghost" id="prevBtn" type="button">Précédente</button>' : '') +
    (last ? '<button class="btn primary" id="endBtn" type="button">Rendre ma copie</button>'
      : '<button class="btn primary" id="passBtn" type="button">' + (cur.choice === null ? 'Passer sans répondre' : 'Suivante') + '</button>' +
        (cur.choice === null ? '' : '<button class="btn ghost" id="clearBtn" type="button">Effacer ma réponse</button>')) +
    '<button class="btn ghost" id="quitBtn" type="button">Abandonner</button></div>';
  if ($('options')) $('options').addEventListener('click', function (e) {
    var b = e.target.closest('.opt');
    if (b) { cur.choice = +b.getAttribute('data-i'); exam.i++; renderConcours(); }
  });
  if ($('year')) $('year').addEventListener('input', function () { exam.year = this.value; });
  if ($('passBtn')) $('passBtn').addEventListener('click', function () { exam.i++; renderConcours(); });
  if ($('clearBtn')) $('clearBtn').addEventListener('click', function () { cur.choice = null; renderConcours(); });
  if ($('prevBtn')) $('prevBtn').addEventListener('click', function () { exam.i--; renderConcours(); });
  if ($('endBtn')) $('endBtn').addEventListener('click', finishConcours);
  $('quitBtn').addEventListener('click', function () { clearInterval(chrono); renderSetup(); });
}
function finishConcours() {
  clearInterval(chrono);
  state.screen = 'result';
  var points = 0, parts = {}, review = [];
  exam.list.forEach(function (e) {
    var ok = e.choice === 0, delta = e.choice === null ? 0 : ok ? e.pts : -e.pts / 2;
    var p = parts[e.part] = parts[e.part] || { points: 0, max: 0 };
    points += delta; p.points += delta; p.max += e.pts;
    if (e.choice !== null) recordAttempt(e.x.id, ok);
    if (!ok) review.push(e);
  });
  saveStats(state.player, state.stats);
  var gap = exam.year === '' ? null : Math.abs(+exam.year - exam.date.an);
  var best = loadConcours(state.player), isNew = !best || points > best.points;
  if (isNew) { saveJson('concours:' + state.player, { points: points, max: concoursMax(), ecart: gap, ts: Date.now() }); updateLeaderboard(state.player); }
  app.innerHTML =
    '<div class="result-hero"><div class="status stop">Concours blanc terminé</div><div class="big">' + fr(points) + ' / ' + concoursMax() + '</div>' +
    (isNew ? '<div class="new-stars">🎓 Nouveau record !</div>' : '<div class="muted">Ton record : <b>' + fr(best.points) + '</b></div>') +
    '<div class="muted">Date : ' + exam.date.an + (gap === null ? ', sans réponse' : gap === 0 ? ', trouvée !' : ', ' + plural(gap, 'an') + ' d\'écart') + '</div></div>' +
    '<div class="profile-list">' + Object.keys(parts).map(function (k) {
      return '<div class="profile-row"><div>' + esc(k) + '</div><div><b>' + fr(parts[k].points) + '</b> / ' + parts[k].max + '</div><span></span></div>';
    }).join('') + '</div>' +
    (review.length ? '<h3>Correction</h3><ul class="worst">' + review.map(function (e) {
      var q = e.x.q;
      return '<li>' + textHtml(q) + esc(q.q) + ' → <b>' + esc(q.o[0]) + '</b> <span class="muted">(' + (e.choice === null ? 'sans réponse' : 'ta réponse : ' + esc(q.o[e.choice])) + ')</span><div class="muted">' + esc(q.e) + ' ' + courseLink(q) + '</div></li>';
    }).join('') + '</ul>' : '<p class="ok-msg">Sans faute !</p>') +
    '<div class="actions"><button class="btn primary" id="newGameBtn" type="button">Retour</button></div>';
  $('newGameBtn').addEventListener('click', renderSetup);
}


window.JEUX = { showTab: showTab };
// Remet à jour l'entrée de classement de chaque joueur connu (étoiles et mois courants), lue par EduStar.
state.knownPlayers.forEach(updateLeaderboard);
// Reprend le joueur sélectionné dans EduStar ou un autre jeu.
configurePlayerUI();
if (window.PlayerUI && window.PlayerUI.selected()) { adoptPlayer(window.PlayerUI.selected()); renderSetup(); }
refreshProfileLabel();
})();
