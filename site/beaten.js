/* Beaten, but kept the shield: the holders' defeats and draws against sides that aren't nations
   (the Lions, the Barbarians, invitation sides, clubs). Only a Test between two nations moves the shield,
   so these never count, but they are worth knowing. Data: site/special.js, made by tools/special.py. */
(function () {
  'use strict';
  var A = window.ShieldApp, D = A.D, esc = A.esc, nm = A.nm, date = A.date, el = A.el;
  var KIND = { lions: 'The Lions', barbarians: 'The Barbarians', invitation: 'Invitation and select sides', club: 'Clubs, provinces and counties' }, SHORT = { lions: 'Lions', barbarians: 'Barbarians', invitation: 'Invitation side', club: 'Club or province' }, ORDER = ['lions', 'barbarians', 'invitation', 'club'];
  A.feature('beaten', 'Beaten, but kept it', 'Times the holders lost to the Lions, the Barbarians, invitation sides or clubs. These matches can’t move the shield.', 'History', 'beaten');

  // a player's key, as tools/special.py stores it: their Wikipedia page, or name|nation
  var KEYS = null;
  function pid(k) {
    if (!KEYS) { KEYS = {}; D.players.forEach(function (p, i) { KEYS[p[2] + ':' + (p[3] || p[0] + '|' + p[1])] = i; }); }
    return KEYS[k];
  }
  var memo = {}, held = {};
  // every match in special.js up to today, oldest first, with the reign it fell in and whether that nation held the shield
  function all(g) {
    if (memo[g]) return memo[g];
    var rs = A.H[g].reigns, out = [];
    ((window.SHIELD_SPECIAL || {})[g] || []).forEach(function (x) {
      var d = x[0], t = x[1], reign = null;
      if (d > A.now(g)) return;
      for (var i = 0; i < rs.length; i++) if (rs[i].from <= d && (!rs[i].to || d < rs[i].to)) { reign = rs[i]; break; }
      var ids = function (l) { return (l || []).map(function (k) { return pid(g + ':' + k); }).filter(function (i) { return i != null; }); };
      out.push({ d: d, t: t, o: x[2], k: x[3], s: x[4], r: x[5], v: x[6], w: x[7], p: x[8], lineups: !!x[9], mine: ids(x[9]), theirs: ids(x[10]), reign: reign, holders: !!reign && reign.team === t });
    });
    return (memo[g] = out);
  }
  // the ones that came while that nation held the shield and lost or drew
  function list(g) { return held[g] || (held[g] = all(g).filter(function (x) { return x.holders && x.r !== 'W'; })); }
  A.special = all; A.beaten = list;

  function the(o) { return /^(British|Barbarians|Lions|Pacific Islanders|French Barbarians|World XV|Penguins)/.test(o) ? 'the ' + o : o; }
  function wiki(t, text) { return t ? '<a href="https://en.wikipedia.org/wiki/' + encodeURIComponent(t.replace(/ /g, '_')) + '">' + esc(text || t) + '</a>' : esc(text); }
  function score(x) { return x.s ? x.s[0] + '–' + x.s[1] : x.r === 'D' ? 'Drawn' : 'Lost'; }
  function what(x) { return (x.r === 'D' ? 'Drew with ' : 'Lost to ') + (A.on('wiki') ? (/^the /.test(the(x.o)) ? 'the ' : '') + wiki(x.w, x.o) : esc(the(x.o))); }
  function rows(g, l, showTeam) {
    return '<div class="scroll"><table class="beaten"><thead><tr><th>Date</th>' + (showTeam ? '<th>Holders</th>' : '') + '<th>Result</th><th class="score">Score</th><th>Kind of side</th><th>Ground</th></tr></thead><tbody>' + l.slice().reverse().map(function (x) {
      return '<tr><td class="date"><a href="#/' + g + '/date/' + x.d + '">' + date(x.d, 'short') + '</a></td>' + (showTeam ? '<td><span class="team">' + (A.emblem(x.t, g) || '') + '<a href="#/' + g + '/nation/' + x.t + '">' + esc(nm(x.t)) + '</a></span></td>' : '') +
        '<td>' + what(x) + '</td><td class="score">' + score(x) + '</td><td>' + SHORT[x.k] + '</td><td>' + esc(x.v || '') + (A.on('wiki') && x.p ? ' <a class="src" href="https://en.wikipedia.org/wiki/' + encodeURIComponent(x.p.replace(/ /g, '_')) + '" title="Source: ' + esc(x.p) + '">Source</a>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  A.the = the; A.wikiLink = wiki;
  var WHY = 'Only a Test between two nations can move the shield, so these results don’t count.';

  // ---------- the page: every time, both shields
  A.page('beaten', 'beaten', function (g) {
    var all = list(g), st = { k: '' }, by = {};
    all.forEach(function (x) { by[x.k] = (by[x.k] || 0) + 1; });
    var most = {}; all.forEach(function (x) { most[x.t] = (most[x.t] || 0) + 1; }); var top = Object.keys(most).sort(function (a, b) { return most[b] - most[a]; })[0];
    A.app.innerHTML = '<div class="wrap page"><h1>Beaten, but kept the shield</h1><p class="lede">The times the holders of the ' + A.SHIELDS[g].name + ' lost to, or drew with, the Lions, the Barbarians, an invitation side or a club. ' + WHY + (A.on('holders') ? ' <a href="#/' + g + '/holders">Every match the holders played against these sides, won or lost</a>' : '') + '</p>' +
      (all.length ? '<dl class="figs"><div><dt>Matches</dt><dd>' + all.length + '</dd></div>' + ORDER.filter(function (k) { return by[k]; }).map(function (k) { return '<div><dt>' + KIND[k] + '</dt><dd>' + by[k] + '</dd></div>'; }).join('') + (top ? '<div><dt>Most often</dt><dd>' + esc(nm(top)) + ', ' + most[top] + '</dd></div>' : '') + '</dl>' +
        '<div class="chips" role="group" aria-label="Kind of side"><button type="button" class="chip" data-k="" aria-pressed="true">All</button>' + ORDER.filter(function (k) { return by[k]; }).map(function (k) { return '<button type="button" class="chip" data-k="' + k + '" aria-pressed="false">' + KIND[k] + '</button>'; }).join('') + '</div><div id="blist"></div>' +
        '<p class="soft small">Found in Wikipedia’s pages on tours, the Lions and the Barbarians. Scores are the holders’ first. Older tours and smaller nations’ tours are less complete.</p>'
        : '<p>We haven’t found any for the ' + A.SHIELDS[g].name + ' yet.</p>') + '</div>';
    function draw() {
      el('blist').innerHTML = rows(g, all.filter(function (x) { return !st.k || x.k === st.k; }), true);
      A.app.querySelectorAll('.chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === st.k)); });
    }
    if (all.length) { A.app.querySelectorAll('.chip').forEach(function (b) { b.onclick = function () { st.k = b.dataset.k; draw(); }; }); draw(); }
    return 'Beaten, but kept the shield';
  });

  function section(h, body) { var sec = document.createElement('section'); sec.className = 'beatensec'; sec.innerHTML = '<h2>' + h + '</h2>' + body; return sec; }

  // ---------- on each nation's page
  A.hook('nation', function (g, args) {
    var c = args[0]; if (!A.on('beaten') || !D.teams[c]) return;
    var l = list(g).filter(function (x) { return x.t === c; }); if (!l.length) return;
    var sec = section('Beaten, but kept the shield', '<p>' + esc(nm(c)) + ' lost or drew ' + (l.length === 1 ? 'once' : l.length === 2 ? 'twice' : l.length + ' times') + ' against sides that aren’t nations while they held the ' + A.SHIELDS[g].name + '. ' + WHY + ' <a href="#/' + g + '/beaten">Every holder</a></p>' + rows(g, l, false));
    var list_ = el('list'); if (list_) list_.parentNode.parentNode.insertBefore(sec, list_.parentNode); else A.app.querySelector('.wrap').appendChild(sec);
  });

  // ---------- on each player's page: for the holders that lost, or for the side that beat them
  A.hook('player', function (g, args) {
    var id = +args[0]; if (!A.on('beaten') || !D.players[id]) return;
    var l = list(g).filter(function (x) { return (x.mine.indexOf(id) > -1 || x.theirs.indexOf(id) > -1) && !A.on(x.k === 'lions' ? 'lions' : 'others'); }); if (!l.length) return;  // shown under the Lions or other teams instead
    var body = '<ul class="beatenlist">' + l.slice().reverse().map(function (x) {
      var mine = x.mine.indexOf(id) > -1, sc = x.s ? (mine ? x.s[0] + '–' + x.s[1] : x.s[1] + '–' + x.s[0]) : '';
      var line = mine ? 'Played for ' + esc(nm(x.t)) + ', the holders, when they ' + (x.r === 'D' ? 'drew ' + sc + ' with ' : 'lost ' + sc + ' to ') + esc(the(x.o))
                      : 'Played for ' + esc(the(x.o)) + ' when they ' + (x.r === 'D' ? 'drew ' + sc + ' with ' : 'beat ') + esc(nm(x.t)) + (x.r === 'D' ? '' : ' ' + sc) + ', the holders';
      return '<li>' + (A.emblem(mine ? x.t : '', g) || '') + '<span><b>' + line + '</b>, <a href="#/' + g + '/date/' + x.d + '">' + date(x.d) + '</a>' + (x.v ? ', ' + esc(x.v) : '') + '.</span></li>';
    }).join('') + '</ul><p class="soft small">' + WHY + ' <a href="#/' + g + '/beaten">Every time it happened</a></p>';
    var sec = section('Beaten, but kept the shield', body), after = A.app.querySelector('.wrap > section');
    if (after) after.parentNode.insertBefore(sec, after); else A.app.querySelector('.wrap').appendChild(sec);
  });
})();
