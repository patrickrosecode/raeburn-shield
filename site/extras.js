/* Records, tables and history pages, Wikipedia links, grounds, the More page and the feature switches.
   Each feature registers itself with A.feature(key, ...) so it can be hidden (features.js) or tried on the Features page. */
(function () {
  'use strict';
  var A = window.ShieldApp, D = A.D, S = A.S, esc = A.esc, nm = A.nm, num = A.num, plural = A.plural, date = A.date, team = A.team, sw = A.sw, vars = A.vars, el = A.el;
  var REPO = 'https://github.com/patrickrosecode/raeburn-shield';
  A.REPO = REPO;

  // ---------- the menu: Map and Quiz get their own entries; everything else is under More
  A.NAV.splice(A.NAV.length - 1, 0, ['map', 'Map', 'map'], ['quiz', 'Quiz', 'quiz'], ['more', 'More']);
  function page(key, feat, fn, parent) { A.pages[key] = fn; if (feat) A.NEEDS[key] = feat; A.KEEP.push(key); A.PARENT[key] = parent === undefined ? 'more' : parent; }
  A.page = page;

  // ---------- shared numbers for each nation
  var cache = {};
  A.stats = function (g) {
    var key = g + A.H[g].steps.length; if (cache[key]) return cache[key];
    var T = {}, n = A.now(g);
    function t(c) { return T[c] = T[c] || { team: c, reigns: 0, days: 0, defences: 0, played: 0, w: 0, d: 0, l: 0, took: 0, lost: 0, ch: 0, chw: 0, first: null, last: null, longest: null, holds: false }; }
    A.H[g].reigns.forEach(function (r) { var x = t(r.team), len = S.length(r, n); x.reigns++; x.days += len; x.defences += r.defences; if (!x.first) x.first = r.from; x.last = r.to; x.holds = !r.to; if (!x.longest || len > S.length(x.longest, n)) x.longest = r; });
    A.H[g].steps.forEach(function (s) {
      [s.m.home, s.m.away].forEach(function (c) {
        var x = t(c); x.played++; if (s.win === c) x.w++; else if (s.win === 'D') x.d++; else x.l++;
        if (s.before !== c) { x.ch++; if (s.after === c) x.chw++; } else if (s.after !== c) x.lost++;
      });
      if (s.before !== s.after) t(s.after).took++;
    });
    return (cache[key] = Object.keys(T).map(function (k) { return T[k]; }));
  };
  function link(g, path, text) { return '<a href="#/' + g + '/' + path + '">' + text + '</a>'; }
  function mlink(g, m, text) { return link(g, 'match/' + m.id, text || esc(nm(m.home)) + ' v ' + esc(nm(m.away))); }
  function score(m) { return m.hs == null ? A.scoreOf(m) : m.hs + '–' + m.as; }
  A.link = link; A.mlink = mlink;
  function wrap(h) { A.app.innerHTML = '<div class="wrap page">' + h + '</div>'; }
  function head(title, lede) { return '<h1>' + title + '</h1>' + (lede ? '<p class="lede">' + lede + '</p>' : ''); }
  A.wrapPage = wrap; A.head = head;

  // ---------- More: every feature in one place
  page('more', null, function (g) {
    var groups = {}, order = ['History', 'Records and tables', 'Tools', 'Fun and sharing', 'Stay up to date'];
    A.FEATURES.forEach(function (f) { if (A.on(f.k) && f.group) (groups[f.group] = groups[f.group] || []).push(f); });
    wrap(head('More from the ' + A.SHIELDS[g].name, 'Everything else on the site, grouped. Each one works for the men’s and the women’s shield.') + order.filter(function (o) { return groups[o]; }).map(function (o) {
      return '<section><h2>' + o + '</h2><ul class="tiles">' + groups[o].map(function (f) { var to = typeof f.path === 'function' ? f.path(g) : f.path; return '<li>' + (to ? '<a href="#/' + g + '/' + to + '"><b>' + esc(f.name) + '</b>' : '<div><b>' + esc(f.name) + '</b>') + '<span class="soft">' + esc(f.about) + '</span>' + (to ? '</a>' : '</div>') + '</li>'; }).join('') + '</ul></section>';
    }).join('') + '<p class="soft small" style="margin-top:32px"><a href="#/' + g + '/features">Turn features on or off</a></p>');
    return 'More';
  });
  var feature = A.feature; A.feature = function (k, name, about, group, path) { feature(k, name, about, group); A.FEATURES[A.FEATURES.length - 1].path = path; };
  A.feature('players', 'Players', 'Games, wins, defences and points for everyone who took the field in a shield match.', 'Records and tables', 'players');
  A.feature('h2h', 'Head-to-head', 'Any two nations, with the shield matches between them.', 'Tools', 'h2h');
  A.feature('whatif', 'What if?', 'Change any result and see where the shield would be today.', 'Tools', 'whatif');
  A.feature('next', 'My team’s next chance', 'The earliest date each nation could take the shield.', 'Tools', 'next');
  A.feature('admin', 'Add a result', 'Enter a score and everything updates in this browser.', 'Stay up to date', 'admin');

  // ---------- Features: switch each one on or off in this browser
  page('features', null, function (g) {
    wrap(head('Features', 'Switch features on or off to see the site without them. This only changes what this browser shows.') +
      '<p class="soft">Hidden on the published site: ' + ((window.ShieldHidden || []).length ? esc(window.ShieldHidden.map(function (k) { var f = A.FEATURES.filter(function (x) { return x.k === k; })[0]; return f ? f.name : k; }).join(', ')) : 'none') + '.</p>' +
      '<div class="scroll"><table class="switches"><thead><tr><th>Feature</th><th>What it does</th><th>Group</th><th>Shown</th></tr></thead><tbody>' + A.FEATURES.map(function (f) {
        return '<tr><td><b>' + esc(f.name) + '</b></td><td class="soft">' + esc(f.about) + '</td><td>' + esc(f.group || '') + '</td><td><label class="check"><input type="checkbox" data-f="' + f.k + '"' + (A.on(f.k) ? ' checked' : '') + '><span class="sr">Show ' + esc(f.name) + '</span></label></td></tr>';
      }).join('') + '</tbody></table></div><p class="more"><button class="btn quiet" type="button" id="fall">Show everything</button> <button class="btn quiet" type="button" id="freset">Go back to the published settings</button></p>' +
      '<p class="soft small">To hide features for everyone, list their keys in features.js: ' + esc(A.FEATURES.map(function (f) { return f.k; }).join(', ')) + '.</p>');
    A.app.querySelectorAll('[data-f]').forEach(function (b) { b.onchange = function () { A.tryFeature(b.dataset.f, b.checked); A.route(); }; });
    el('fall').onclick = function () { A.FEATURES.forEach(function (f) { A.tryFeature(f.k, true); }); A.route(); };
    el('freset').onclick = function () { try { localStorage.removeItem('shield-features'); } catch (e) { /* fine */ } location.reload(); };
    return 'Features';
  }, 'admin');

  // ---------- Record book
  A.feature('records', 'Record book', 'Longest and shortest reigns, most defences, biggest wins, longest waits, and player records.', 'Records and tables', 'records');
  page('records', 'records', function (g) {
    var H = A.H[g], n = A.now(g), T = A.stats(g), L = function (r) { return S.length(r, n); }, steps = H.steps.slice(1).filter(function (s) { return s.m.hs != null; });
    function best(list, f) { return list.slice().sort(function (a, b) { return f(b) - f(a); })[0]; }
    var long = best(H.reigns, L), short = best(H.reigns.filter(function (r) { return r.to; }), function (r) { return -L(r); }), most = best(H.reigns, function (r) { return r.defences; });
    var mr = best(T, function (x) { return x.reigns; }), md = best(T, function (x) { return x.days; }), waits = [];
    T.forEach(function (x) { var rs = H.reigns.filter(function (r) { return r.team === x.team; }); for (var i = 1; i < rs.length; i++) waits.push({ team: x.team, from: rs[i - 1].to, to: rs[i].from, r: rs[i] }); if (rs.length && rs[rs.length - 1].to) waits.push({ team: x.team, from: rs[rs.length - 1].to, to: null }); });
    var wait = best(waits.filter(function (w) { return w.to; }), function (w) { return S.days(w.from, w.to); }), drought = best(waits.filter(function (w) { return !w.to; }), function (w) { return S.days(w.from, n); });
    var margin = best(steps, function (s) { return Math.abs(s.m.hs - s.m.as); }), total = best(steps, function (s) { return s.m.hs + s.m.as; }), took = best(steps.filter(function (s) { return s.before !== s.after; }), function (s) { return Math.abs(s.m.hs - s.m.as); });
    var loser = best(steps, function (s) { return s.win === 'D' ? -1 : Math.min(s.m.hs, s.m.as); }), draw = best(steps.filter(function (s) { return s.win === 'D'; }), function (s) { return s.m.hs; });
    var never = T.filter(function (x) { return !x.reigns; }).sort(function (a, b) { return b.played - a.played; })[0];
    function rmatch(s) { var m = s.m; return mlink(g, m, esc(nm(m.home)) + ' ' + score(m) + ' ' + esc(nm(m.away))) + ', ' + date(m.date, 'short'); }
    var rows = [
      ['Longest reign', team(long.team, g), A.span(long.from, long.to || n), date(long.from, 'short') + ' to ' + (long.to ? date(long.to, 'short') : 'now')],
      ['Shortest reign', team(short.team, g), plural(L(short), 'day'), date(short.from, 'short')],
      ['Most defences in one reign', team(most.team, g), most.defences, 'From ' + date(most.from, 'short')],
      ['Most reigns', team(mr.team, g), mr.reigns, ''],
      ['Most days as holders', team(md.team, g), num(md.days), Math.round(md.days / 365.25) + ' years in all'],
      wait ? ['Longest wait to win it back', team(wait.team, g), A.span(wait.from, wait.to), date(wait.from, 'short') + ' to ' + date(wait.to, 'short')] : null,
      drought ? ['Longest current wait', team(drought.team, g), A.span(drought.from, n), 'Last held ' + date(drought.from, 'short')] : null,
      ['Biggest win in a shield match', team(margin.win, g), Math.abs(margin.m.hs - margin.m.as) + ' points', rmatch(margin)],
      ['Most points in a shield match', '', total.m.hs + total.m.as + ' points', rmatch(total)],
      ['Biggest win to take the shield', team(took.after, g), Math.abs(took.m.hs - took.m.as) + ' points', rmatch(took)],
      ['Most points by a losing side', team(A.sideName(loser.m, loser.win), g), Math.min(loser.m.hs, loser.m.as) + ' points', rmatch(loser)],
      draw ? ['Highest-scoring draw', '', draw.m.hs + '–' + draw.m.as, rmatch(draw)] : null,
      never ? ['Most shield matches without ever winning it', team(never.team, g), never.played, ''] : null
    ];
    var P = A.players(g).list, pr = [['n', 'Most shield games'], ['pts', 'Most points'], ['tries', 'Most tries'], ['w', 'Most wins'], ['won', 'Most times winning the shield'], ['def', 'Most defences'], ['cap', 'Most games as captain']].map(function (k) {
      var p = best(P, function (x) { return x[k[0]]; }); return p ? [k[1], '<a href="#/' + g + '/player/' + p.id + '">' + esc(p.name) + '</a> ' + sw(p.team), p[k[0]], esc(nm(p.team)) + ', ' + p.from.slice(0, 4) + '–' + p.to.slice(0, 4)] : null;
    }).filter(Boolean);
    function tbl(rs) { return '<div class="scroll"><table class="records"><thead><tr><th>Record</th><th>Who</th><th class="num">Figure</th><th>When</th></tr></thead><tbody>' + rs.map(function (r) { return '<tr><th scope="row">' + r[0] + '</th><td>' + r[1] + '</td><td class="num"><b>' + r[2] + '</b></td><td>' + r[3] + '</td></tr>'; }).join('') + '</tbody></table></div>'; }
    wrap(head('Record book', 'The ' + A.SHIELDS[g].name + '’s records since ' + A.start(g).slice(0, 4) + '. Every one links to its match or nation.') + '<section><h2>Reigns and nations</h2>' + tbl(rows.slice(0, 7).filter(Boolean)) + '</section><section><h2>Matches</h2>' + tbl(rows.slice(7).filter(Boolean)) + '</section><section><h2>Players</h2>' + tbl(pr) + '<p class="soft small">Player records count only matches with a published line-up or scorer list, so older players are under-counted.</p></section>');
    return 'Record book';
  });

  // ---------- This year's counter, on the home page
  A.feature('counter', 'This year’s counter', 'A strip on the home page: shield matches, defences and changes of holder so far this year.', 'Records and tables');
  function counter(g) {
    var box = A.app.querySelector('.hero + .wrap'); if (!box || !A.on('counter')) return;
    var y = A.local().slice(0, 4), ss = A.H[g].steps.filter(function (s) { return s.m.date.slice(0, 4) === y; }), ch = ss.filter(function (s) { return s.before !== s.after; }), who = {};
    A.H[g].reigns.forEach(function (r) { if ((r.to || '9999') >= y + '-01-01') who[r.team] = 1; });
    var div = document.createElement('section'); div.className = 'counter';
    div.innerHTML = '<h2>' + y + ' so far</h2><dl class="figs"><div><dt>Shield matches</dt><dd>' + ss.length + '</dd></div><div><dt>Defences</dt><dd>' + (ss.length - ch.length) + '</dd></div><div><dt>Changes of holder</dt><dd>' + ch.length + '</dd></div><div><dt>Nations to hold it</dt><dd>' + Object.keys(who).length + '</dd></div></dl>' +
      '<p class="soft">' + Object.keys(who).map(function (c) { return sw(c) + esc(nm(c)); }).join(', ') + (A.on('records') ? '. <a href="#/' + g + '/records">See the record book</a>' : '') + '</p>';
    box.insertBefore(div, box.firstChild);
  }
  A.hook('', counter); A.hook('date', counter);

  // ---------- All-time table, ranked your way
  A.feature('table', 'All-time table', 'Every nation ranked by days held, reigns, shield wins or points: you choose.', 'Records and tables', 'table');
  page('table', 'table', function (g, args) {
    var T = A.stats(g).filter(function (x) { return x.played; }), K = [['days', 'Days held'], ['reigns', 'Reigns'], ['w', 'Shield matches won'], ['pts', 'Points (3 a win, 1 a draw)'], ['defences', 'Defences'], ['rate', 'Win rate']], k = K.some(function (x) { return x[0] === args[0]; }) ? args[0] : 'days';
    T.forEach(function (x) { x.pts = x.w * 3 + x.d; x.rate = x.played ? x.w / x.played : 0; });
    var byDays = T.slice().sort(function (a, b) { return b.days - a.days; }).map(function (x) { return x.team; });
    var l = T.slice().sort(function (a, b) { return b[k] - a[k] || b.days - a.days; });
    wrap(head('All-time table', 'Who is the greatest holder depends on what you count. Pick a way to rank them.') +
      '<div class="chips" role="group" aria-label="Rank by">' + K.map(function (x) { return '<a href="#/' + g + '/table/' + x[0] + '"' + (x[0] === k ? ' aria-current="true"' : '') + '>' + x[1] + '</a>'; }).join('') + '</div>' +
      '<div class="scroll"><table><thead><tr><th class="num">Rank</th><th>Nation</th>' + K.map(function (x) { return '<th class="num"' + (x[0] === k ? ' aria-sort="descending"' : '') + '>' + x[1].replace(/ \(.*/, '') + '</th>'; }).join('') + '<th class="num">Played</th><th class="num">Drawn</th><th class="num">Lost</th>' + (k !== 'days' ? '<th class="num">Change from days held</th>' : '') + '</tr></thead><tbody>' + l.map(function (x, i) {
        var d = byDays.indexOf(x.team) - i; return '<tr><td class="num">' + (i + 1) + '</td><td>' + team(x.team, g) + (x.holds ? ' <span class="tag">Holders</span>' : '') + '</td><td class="num">' + num(x.days) + '</td><td class="num">' + x.reigns + '</td><td class="num">' + x.w + '</td><td class="num">' + x.pts + '</td><td class="num">' + x.defences + '</td><td class="num">' + Math.round(x.rate * 100) + '%</td><td class="num">' + x.played + '</td><td class="num">' + x.d + '</td><td class="num">' + x.l + '</td>' + (k !== 'days' ? '<td class="num">' + (d > 0 ? '<span class="good">Up ' + d + '</span>' : d < 0 ? '<span class="bad">Down ' + -d + '</span>' : 'Same') + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div>');
    return 'All-time table';
  });

  // ---------- Challengers: who keeps knocking
  A.feature('challengers', 'Challenge record', 'How often each nation has challenged for the shield, and how often it worked.', 'Records and tables', 'challengers');
  page('challengers', 'challengers', function (g) {
    var T = A.stats(g).filter(function (x) { return x.ch; }).sort(function (a, b) { return b.ch - a.ch; }), n = A.now(g);
    var never = T.filter(function (x) { return !x.reigns; }).sort(function (a, b) { return b.ch - a.ch; })[0];
    wrap(head('Challenge record', never ? esc(nm(never.team)) + ' have challenged ' + plural(never.ch, 'time') + ' without ever taking the shield.' : 'Every challenger has taken the shield at least once.') +
      '<div class="scroll"><table><thead><tr><th>Nation</th><th class="num">Challenges</th><th class="num">Took it</th><th class="num">Success rate</th><th class="num">Drew</th><th>Last held it</th></tr></thead><tbody>' + T.map(function (x) {
        var dr = A.H[g].steps.filter(function (s) { return s.before !== x.team && (s.m.home === x.team || s.m.away === x.team) && s.win === 'D'; }).length;
        return '<tr><td>' + team(x.team, g) + '</td><td class="num">' + x.ch + '</td><td class="num">' + x.chw + '</td><td class="num">' + Math.round(x.chw / x.ch * 100) + '%</td><td class="num">' + dr + '</td><td>' + (x.holds ? 'Holders now' : x.last ? date(x.last, 'short') + ' <span class="soft">(' + A.span(x.last, n) + ' ago)</span>' : '<span class="soft">Never</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="soft small">A challenge is any shield match a nation played without holding the shield. A draw leaves it with the holders.</p>');
    return 'Challenge record';
  });

  // ---------- Streaks
  A.feature('streaks', 'Streak finder', 'Longest unbeaten runs, losing runs and scoring runs in shield matches.', 'Records and tables', 'streaks');
  page('streaks', 'streaks', function (g, args) {
    var K = { unbeaten: ['Unbeaten runs', 'Shield matches in a row without a defeat', function (s, c) { return s.win === c || s.win === 'D'; }], wins: ['Winning runs', 'Shield matches won in a row', function (s, c) { return s.win === c; }], winless: ['Winless runs', 'Shield matches in a row without a win', function (s, c) { return s.win !== c; }], thirty: ['Scoring 30 or more', 'Shield matches in a row scoring at least 30 points', function (s, c) { return s.m.hs != null && (s.m.home === c ? s.m.hs : s.m.as) >= 30; }] }, k = K[args[0]] ? args[0] : 'unbeaten', f = K[k][2], runs = [], open = {};
    A.H[g].steps.forEach(function (s) { [s.m.home, s.m.away].forEach(function (c) { if (f(s, c)) { var r = open[c] = open[c] || { team: c, n: 0, first: s, last: s }; r.n++; r.last = s; } else if (open[c]) { runs.push(open[c]); delete open[c]; } }); });
    Object.keys(open).forEach(function (c) { open[c].live = true; runs.push(open[c]); });
    runs.sort(function (a, b) { return b.n - a.n || (a.first.m.date < b.first.m.date ? -1 : 1); });
    wrap(head('Streak finder', K[k][1] + '. The longest 25.') + '<div class="chips" role="group" aria-label="Kind of streak">' + Object.keys(K).map(function (x) { return '<a href="#/' + g + '/streaks/' + x + '"' + (x === k ? ' aria-current="true"' : '') + '>' + K[x][0] + '</a>'; }).join('') + '</div>' +
      '<div class="scroll"><table><thead><tr><th class="num">Rank</th><th>Nation</th><th class="num">Matches</th><th>From</th><th>To</th></tr></thead><tbody>' + runs.slice(0, 25).map(function (r, i) {
        return '<tr><td class="num">' + (i + 1) + '</td><td>' + team(r.team, g) + '</td><td class="num"><b>' + r.n + '</b></td><td>' + mlink(g, r.first.m, date(r.first.m.date, 'short')) + '</td><td>' + (r.live ? 'Still going' : mlink(g, r.last.m, date(r.last.m.date, 'short'))) + '</td></tr>';
      }).join('') + '</tbody></table></div>');
    return 'Streak finder';
  });

  // ---------- Team of each decade
  A.feature('decades', 'Team of each decade', 'Days held by each nation, decade by decade, and who led each one.', 'History', 'decades');
  page('decades', 'decades', function (g) {
    var n = A.now(g), dec = {}, T = {}, ds = [];
    A.H[g].reigns.forEach(function (r) { var a = r.from, b = r.to || n; while (a < b) { var d = a.slice(0, 3) + '0', end = (+a.slice(0, 3) + 1) + '0-01-01', stop = end < b ? end : b; (dec[d] = dec[d] || {})[r.team] = (dec[d][r.team] || 0) + S.days(a, stop); T[r.team] = (T[r.team] || 0) + S.days(a, stop); a = stop; } });
    ds = Object.keys(dec).sort(); var teams = Object.keys(T).sort(function (a, b) { return T[b] - T[a]; }).slice(0, 9);
    wrap(head('Team of each decade', 'Days each nation held the ' + A.SHIELDS[g].name + ', decade by decade. Darker means longer; the leader is outlined.') +
      '<div class="scroll"><table class="heat"><thead><tr><th>Decade</th>' + teams.map(function (c) { return '<th>' + sw(c) + esc(nm(c)) + '</th>'; }).join('') + '<th>Held it longest</th></tr></thead><tbody>' + ds.map(function (d) {
        var lead = Object.keys(dec[d]).sort(function (a, b) { return dec[d][b] - dec[d][a]; })[0];
        return '<tr><th scope="row">' + d + 's</th>' + teams.map(function (c) { var v = dec[d][c] || 0; return '<td class="num' + (c === lead ? ' lead' : '') + '" style="--v:' + (v / 3653).toFixed(3) + '">' + (v ? num(v) : '') + '</td>'; }).join('') + '<td class="who">' + team(lead, g) + ', ' + (dec[d][lead] / 365.25).toFixed(1) + ' years</td></tr>';
      }).join('') + '</tbody></table></div><p class="soft small">Days held in each decade. ' + esc(ds[0]) + 's start in ' + date(A.start(g)) + '; the ' + ds[ds.length - 1] + 's run to today.</p>');
    return 'Team of each decade';
  });

  // ---------- Who took it from whom
  A.feature('handovers', 'Who took it from whom', 'Every handover between nations, counted in a grid.', 'History', 'handovers');
  page('handovers', 'handovers', function (g, args) {
    var R = A.H[g].reigns, hand = {}, cnt = {};
    R.forEach(function (r) { if (!r.beat) return; var k = r.beat + '>' + r.team; (hand[k] = hand[k] || []).push(r); cnt[r.team] = (cnt[r.team] || 0) + 1; cnt[r.beat] = (cnt[r.beat] || 0) + 1; });
    var teams = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, 10), most = Math.max.apply(null, Object.keys(hand).map(function (k) { return hand[k].length; })), pick = hand[args[0] + '>' + args[1]];
    var top = Object.keys(hand).sort(function (a, b) { return hand[b].length - hand[a].length; })[0].split('>');
    wrap(head('Who took it from whom', esc(nm(top[1])) + ' have taken the shield from ' + esc(nm(top[0])) + ' ' + plural(hand[top.join('>')].length, 'time') + ', more than any other pairing. Read across for who lost it, down for who took it. Pick a number to see those matches.') +
      '<div class="scroll"><table class="heat grid"><thead><tr><th>Lost it ↓ / Took it →</th>' + teams.map(function (c) { return '<th>' + sw(c) + esc(nm(c)) + '</th>'; }).join('') + '</tr></thead><tbody>' + teams.map(function (a) {
        return '<tr><th scope="row">' + team(a, g) + '</th>' + teams.map(function (b) { var l = hand[a + '>' + b] || []; return a === b ? '<td class="self"></td>' : '<td class="num" style="--v:' + (l.length / most).toFixed(3) + '">' + (l.length ? '<a href="#/' + g + '/handovers/' + a + '/' + b + '" aria-label="' + esc(nm(b)) + ' took it from ' + esc(nm(a)) + ' ' + l.length + ' times">' + l.length + '</a>' : '') + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>' +
      (pick ? '<section id="pick"><h2>' + esc(nm(args[1])) + ' taking it from ' + esc(nm(args[0])) + '</h2><div id="list"></div></section>' : ''));
    if (pick) A.table(pick.map(function (r) { return r.won; }).reverse(), g, el('list'));
    return 'Who took it from whom';
  });

  // ---------- Both shields together
  A.feature('both', 'Both shields together', 'Days when one nation held the men’s and women’s shields at the same time.', 'History', 'both');
  page('both', 'both', function (g) {
    var a = A.H.m, b = A.H.w, first = A.start('w'), last = A.now('m') > A.now('w') ? A.now('m') : A.now('w'), spans = [], cur = null, tot = {};
    for (var d = new Date(first + 'T00:00:00Z'); ; d.setUTCDate(d.getUTCDate() + 1)) {
      var s = d.toISOString().slice(0, 10); if (s > last) break;
      var x = S.at(a, s), y = S.at(b, s), same = x && y && x.team === y.team ? x.team : null;
      if (same) { tot[same] = (tot[same] || 0) + 1; if (cur && cur.team === same) cur.to = s; else { cur = { team: same, from: s, to: s }; spans.push(cur); } } else cur = null;
    }
    var now = spans.length && spans[spans.length - 1].to === last ? spans[spans.length - 1] : null, all = Object.keys(tot).reduce(function (z, k) { return z + tot[k]; }, 0);
    wrap(head('Both shields together', (now ? esc(nm(now.team)) + ' hold both shields right now, since ' + date(now.from) + '. ' : 'No nation holds both shields right now. ') + 'Since the women’s shield began in ' + first.slice(0, 4) + ', one nation has held both on ' + plural(all, 'day') + '.') +
      '<dl class="figs">' + Object.keys(tot).sort(function (p, q) { return tot[q] - tot[p]; }).map(function (k) { return '<div><dt>' + sw(k) + esc(nm(k)) + '</dt><dd>' + num(tot[k]) + ' days</dd></div>'; }).join('') + '</dl>' +
      '<section><h2>Every spell</h2><div class="scroll"><table><thead><tr><th>Nation</th><th>From</th><th>To</th><th class="num">Days</th></tr></thead><tbody>' + spans.slice().reverse().map(function (z) { return '<tr><td>' + team(z.team, 'm') + '</td><td><a href="#/m/date/' + z.from + '">' + date(z.from, 'short') + '</a></td><td>' + (z === now ? 'Still holding both' : date(z.to, 'short')) + '</td><td class="num">' + num(S.days(z.from, z.to) + 1) + '</td></tr>'; }).join('') + '</tbody></table></div></section>');
    return 'Both shields together';
  });

  // ---------- Nation history: year by year, on each nation's page
  A.feature('history', 'Nation history, year by year', 'On every nation’s page: shield matches, results and days held in each year.', 'History', function (g) { return 'nation/' + A.H[g].holder; });
  A.hook('nation', function (g, args) {
    var c = args[0]; if (!A.on('history') || !D.teams[c]) return;
    var Y = {}, n = A.now(g);
    A.H[g].steps.forEach(function (s) { if (s.m.home !== c && s.m.away !== c) return; var y = Y[s.m.date.slice(0, 4)] = Y[s.m.date.slice(0, 4)] || { p: 0, w: 0, d: 0, l: 0, took: 0, lost: 0, days: 0 }; y.p++; if (s.win === c) y.w++; else if (s.win === 'D') y.d++; else y.l++; if (s.before !== c && s.after === c) y.took++; if (s.before === c && s.after !== c) y.lost++; });
    A.H[g].reigns.forEach(function (r) { if (r.team !== c) return; var a = r.from, b = r.to || n; while (a < b) { var yr = a.slice(0, 4), end = (+yr + 1) + '-01-01', stop = end < b ? end : b, y = Y[yr] = Y[yr] || { p: 0, w: 0, d: 0, l: 0, took: 0, lost: 0, days: 0 }; y.days += S.days(a, stop); a = stop; } });
    var ys = Object.keys(Y).sort().reverse(); if (!ys.length) return;
    var sec = document.createElement('section'); sec.innerHTML = '<h2>Year by year</h2><div class="scroll"><table><thead><tr><th>Year</th><th class="num">Shield matches</th><th class="num">Won</th><th class="num">Drawn</th><th class="num">Lost</th><th class="num">Took it</th><th class="num">Lost it</th><th class="num">Days holding it</th></tr></thead><tbody>' + ys.map(function (yr) {
      var y = Y[yr]; return '<tr><td><a href="#/' + g + '/search/' + encodeURIComponent(nm(c) + ' ' + yr) + '">' + yr + '</a></td><td class="num">' + y.p + '</td><td class="num">' + y.w + '</td><td class="num">' + y.d + '</td><td class="num">' + y.l + '</td><td class="num">' + (y.took || '') + '</td><td class="num">' + (y.lost || '') + '</td><td class="num">' + (y.days ? num(y.days) : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
    var list = el('list'); list.parentNode.parentNode.insertBefore(sec, list.parentNode);
  });

  // ---------- Rivalries: the shield series between two nations
  A.feature('rivalry', 'Rivalry pages', 'On every head-to-head: who has the bragging rights in shield matches, and every handover between the two.', 'History', function (g) { return g === 'm' ? 'h2h/ENG/SCO' : 'h2h/ENG/NZL'; });
  A.hook('h2h', function (g, args) {
    if (!A.on('rivalry')) return;
    var a = el('ha').value, b = el('hb').value, sh = A.H[g].steps.filter(function (s) { return (s.m.home === a && s.m.away === b) || (s.m.home === b && s.m.away === a); });
    if (!sh.length) return;
    var last = sh[sh.length - 1], hand = sh.filter(function (s) { return s.before && s.before !== s.after; }), wscore = function (m) { return m.hs == null ? A.scoreOf(m) : Math.max(m.hs, m.as) + '–' + Math.min(m.hs, m.as); }, runs = { }, run = null, big = {};
    sh.forEach(function (s) { if (s.win !== 'D') { if (run && run.team === s.win) run.n++; else run = { team: s.win, n: 1, from: s }; if (!runs[s.win] || run.n > runs[s.win].n) runs[s.win] = { n: run.n, from: run.from, to: s }; } else run = null; var m = s.m; if (m.hs != null && s.win !== 'D') { var mg = Math.abs(m.hs - m.as); if (!big[s.win] || mg > big[s.win].mg) big[s.win] = { mg: mg, s: s }; } });
    var lead = last.win === 'D' ? 'Their last shield meeting was a draw' : esc(nm(last.win)) + ' have the bragging rights: they won the last shield meeting';
    var sec = document.createElement('section'); sec.className = 'rivalry';
    sec.innerHTML = '<h2>The shield rivalry</h2><p class="lede">' + lead + ', ' + mlink(g, last.m, date(last.m.date)) + '.</p><dl class="figs">' + [a, b].map(function (c) { return (runs[c] ? '<div><dt>' + esc(nm(c)) + '’s longest winning run</dt><dd>' + runs[c].n + '</dd></div>' : '') + (big[c] ? '<div><dt>' + esc(nm(c)) + '’s biggest win</dt><dd>' + mlink(g, big[c].s.m, wscore(big[c].s.m)) + '</dd></div>' : ''); }).join('') + '</dl>' +
      (hand.length ? '<h3>Every time the shield passed between them</h3><ol class="handlist">' + hand.map(function (s) { return '<li style="' + vars(s.after) + '"><b>' + esc(nm(s.after)) + '</b> took it from ' + esc(nm(s.before)) + ', ' + mlink(g, s.m, date(s.m.date, 'short')) + (s.m.hs != null ? ' <span class="soft">' + wscore(s.m) + '</span>' : '') + '</li>'; }).join('') + '</ol>' : '');
    var l = el('list'); l.parentNode.insertBefore(sec, l.previousSibling);
  });

  // ---------- Wikipedia links for players, matches, nations and grounds
  A.feature('logos', 'Team logos', 'The holder\u2019s logo in the middle of the shield on the home page.', 'Stay up to date');
  A.feature('wiki', 'Wikipedia links', 'Every player, match, nation and ground links to its Wikipedia article.', 'Stay up to date');
  function wurl(t) { var de = t.slice(0, 3) === 'de:'; return 'https://' + (de ? 'de' : 'en') + '.wikipedia.org/wiki/' + encodeURIComponent((de ? t.slice(3) : t).replace(/ /g, '_')); }
  function wname(t) { return t.slice(0, 3) === 'de:' ? t.slice(3) + ' (German Wikipedia)' : t; }
  A.wurl = wurl;
  function wbox(links) { var p = document.createElement('p'); p.className = 'wiki'; p.innerHTML = '<span class="soft">On Wikipedia:</span> ' + links.join(', '); return p; }
  // player pages already link to their Wikipedia article (app.js)
  A.hook('nation', function (g, args) {
    if (!A.on('wiki') || !D.teams[args[0]]) return;
    var t = nm(args[0]) + (g === 'w' ? ' women’s' : '') + ' national rugby union team', lede = A.app.querySelector('.lede'); t = t.replace('’', "'");
    lede.parentNode.insertBefore(wbox(['<a href="' + wurl(t) + '">' + esc(t) + '</a>']), lede.nextSibling);
  });
  A.hook('match', function (g, args) {
    var m = A.M[g].filter(function (x) { return x.id === args[0]; })[0]; if (!m) return;
    var links = [], w = D.vwiki && m.v != null ? D.vwiki[m.v] : 0, wrapEl = A.app.querySelector('.wrap.page');
    if (A.on('wiki')) {
      if (!A.STEP[g][m.id] && m.src && m.src.length) links = m.src.map(function (i) { return '<a href="' + wurl(D.pages[i]) + '">' + esc(wname(D.pages[i])) + '</a>'; });
      if (w) links.push('the ground, <a href="' + wurl(w) + '">' + esc(w) + '</a>');
      if (links.length) wrapEl.appendChild(wbox(links));
    }
    if (A.on('grounds') && m.venue && m.v != null) { var p = document.createElement('p'); p.innerHTML = '<a href="#/' + g + '/ground/' + m.v + '">Every match at ' + esc(m.venue) + '</a>'; wrapEl.appendChild(p); }
    if (A.on('report')) {
      var body = 'Match: ' + nm(m.home) + ' v ' + nm(m.away) + ', ' + date(m.date) + '\nPage: ' + location.href + '\n\nWhat is wrong:\n\n\nWhere the right answer can be checked (a link or a book):\n';
      var r = document.createElement('p'); r.className = 'small soft'; r.innerHTML = 'Spotted a mistake? <a href="' + REPO + '/issues/new?title=' + encodeURIComponent('Correction: ' + nm(m.home) + ' v ' + nm(m.away) + ', ' + m.date) + '&body=' + encodeURIComponent(body) + '">Report it</a>. Reports are checked against a source before anything changes.';
      wrapEl.appendChild(r);
    }
  });
  A.feature('report', 'Report a mistake', 'A link on every match page that sends a correction to be checked.', 'Stay up to date');

  // ---------- Grounds
  A.feature('grounds', 'Grounds', 'A page for every ground: where it is, its Wikipedia article, and every match played there.', 'History', function (g) { var n = {}; A.H[g].steps.forEach(function (s) { if (s.m.v != null) n[s.m.v] = (n[s.m.v] || 0) + 1; }); return 'ground/' + Object.keys(n).sort(function (a, b) { return n[b] - n[a]; })[0]; });
  page('ground', 'grounds', function (g, args) {
    var v = +args[0], name = D.venues[v]; if (name == null) { wrap(head('Ground not found')); return 'Ground not found'; }
    var ms = A.M[g].filter(function (m) { return m.v === v; }), sh = ms.filter(function (m) { return A.STEP[g][m.id]; }), w = D.vwiki && D.vwiki[v], at = D.where && D.where[v], rec = {};
    sh.forEach(function (m) { [m.home, m.away].forEach(function (c) { var r = rec[c] = rec[c] || { w: 0, d: 0, l: 0 }; if (m.win === c) r.w++; else if (m.win === 'D') r.d++; else r.l++; }); });
    wrap(head(esc(name), plural(ms.length, A.SHIELDS[g].who.toLowerCase() + '’s Test', A.SHIELDS[g].who.toLowerCase() + '’s Tests') + ' here' + (ms.length ? ', from ' + ms[0].date.slice(0, 4) + (ms[ms.length - 1].date.slice(0, 4) !== ms[0].date.slice(0, 4) ? ' to ' + ms[ms.length - 1].date.slice(0, 4) : '') : '') + ', including ' + plural(sh.length, 'shield match', 'shield matches') + '.') +
      (w && A.on('wiki') ? '<p class="wiki"><span class="soft">On Wikipedia:</span> <a href="' + wurl(w) + '">' + esc(w) + '</a></p>' : '') +
      (at && window.ShieldWorld ? '<div class="minimap">' + A.mini(at) + '</div>' : '') +
      (sh.length ? '<section><h2>Shield record here</h2><div class="scroll"><table class="narrow"><thead><tr><th>Nation</th><th class="num">Won</th><th class="num">Drawn</th><th class="num">Lost</th></tr></thead><tbody>' + Object.keys(rec).sort(function (a, b) { return rec[b].w - rec[a].w; }).map(function (c) { return '<tr><td>' + team(c, g) + '</td><td class="num">' + rec[c].w + '</td><td class="num">' + rec[c].d + '</td><td class="num">' + rec[c].l + '</td></tr>'; }).join('') + '</tbody></table></div></section>' : '') +
      '<section><div class="chips"><button type="button" data-s="shield" aria-pressed="' + !!sh.length + '">Shield matches (' + sh.length + ')</button><button type="button" data-s="all" aria-pressed="' + !sh.length + '">All Tests (' + ms.length + ')</button></div><div id="list" style="margin-top:12px"></div></section>');
    A.table((sh.length ? sh : ms).slice().reverse(), g, el('list'));
    A.app.querySelectorAll('[data-s]').forEach(function (x) { x.onclick = function () { A.app.querySelectorAll('[data-s]').forEach(function (y) { y.setAttribute('aria-pressed', y === x); }); A.table((x.dataset.s === 'all' ? ms : sh).slice().reverse(), g, el('list')); }; });
    return name;
  }, 'search');
  A.KEEP.splice(A.KEEP.indexOf('ground'), 1); // a ground page needs its number, so switching shield goes to the home page
  // a small map with one ground marked (used on ground pages); the full map is in map.js
  A.mini = function (at) {
    var W = window.ShieldWorld, p = A.project(at[1], at[0]), s = 160, x = Math.max(0, Math.min(W.w - s * 2, p[0] - s)), y = Math.max(0, Math.min(W.h - s, p[1] - s / 2));
    return '<svg viewBox="' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + s * 2 + ' ' + s + '" role="img" aria-label="Where the ground is"><path class="land" d="' + W.land + '"/><circle class="here" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="4"/></svg>';
  };
  A.project = function (lon, lat) { // Equal Earth, as drawn by tools/world.py
    var W = window.ShieldWorld, A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, t = Math.asin(Math.sqrt(3) / 2 * Math.sin(lat * Math.PI / 180)), t2 = t * t, t6 = t2 * t2 * t2;
    var x = 2 * Math.sqrt(3) * lon * Math.PI / 180 * Math.cos(t) / (3 * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2))), y = t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2));
    return [W.w / 2 + W.k * x, W.k * (W.top - y)];
  };

  // the Features page is also linked from Add a result, the site's own back room
  A.hook('admin', function (g) { var w = A.app.querySelector('.wrap'); if (!w) return; var p = document.createElement('p'); p.className = 'soft'; p.style.marginTop = '32px'; p.innerHTML = '<a href="#/' + g + '/features">Turn features on or off</a> to see the site without them. This changes only your own browser; to hide one for everyone, list it in site/features.js.'; w.appendChild(p); });

  // ---------- Download any table as a spreadsheet
  A.feature('csv', 'Download as a spreadsheet', 'A button under every table that saves it as a CSV file.', 'Tools');
  function csvButtons() {
    if (!A.on('csv')) return;
    A.app.querySelectorAll('table').forEach(function (t) {
      if (t.dataset.csv || t.closest('.versus') || t.classList.contains('switches')) return; t.dataset.csv = 1;
      var after = t.closest('.scroll') || t, b = document.createElement('button'); b.type = 'button'; b.className = 'csv'; b.textContent = 'Download as a spreadsheet';
      b.onclick = function () {
        var rows = [].map.call(t.querySelectorAll('tr'), function (tr) { return [].map.call(tr.children, function (c) { var v = c.textContent.replace(/\s+/g, ' ').trim(); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); });
        var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv' })); a.download = document.title.replace(/[^\w\- ]+/g, '').trim().replace(/ +/g, '-').toLowerCase() + '.csv'; a.click();
      };
      after.parentNode.insertBefore(b, after.nextSibling);
    });
  }
  var csvQueued = false;
  new MutationObserver(function () { if (csvQueued) return; csvQueued = true; requestAnimationFrame(function () { csvQueued = false; csvButtons(); }); }).observe(A.app, { childList: true, subtree: true });
})();
