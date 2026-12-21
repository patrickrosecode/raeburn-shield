/* Ratings from every Test, and what they say about the shield: the Shield Machine, Chances, and Is the holder the best team? */
(function () {
  'use strict';
  var A = window.ShieldApp, S = A.S, esc = A.esc, nm = A.nm, date = A.date, el = A.el, num = A.num, plural = A.plural;
  var HOME = 55, K = 26, START = 1400, cache = {};
  // Elo ratings: every Test moves both sides' ratings, more for a bigger win or a surprise. Home sides get a small head start.
  function ratings(g) {
    var key = g + A.M[g].length; if (cache[key]) return cache[key];
    var R = {}, last = {}, played = {}, pre = {}, months = [], hold = A.H[g], next = A.start(g).slice(0, 7);
    function rank(d) { var h = S.at(hold, d), act = Object.keys(R).filter(function (t) { return h && t === h.team || played[t] >= 8 && S.days(last[t], d) < 1100; }).sort(function (a, b) { return R[b] - R[a]; }); return { d: d, top: act[0], topR: R[act[0]], holder: h && h.team, holderR: h && R[h.team], rank: h ? act.indexOf(h.team) + 1 : 0, n: act.length }; }
    A.M[g].forEach(function (m) {
      while (next + '-01' <= m.date) { months.push(rank(next + '-01')); var y = +next.slice(0, 4), mo = +next.slice(5) + 1; if (mo > 12) { y++; mo = 1; } next = y + '-' + (mo < 10 ? '0' : '') + mo; }
      var a = R[m.home] || START, b = R[m.away] || START, e = 1 / (1 + Math.pow(10, (b - a - HOME) / 400)), s = m.win === m.home ? 1 : m.win === 'D' ? .5 : 0;
      var mult = m.hs == null || s === .5 ? 1 : Math.log(Math.abs(m.hs - m.as) + 1) * 2.2 / ((s === 1 ? a - b : b - a) * .001 + 2.2), d = K * mult * (s - e);
      pre[m.id] = [a, b]; R[m.home] = a + d; R[m.away] = b - d; last[m.home] = last[m.away] = m.date; played[m.home] = (played[m.home] || 0) + 1; played[m.away] = (played[m.away] || 0) + 1;
    });
    months.push(rank(A.now(g)));
    return (cache[key] = { R: R, pre: pre, months: months, active: function (t) { return played[t] >= 8; } });
  }
  function odds(R, home, away) { var a = R[home] || START, b = R[away] || START, e = 1 / (1 + Math.pow(10, (b - a - HOME) / 400)), dr = .05 * (1 - Math.abs(2 * e - 1)); return { h: Math.max(0, e - dr / 2), d: dr, a: Math.max(0, 1 - e - dr / 2) }; }
  A.ratings = ratings; A.odds = odds;
  function pct(x) { return x >= .995 ? '99%+' : x > 0 && x < .005 ? '<1%' : Math.round(x * 100) + '%'; }

  // ---------- Shield Machine
  A.feature('machine', 'Shield Machine', 'Pick the results of the coming matches and watch where the shield goes.', 'Tools', 'machine');
  var picks = {};
  A.page('machine', 'machine', function (g) {
    var R = ratings(g).R, fx = A.F[g].slice(0, 40), h0 = A.H[g].holder; picks[g] = picks[g] || {};
    A.app.innerHTML = '<div class="wrap page"><h1>Shield Machine</h1><p class="lede">Pick a winner for each coming match and watch the shield move. Until you pick, each match shows the side our ratings favour.</p><div class="machine-out" id="mout"></div><div class="scroll"><table class="machine"><thead><tr><th>Date</th><th>Home</th><th>Draw</th><th>Away</th><th>The shield</th></tr></thead><tbody id="mrows"></tbody></table></div><p class="more"><button class="btn quiet" type="button" id="mreset">Clear my picks</button></p><p class="soft small">Fixtures announced by ' + date(A.D.built) + '. Ratings come from every Test since 1871 and are a guide, not a forecast.</p></div>';
    function draw() {
      var h = h0, path = [h0];
      el('mrows').innerHTML = fx.map(function (f) {
        var o = odds(R, f.home, f.away), fav = o.h >= o.a ? f.home : f.away, p = picks[g][f.id] || fav, mine = !!picks[g][f.id], at = f.home === h || f.away === h, before = h;
        if (at && p !== 'D' && p !== h) { h = p; path.push(h); }
        function b(v, text, chance) { return '<td><button type="button" class="pick' + (p === v ? (mine ? ' on' : ' fav') : '') + (at ? ' live' : '') + '" data-f="' + f.id + '" data-v="' + v + '" aria-pressed="' + (p === v) + '">' + text + ' <span class="soft">' + chance + '</span></button></td>'; }
        return '<tr class="' + (at ? 'atstake' : '') + '"><td class="date">' + date(f.date, 'short') + '</td>' + b(f.home, esc(nm(f.home)), pct(o.h)) + b('D', 'Draw', pct(o.d)) + b(f.away, esc(nm(f.away)), pct(o.a)) + '<td>' + (at ? (h !== before ? '<span class="took">' + esc(nm(h)) + ' take it</span>' : esc(nm(h)) + ' keep it') : '<span class="soft">Not at stake</span>') + '</td></tr>';
      }).join('');
      el('mout').innerHTML = '<div class="answer" style="' + A.vars(h) + '"><span class="soft">After the last match listed, ' + date(fx.length ? fx[fx.length - 1].date : A.now(g)) + '</span><div class="big">' + esc(nm(h)) + '</div><p>' + (path.length > 1 ? 'The shield goes ' + path.map(nm).map(esc).join(', then ') + '.' : esc(nm(h0)) + ' keep it all the way.') + '</p></div>';
      A.app.querySelectorAll('.pick').forEach(function (x) { x.onclick = function () { picks[g][x.dataset.f] = x.dataset.v; draw(); }; });
    }
    el('mreset').onclick = function () { picks[g] = {}; draw(); };
    draw(); return 'Shield Machine';
  });

  // ---------- Chances: simulate the coming fixtures thousands of times
  A.feature('chances', 'Chances', 'Each nation’s chance of holding the shield on a coming date, from ratings built on every Test.', 'Tools', 'chances');
  A.page('chances', 'chances', function (g, args) {
    var R = ratings(g).R, fx = A.F[g], h0 = A.H[g].holder, ends = [], seen = {};
    fx.forEach(function (f) { var mo = f.date.slice(0, 7); if (!seen[mo]) { seen[mo] = 1; ends.push(mo); } });
    var want = ends.indexOf(args[0]) > -1 ? args[0] : ends.filter(function (mo) { return fx.some(function (f) { return f.date.slice(0, 7) === mo && (f.home === h0 || f.away === h0); }); }).slice(-1)[0] || ends[ends.length - 1];
    var use = fx.filter(function (f) { return f.date.slice(0, 7) <= want; }), N = 5000, hold = {}, rnd = mulberry(20261220);
    for (var i = 0; i < N; i++) { var h = h0; use.forEach(function (f) { if (f.home !== h && f.away !== h) return; var o = odds(R, f.home, f.away), x = rnd(); var w = x < o.h ? f.home : x < o.h + o.d ? 'D' : f.away; if (w !== 'D' && w !== h) h = w; }); hold[h] = (hold[h] || 0) + 1; }
    var list = Object.keys(hold).sort(function (a, b) { return hold[b] - hold[a]; }), end = use.length ? use[use.length - 1].date : A.now(g);
    A.app.innerHTML = '<div class="wrap page"><h1>Chances</h1><p class="lede">Who will hold the ' + A.SHIELDS[g].name + ' after ' + date(end) + '? We played the ' + plural(use.length, 'listed match', 'listed matches') + ' up to then ' + num(N) + ' times, using ratings built from every Test.</p>' +
      '<div class="filters"><label>By the end of<select class="field" id="cwhen">' + ends.map(function (mo) { return '<option value="' + mo + '"' + (mo === want ? ' selected' : '') + '>' + A.MON[mo.slice(5) - 1] + ' ' + mo.slice(0, 4) + '</option>'; }).join('') + '</select></label></div>' +
      '<ol class="bars">' + list.map(function (t) { var p = hold[t] / N; return '<li style="' + A.vars(t) + '"><span class="team">' + A.sw(t) + esc(nm(t)) + (t === h0 ? ' <span class="tag">Holders</span>' : '') + '</span><span class="bar"><i style="width:' + (p * 100).toFixed(1) + '%"></i></span><b>' + pct(p) + '</b></li>'; }).join('') + '</ol>' +
      '<p class="soft small">A guide, not a forecast. It doesn’t know about injuries, team selection or matches not yet announced, and World Cup knockout matches aren’t included until the teams are known.</p></div>';
    el('cwhen').onchange = function () { location.hash = '#/' + g + '/chances/' + this.value; };
    return 'Chances';
  });
  function mulberry(a) { return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------- Is the holder the best team?
  A.feature('best', 'Is the holder the best team?', 'How often the shield has sat with the top-rated team, from 1871 to today.', 'Tools', 'best');
  A.page('best', 'best', function (g) {
    var r = ratings(g), mo = r.months.filter(function (x) { return x.n >= 4 && x.holder; }), top = mo.filter(function (x) { return x.rank === 1; }).length, nowx = r.months[r.months.length - 1], since = mo.length ? mo[0].d.slice(0, 4) : '';
    // one bar a year: the share of months in which the holder was the top-rated side
    var yrs = {}; mo.forEach(function (x) { var y = x.d.slice(0, 4), z = yrs[y] = yrs[y] || { n: 0, top: 0 }; z.n++; if (x.rank === 1) z.top++; });
    var ys = Object.keys(yrs).sort(), W = 1000, Hh = 260, x0 = 44, y0 = 16, bw = (W - x0 - 8) / ys.length, base = Hh - 34, tall = base - y0, ticks = [];
    ys.forEach(function (y, i) { if (+y % 20 === 0) ticks.push('<text x="' + (x0 + i * bw + bw / 2).toFixed(1) + '" y="' + (Hh - 12) + '" class="tick" text-anchor="middle">' + y + '</text>'); });
    var bars = ys.map(function (y, i) { var z = yrs[y], v = z.top / z.n; return '<rect class="yr" x="' + (x0 + i * bw + .5).toFixed(1) + '" y="' + (base - v * tall).toFixed(1) + '" width="' + Math.max(1, bw - 1.2).toFixed(1) + '" height="' + (v * tall).toFixed(1) + '" data-tip="' + y + ': the holder was rated best in ' + z.top + ' of ' + z.n + ' months"></rect>'; }).join('');
    var grid = [0, .5, 1].map(function (v) { return '<line class="grid" x1="' + x0 + '" x2="' + (W - 8) + '" y1="' + (base - v * tall).toFixed(1) + '" y2="' + (base - v * tall).toFixed(1) + '"/><text class="tick" x="' + (x0 - 8) + '" y="' + (base - v * tall + 4).toFixed(1) + '" text-anchor="end">' + v * 100 + '%</text>'; }).join('');
    A.app.innerHTML = '<div class="wrap page"><h1>Is the holder the best team?</h1><p class="lede">' + (nowx.rank === 1 ? esc(nm(nowx.holder)) + ' hold the shield and are the top-rated side right now.' : esc(nm(nowx.holder)) + ' hold the shield but are rated ' + ordinal(nowx.rank) + ' right now; ' + esc(nm(nowx.top)) + ' are rated best.') + ' Since ' + since + ', the holder has been the top-rated team ' + Math.round(top / mo.length * 100) + '% of the time.</p>' +
      '<figure class="chart"><svg viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="For each year, the share of months in which the holder was the top-rated team">' + grid + bars + ticks.join('') + '</svg><figcaption>Each bar is a year: how much of it the shield spent with the top-rated team. A full bar means the best side held it all year.</figcaption></figure>' +
      '<section><h2>The holder’s rank, decade by decade</h2><div class="scroll"><table class="narrow"><thead><tr><th>Decade</th><th class="num">Months the holder was rated best</th><th class="num">Average rank of the holder</th></tr></thead><tbody>' + decades(mo) + '</tbody></table></div></section>' +
      '<p class="soft small">Ratings start every nation at the same level and move after every Test: more for a bigger win, an away win or a surprise. Only nations with at least 8 Tests who have played in the last three years are ranked. Early ratings rest on few matches.</p></div>';
    return 'Is the holder the best team?';
  });
  function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function decades(mo) { var d = {}; mo.forEach(function (x) { var k = x.d.slice(0, 3) + '0s', z = d[k] = d[k] || { n: 0, top: 0, sum: 0 }; z.n++; z.sum += x.rank; if (x.rank === 1) z.top++; }); return Object.keys(d).sort().map(function (k) { return '<tr><td>' + k + '</td><td class="num">' + Math.round(d[k].top / d[k].n * 100) + '%</td><td class="num">' + (d[k].sum / d[k].n).toFixed(1) + '</td></tr>'; }).join(''); }
})();
