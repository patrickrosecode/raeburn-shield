/* The daily quiz: five questions on Test rugby, the same for everyone on a given day, built from the site's own data. */
(function () {
  'use strict';
  var A = window.ShieldApp, D = A.D, S = A.S, esc = A.esc, nm = A.nm, date = A.date, el = A.el, num = A.num;
  A.feature('quiz', 'Daily quiz', 'Five questions a day on Test rugby, men’s and women’s, with a streak and a score to share.', 'Fun and sharing', 'quiz');
  var BIG = ['ENG', 'IRE', 'SCO', 'WAL', 'FRA', 'ITA', 'NZL', 'AUS', 'RSA', 'ARG'], NOTABLE = /Six Nations|Five Nations|Home Nations|World Cup$|Rugby World Cup|Tri Nations|Rugby Championship|Autumn|Summer|Tour|Nations Championship|Test match|Lions/;
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = hash(seed); return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // pick the candidate with the smallest hash: stable when new results are added
  function pick(list, seed, key) { var best = null, bh = Infinity; list.forEach(function (x) { var h = hash(seed + '|' + key(x)); if (h < bh) { bh = h; best = x; } }); return best; }
  function shuffle(a, r) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function uniq(a) { var s = {}; return a.filter(function (x) { if (s[x]) return false; s[x] = 1; return true; }); }
  function line(m) { return nm(m.home) + ' v ' + nm(m.away); }
  function res(m) { return nm(m.home) + ' ' + m.hs + '–' + m.as + ' ' + nm(m.away); }
  function ask(q, right, wrong, r, extra) { var o = shuffle(uniq([right].concat(wrong)).slice(0, 4), r); return { q: q, o: o, a: o.indexOf(right), why: extra.why, href: extra.href }; }
  function pool(g, before, f) { return A.M[g].filter(function (m) { return m.date < before && f(m); }); }

  var KINDS = {
    score: function (day, r, g) { // what was the score?
      var m = pick(pool(g, day, function (m) { return m.hs != null && BIG.indexOf(m.home) > -1 && BIG.indexOf(m.away) > -1 && NOTABLE.test(m.comp) && m.date >= (g === 'm' ? '1987' : '1994') && m.hs !== m.as; }), day + 'score' + g, function (m) { return m.id; });
      if (!m) return null; var a = m.hs, b = m.as, w = [[b, a], [a + 3, b], [a, b + 4], [Math.max(0, a - 5), b], [a + 7, b + 3]].map(function (p) { return nm(m.home) + ' ' + p[0] + '–' + p[1] + ' ' + nm(m.away); }).filter(function (x) { return x !== res(m); });
      return ask('What was the score when ' + line(m) + ' met on ' + date(m.date) + ' (' + m.comp + ')?', res(m), shuffle(w, r), r, { why: res(m) + (m.venue ? ', at ' + m.venue : '') + '.', href: '#/' + g + '/match/' + m.id });
    },
    ground: function (day, r, g) { // where was it played?
      var m = pick(pool(g, day, function (m) { return m.venue && m.venue.indexOf(',') > 0 && BIG.indexOf(m.home) > -1 && NOTABLE.test(m.comp) && m.date >= '1990'; }), day + 'ground' + g, function (m) { return m.id; });
      if (!m) return null; var town = function (v) { return v.split(',').pop().trim(); }, right = town(m.venue);
      var others = uniq(A.M[g].filter(function (x) { return x.home === m.home && x.venue && x.venue.indexOf(',') > 0; }).map(function (x) { return town(x.venue); }).filter(function (t) { return t !== right; }));
      if (others.length < 3) others = others.concat(uniq(A.M[g].filter(function (x) { return x.venue && x.venue.indexOf(',') > 0 && BIG.indexOf(x.home) > -1; }).map(function (x) { return town(x.venue); })).filter(function (t) { return t !== right && others.indexOf(t) < 0; }).slice(0, 12));
      return ask('In which city did ' + line(m) + ' play on ' + date(m.date) + '?', right, shuffle(others, r).slice(0, 3), r, { why: 'It was at ' + m.venue + (m.hs != null ? ': ' + res(m) : '') + '.', href: '#/' + g + '/match/' + m.id });
    },
    holder: function (day, r, g) { // who held the shield?
      var H = A.H[g], R = H.reigns.filter(function (x) { return S.length(x, day) >= 60 && x.from < day; }), rg = pick(R, day + 'holder' + g, function (x) { return x.team + x.from; });
      if (!rg) return null; var span = S.length(rg, day), d = new Date(rg.from + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + Math.floor(r() * (span - 1))); var at = d.toISOString().slice(0, 10);
      var near = uniq(H.reigns.filter(function (x) { return Math.abs(+x.from.slice(0, 4) - +at.slice(0, 4)) < 25 && x.team !== rg.team; }).map(function (x) { return x.team; }));
      if (near.length < 3) near = near.concat(uniq(H.reigns.map(function (x) { return x.team; })).filter(function (t) { return t !== rg.team && near.indexOf(t) < 0; }));
      return ask('Who held the ' + A.SHIELDS[g].name + ' on ' + date(at) + '?', nm(rg.team), shuffle(near, r).slice(0, 3).map(nm), r, { why: nm(rg.team) + ' held it from ' + date(rg.from) + (rg.to ? ' to ' + date(rg.to) : ' and still do') + '.', href: '#/' + g + '/date/' + at });
    },
    firstwin: function (day, r, g) { // when did X first beat Y?
      var pairs = {}; A.M[g].forEach(function (m) { if (m.date >= day || m.win === 'D') return; var l = m.win === m.home ? m.away : m.home, k = m.win + '>' + l; if (BIG.indexOf(m.win) > -1 && BIG.indexOf(l) > -1 && !pairs[k]) pairs[k] = m; });
      var keys = Object.keys(pairs).filter(function (k) { return pairs[k].date >= '1905'; }), k = pick(keys, day + 'first' + g, function (x) { return x; }); if (!k) return null;
      var m = pairs[k], y = +m.date.slice(0, 4), w = k.split('>'), wrong = shuffle([-23, -11, -6, -3, 4, 8, 13, 19].map(function (d) { return y + d; }).filter(function (v) { return v > 1871 && v < +day.slice(0, 4); }), r).slice(0, 3);
      return ask('In which year did ' + nm(w[0]) + ' first beat ' + nm(w[1]) + (g === 'w' ? ' in women’s Test rugby' : '') + '?', String(y), wrong.map(String), r, { why: 'On ' + date(m.date) + (m.hs != null ? ', ' + res(m) : '') + '.', href: '#/' + g + '/match/' + m.id });
    },
    scorer: function (day, r, g) { // who scored most?
      var c = A.H[g].steps.filter(function (s) { var x = D.detail[s.m.id]; return s.m.date < day && x && x.e && x.l && s.win !== 'D' && s.m.date >= '1995'; }), s = pick(c, day + 'scorer' + g, function (x) { return x.m.id; }); if (!s) return null;
      var t = s.win, list = A.scorers(s.m, t, 8).filter(function (p) { return p.id !== null; }); if (list.length < 1 || (list[1] && list[1].pts === list[0].pts)) return null;
      var top = list[0], side = (D.detail[s.m.id].l[s.m.home === t ? 0 : 1] || []).filter(function (p) { return p[0] !== top.id && p[2] & 4; }).map(function (p) { return D.players[p[0]][0]; });
      if (side.length < 3) return null;
      return ask('Who scored the most points for ' + nm(t) + ' when they beat ' + nm(A.sideName(s.m, t)) + ' on ' + date(s.m.date) + '?', top.name, shuffle(side, r).slice(0, 3), r, { why: top.name + ' scored ' + top.pts + ' points in a ' + s.m.hs + '–' + s.m.as + ' match.', href: '#/' + g + '/match/' + s.m.id });
    },
    meetings: function (day, r, g) { // how many times have they played?
      var cnt = {}; A.M[g].forEach(function (m) { if (m.date >= day || BIG.indexOf(m.home) < 0 || BIG.indexOf(m.away) < 0) return; var k = [m.home, m.away].sort().join('|'); cnt[k] = (cnt[k] || 0) + 1; });
      var k = pick(Object.keys(cnt).filter(function (x) { return cnt[x] >= 15; }), day + 'meet' + g, function (x) { return x; }); if (!k) return null;
      var n = cnt[k], p = k.split('|'), f = [.6, .78, 1.25, 1.45].map(function (x) { return Math.round(n * x); }).filter(function (v) { return v !== n; });
      return ask('How many ' + (g === 'w' ? 'women’s ' : '') + 'Tests have ' + nm(p[0]) + ' and ' + nm(p[1]) + ' played against each other?', String(n), shuffle(f, r).slice(0, 3).map(String), r, { why: num(n) + ' Tests, up to ' + date(A.local()) + '.', href: '#/' + g + '/h2h/' + p[0] + '/' + p[1] });
    },
    never: function (day, r, g) { // which has never held the shield?
      var T = A.stats(g), held = T.filter(function (x) { return x.reigns; }).map(function (x) { return x.team; }), nope = T.filter(function (x) { return !x.reigns && x.played >= 2; }).map(function (x) { return x.team; });
      var right = pick(nope, day + 'never' + g, function (x) { return x; }); if (!right || held.length < 3) return null;
      return ask('Which of these nations has never held the ' + A.SHIELDS[g].name + '?', nm(right), shuffle(held, r).slice(0, 3).map(nm), r, { why: nm(right) + ' have played ' + A.plural(T.filter(function (x) { return x.team === right; })[0].played, 'shield match', 'shield matches') + ' without winning it.', href: '#/' + g + '/nation/' + right });
    }
  };
  function round(day, seed) {
    // a different mix each day, always with one question on women's rugby
    var r = rng(seed), men = shuffle([['score', 'm'], ['ground', 'm'], ['holder', 'm'], ['firstwin', 'm'], ['scorer', 'm'], ['meetings', 'm'], ['never', 'm']], r), women = shuffle([['score', 'w'], ['holder', 'w'], ['firstwin', 'w'], ['meetings', 'w']], r), plan = [women[0]].concat(men, women.slice(1)), out = [];
    for (var i = 0; i < plan.length && out.length < 5; i++) { var q = KINDS[plan[i][0]](day, r, plan[i][1]); if (q && q.o.length >= 3 && q.a > -1) { q.kind = plan[i][0] + '-' + plan[i][1]; out.push(q); } }
    return shuffle(out, r);
  }
  A.quiz = { round: round }; // for the tests

  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function streak(today) { var days = store('shield-quiz-days') || [], n = 0, d = new Date(today + 'T00:00:00Z'); while (days.indexOf(d.toISOString().slice(0, 10)) > -1) { n++; d.setUTCDate(d.getUTCDate() - 1); } return n; }
  A.page('quiz', 'quiz', function (g, args) {
    var day = A.local(), practice = args[0] === 'practice', seed = practice ? 'p' + Date.now() : day, qs = round(day, seed), key = 'shield-quiz-' + day, got = practice ? [] : store(key) || [], i = got.length;
    function draw() {
      if (i >= qs.length) return done();
      var q = qs[i];
      A.app.innerHTML = '<div class="wrap page quiz"><p class="soft">' + (practice ? 'Practice round' : 'Daily quiz, ' + date(day)) + '. Question ' + (i + 1) + ' of ' + qs.length + '</p><ol class="pips" aria-hidden="true">' + qs.map(function (x, k) { return '<li class="' + (k < got.length ? (got[k] ? 'yes' : 'no') : k === i ? 'now' : '') + '"></li>'; }).join('') + '</ol>' +
        '<h1 class="q">' + esc(q.q) + '</h1><div class="opts" role="group" aria-label="Answers">' + q.o.map(function (o, k) { return '<button type="button" class="opt" data-k="' + k + '">' + esc(o) + '</button>'; }).join('') + '</div><div id="qafter" aria-live="polite"></div></div>';
      A.app.querySelectorAll('.opt').forEach(function (b) { b.onclick = function () { answer(+b.dataset.k); }; });
      A.app.querySelector('.opt').focus({ preventScroll: true });
    }
    function answer(k) {
      var q = qs[i], ok = k === q.a; got.push(ok); if (!practice) store(key, got);
      A.app.querySelectorAll('.opt').forEach(function (b, n) { b.disabled = true; if (n === q.a) b.classList.add('right'); else if (n === k) b.classList.add('wrong'); });
      el('qafter').innerHTML = '<p class="lede"><b>' + (ok ? 'Right.' : 'Not quite.') + '</b> ' + esc(q.why) + ' <a href="' + q.href + '">See it</a></p><button class="btn" type="button" id="qnext">' + (i + 1 < qs.length ? 'Next question' : 'See your score') + '</button>';
      el('qnext').focus(); el('qnext').onclick = function () { i++; draw(); };
    }
    function done() {
      var n = got.filter(Boolean).length, squares = got.map(function (x) { return x ? '🟩' : '🟥'; }).join(''), url = location.href.split('#')[0] + '#/' + g + '/quiz';
      if (!practice) { var days = store('shield-quiz-days') || []; if (days.indexOf(day) < 0) { days.push(day); store('shield-quiz-days', days.slice(-400)); } }
      var text = 'Rugby quiz, ' + date(day) + ': ' + n + '/' + qs.length + ' ' + squares + ' ' + url;
      A.app.innerHTML = '<div class="wrap page quiz"><h1>' + n + ' out of ' + qs.length + '</h1><p class="lede">' + ['Tough one. Tomorrow’s is a new set.', 'One right. Tomorrow’s is a new set.', 'Two right.', 'Three right. Not bad at all.', 'Four right. Very good.', 'Five out of five. Perfect.'][Math.min(n, 5)] + (practice ? '' : ' Your streak: ' + A.plural(streak(day), 'day') + ' in a row.') + '</p><p class="pipsline" aria-label="' + n + ' right">' + squares + '</p>' +
        '<ol class="review">' + qs.map(function (q, k) { return '<li class="' + (got[k] ? 'yes' : 'no') + '"><b>' + esc(q.q) + '</b><br>' + esc(q.o[q.a]) + '. <a href="' + q.href + '">See it</a></li>'; }).join('') + '</ol>' +
        '<p class="cardbtns"><button class="btn" type="button" id="qcopy">Copy your score</button>' + (A.on('cards') && !practice ? '<button class="btn quiet" type="button" id="qcard">Make a card</button>' : '') + '<a class="btn quiet" href="#/' + g + '/quiz/practice">' + (practice ? 'Another practice round' : 'Play a practice round') + '</a></p><p class="soft small" id="qmsg" role="status"></p></div>';
      el('qcopy').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { el('qmsg').textContent = 'Copied: ' + text; }, function () { el('qmsg').textContent = text; }); };
      if (el('qcard')) el('qcard').onclick = function () { A.card.show({ when: day, team: A.H.m.holder, page: 500, mast: 'Rugby quiz', kicker: 'Daily rugby quiz, ' + date(day), big: n + ' out of ' + qs.length, sub: [n === qs.length ? 'Perfect score' : 'Can you beat it?'], squares: got }, 'rugby-quiz-' + day, url); };
    }
    draw();
    return practice ? 'Practice quiz' : 'Daily quiz, ' + date(day);
  }, 'quiz');
})();
