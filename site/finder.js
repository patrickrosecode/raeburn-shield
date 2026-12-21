/* Match finder with filters, and two players side by side. */
(function () {
  'use strict';
  var A = window.ShieldApp, esc = A.esc, nm = A.nm, date = A.date, el = A.el, num = A.num, plural = A.plural;

  // ---------- Match finder
  A.feature('finder', 'Match finder', 'Filter every Test by nation, years, competition, ground, margin, draws and upsets.', 'Tools', 'finder');
  var keep = {};
  A.page('finder', 'finder', function (g) {
    var st = keep[g] = keep[g] || { a: '', b: '', from: '', to: '', comp: '', where: '', res: '', margin: '', kind: 'all', upset: false, sort: 'new' }, comps = {}, N = A.nations(g);
    A.M[g].forEach(function (m) { comps[m.comp] = (comps[m.comp] || 0) + 1; });
    function sel(id, label, list, v) { return '<label>' + label + '<select class="field" id="' + id + '">' + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>'; }
    A.app.innerHTML = '<div class="wrap page"><h1>Match finder</h1><p class="lede">Every ' + A.SHIELDS[g].who.toLowerCase() + '’s Test since ' + A.M[g][0].date.slice(0, 4) + '. Narrow it down any way you like.</p><form class="filters finder" id="ff">' +
      sel('fa', 'Nation', [['', 'Any']].concat(N), st.a) + sel('fb', 'Against', [['', 'Anyone']].concat(N), st.b) +
      '<label>From year<input class="field" id="ffrom" inputmode="numeric" maxlength="4" value="' + esc(st.from) + '"></label><label>To year<input class="field" id="fto" inputmode="numeric" maxlength="4" value="' + esc(st.to) + '"></label>' +
      sel('fc', 'Competition', [['', 'Any']].concat(Object.keys(comps).sort().map(function (c) { return [c, c + ' (' + comps[c] + ')']; })), st.comp) +
      '<label>Ground or town<input class="field" id="fw" value="' + esc(st.where) + '"></label>' +
      sel('fr', 'Result', [['', 'Any'], ['home', 'Home win'], ['away', 'Away win'], ['draw', 'Draw'], ['nation', 'Nation won'], ['nationlost', 'Nation lost']], st.res) +
      '<label>Won by at least<input class="field" id="fm" inputmode="numeric" maxlength="3" value="' + esc(st.margin) + '"></label>' +
      sel('fk', 'Matches', [['all', 'All Tests'], ['shield', 'Shield matches'], ['change', 'Shield changed hands'], ['defence', 'Shield defended']], st.kind) +
      sel('fs', 'Order', [['new', 'Newest first'], ['old', 'Oldest first'], ['margin', 'Biggest margin'], ['points', 'Most points']], st.sort) +
      (A.ratings ? '<label class="check"><input type="checkbox" id="fu"' + (st.upset ? ' checked' : '') + '><span>Upsets only (the winner was rated well below the loser)</span></label>' : '') +
      '</form><h2 id="fcount"></h2><div id="list" style="margin-top:12px"></div></div>';
    function run() {
      st = keep[g] = { a: el('fa').value, b: el('fb').value, from: el('ffrom').value.trim(), to: el('fto').value.trim(), comp: el('fc').value, where: el('fw').value.trim().toLowerCase(), res: el('fr').value, margin: el('fm').value.trim(), kind: el('fk').value, upset: el('fu') ? el('fu').checked : false, sort: el('fs').value };
      var pre = st.upset ? A.ratings(g).pre : null, mg = parseInt(st.margin, 10) || 0;
      var l = A.M[g].filter(function (m) {
        if (st.a && m.home !== st.a && m.away !== st.a) return false;
        if (st.b && m.home !== st.b && m.away !== st.b) return false;
        if (/^\d{4}$/.test(st.from) && m.date.slice(0, 4) < st.from) return false;
        if (/^\d{4}$/.test(st.to) && m.date.slice(0, 4) > st.to) return false;
        if (st.comp && m.comp !== st.comp) return false;
        if (st.where && m.venue.toLowerCase().indexOf(st.where) < 0) return false;
        if (st.res === 'home' && m.win !== m.home || st.res === 'away' && m.win !== m.away || st.res === 'draw' && m.win !== 'D') return false;
        if (st.res === 'nation' && (!st.a || m.win !== st.a) || st.res === 'nationlost' && (!st.a || m.win === st.a || m.win === 'D')) return false;
        if (mg && (m.hs == null || Math.abs(m.hs - m.as) < mg)) return false;
        var s = A.STEP[g][m.id];
        if (st.kind === 'shield' && !s || st.kind === 'change' && !(s && s.before !== s.after) || st.kind === 'defence' && !(s && s.before === s.after)) return false;
        if (pre) { var p = pre[m.id]; if (!p || m.win === 'D') return false; var w = m.win === m.home ? p[0] + 55 : p[1], lo = m.win === m.home ? p[1] : p[0] + 55; if (lo - w < 100) return false; }
        return true;
      });
      var f = { new: function (a, b) { return a.date < b.date ? 1 : -1; }, old: function (a, b) { return a.date < b.date ? -1 : 1; }, margin: function (a, b) { return (b.hs == null ? -1 : Math.abs(b.hs - b.as)) - (a.hs == null ? -1 : Math.abs(a.hs - a.as)); }, points: function (a, b) { return (b.hs == null ? -1 : b.hs + b.as) - (a.hs == null ? -1 : a.hs + a.as); } }[st.sort];
      l.sort(f); el('fcount').textContent = plural(l.length, 'match', 'matches'); A.table(l, g, el('list'));
    }
    el('ff').oninput = el('ff').onchange = run; el('ff').onsubmit = function (e) { e.preventDefault(); };
    run(); return 'Match finder';
  });

  // ---------- Compare two players
  A.feature('compare', 'Compare two players', 'Two players side by side: shield games, wins, defences, points, and the matches they shared.', 'Tools', 'compare');
  A.page('compare', 'compare', function (g, args) {
    var P = A.players(g), list = P.list.slice().sort(function (a, b) { return b.n - a.n; }), a = P.by[args[0]] || list[0], b = P.by[args[1]] || list.filter(function (p) { return p !== a && p.team !== a.team; })[0];
    function label(p) { return p.name + ' (' + nm(p.team) + ', ' + p.from.slice(0, 4) + ')'; }
    var names = {}; list.forEach(function (p) { names[label(p)] = p.id; });
    var rows = [['Shield games', 'n'], ['Wins', 'w'], ['Draws', 'd'], ['Losses', 'l'], ['Won the shield', 'won'], ['Defences', 'def'], ['Lost it', 'lost'], ['As captain', 'cap'], ['Tries', 'tries'], ['Points', 'pts']];
    var ga = {}; a.games.forEach(function (x) { ga[x.s.m.id] = x; }); var both = b.games.filter(function (x) { return ga[x.s.m.id]; });
    function card(p, i) { return '<div class="cmp-card" style="' + A.vars(p.team) + '"><label>Player ' + (i + 1) + '<input class="field" list="plist" id="cp' + i + '" value="' + esc(label(p)) + '" autocomplete="off"></label><h2><a href="#/' + g + '/player/' + p.id + '">' + esc(p.name) + '</a></h2><p>' + A.team(p.team, g) + ', ' + p.from.slice(0, 4) + '–' + p.to.slice(0, 4) + '</p></div>'; }
    A.app.innerHTML = '<div class="wrap page"><h1>Compare two players</h1><datalist id="plist">' + list.slice(0, 3000).map(function (p) { return '<option value="' + esc(label(p)) + '">'; }).join('') + '</datalist><div class="cmp">' + card(a, 0) + card(b, 1) + '</div>' +
      '<div class="scroll"><table class="cmp-table"><thead><tr><th>' + esc(a.name) + '</th><th></th><th>' + esc(b.name) + '</th></tr></thead><tbody>' + rows.map(function (r) { var x = a[r[1]], y = b[r[1]]; return '<tr><td class="num' + (x > y ? ' ahead' : '') + '">' + num(x) + '</td><th scope="row">' + r[0] + '</th><td class="num' + (y > x ? ' ahead' : '') + '">' + num(y) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      (both.length ? '<section><h2>' + (a.team === b.team ? 'Shield games together' : 'Shield games against each other') + ' (' + both.length + ')</h2><div id="list"></div></section>' : '<p class="soft">They never played in the same shield match.</p>') +
      '<p class="soft small">Counts include only matches with a published line-up or scorer list, so totals before 2009 are minimums.</p></div>';
    if (both.length) A.table(both.map(function (x) { return x.s.m; }).reverse(), g, el('list'));
    [0, 1].forEach(function (i) { el('cp' + i).onchange = function () { var id = names[this.value]; if (id == null) return; location.hash = '#/' + g + '/compare/' + (i ? a.id + '/' + id : id + '/' + b.id); }; });
    return a.name + ' and ' + b.name;
  });
  A.hook('player', function (g, args) {
    var p = A.players(g).by[args[0]]; if (!p || !A.on('compare')) return;
    var top = A.players(g).list.filter(function (x) { return x.team === p.team && x !== p; }).sort(function (x, y) { return y.n - x.n; })[0];
    var link = document.createElement('p'); link.innerHTML = '<a href="#/' + g + '/compare/' + p.id + (top ? '/' + top.id : '') + '">Compare ' + esc(p.name) + ' with another player</a>';
    var lede = A.app.querySelector('.card-top') || A.app.querySelector('h1'); lede.parentNode.insertBefore(link, lede.nextSibling);
  });
})();
