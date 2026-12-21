/* The daily quiz: five questions on Test rugby, the same for everyone on a given day, built from the site's own data.
   Each question shows its evidence (a scoreboard, a date, a player's clues) with one piece hidden, and fills it in once answered. */
(function () {
  'use strict';
  var A = window.ShieldApp, D = A.D, S = A.S, esc = A.esc, nm = A.nm, date = A.date, el = A.el;
  A.feature('quiz', 'Daily quiz', 'Five questions a day on Test rugby, men’s and women’s, with a streak and a score to share.', 'Fun and sharing', 'quiz');
  var BIG = { m: ['ENG', 'IRE', 'SCO', 'WAL', 'FRA', 'ITA', 'NZL', 'AUS', 'RSA', 'ARG'], w: ['ENG', 'IRE', 'SCO', 'WAL', 'FRA', 'ITA', 'NZL', 'AUS', 'CAN', 'USA'] };
  var NOTABLE = /Six Nations|Five Nations|Home Nations|World Cup$|Tri Nations|Rugby Championship|Autumn|Summer|Tour|Nations Championship|Test match|WXV|Pacific Four/, CUP = /World Cup$/;
  var POS = ['', 'prop', 'hooker', 'prop', 'lock', 'lock', 'flanker', 'flanker', 'number 8', 'scrum-half', 'fly-half', 'wing', 'centre', 'centre', 'wing', 'full-back'], UNIT = [0, 1, 1, 1, 2, 2, 3, 3, 3, 4, 5, 6, 7, 7, 6, 6];

  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = hash(seed); return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // the same pick all day for everyone: the item whose hash with the day is lowest
  function pick(list, seed, key) { var best = null, bh = Infinity; list.forEach(function (x) { var h = hash(seed + '|' + key(x)); if (h < bh) { bh = h; best = x; } }); return best; }
  // in the daily quiz, nothing picked in the three weeks before comes back
  function fresh(list, key, name, keyf) {
    if (!/^\d{4}-\d\d-\d\d$/.test(key) || list.length < 40) return pick(list, key + name, keyf);
    var seen = {}, d = new Date(key + 'T00:00:00Z');
    for (var k = 0; k < 21; k++) { d.setUTCDate(d.getUTCDate() - 1); var x = pick(list, d.toISOString().slice(0, 10) + name, keyf); if (x) seen[keyf(x)] = 1; }
    return pick(list.filter(function (x) { return !seen[keyf(x)]; }), key + name, keyf);
  }
  function shuffle(a, r) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function uniq(a) { var s = {}; return a.filter(function (x) { if (s[x]) return false; s[x] = 1; return true; }); }
  function id(m) { return m.id; }
  function year(m) { return +m.date.slice(0, 4); }
  function res(m) { return nm(m.home) + ' ' + m.hs + '–' + m.as + ' ' + nm(m.away); }
  function big(g, t) { return BIG[g].indexOf(t) > -1; }
  function both(g, m) { return big(g, m.home) && big(g, m.away); }
  function loser(m) { return m.win === m.home ? m.away : m.home; }
  function pool(g, before, f) { return A.M[g].filter(function (m) { return m.date < before && f(m); }); }
  function link(g, m) { return '#/' + g + '/match/' + m.id; }
  function spread(years, y, r) { var out = []; shuffle(years, r).forEach(function (v) { if (out.length < 3 && Math.abs(v - y) >= 2 && out.every(function (o) { return Math.abs(o - v) >= 2; })) out.push(v); }); return out; }

  // a World Cup final is the last match of its tournament (where more than one match was played that day, the one marked Final)
  var finals = {};
  function isFinal(m, g) {
    if (!finals[g]) {
      var last = {}, thisYear = A.local().slice(0, 4); finals[g] = {};
      A.M[g].forEach(function (x) { if (!CUP.test(x.comp)) return; var k = x.comp + x.date.slice(0, 4), b = last[k]; if (!b || x.date > b.date) last[k] = { date: x.date, list: [x] }; else if (x.date === b.date) b.list.push(x); });
      Object.keys(last).forEach(function (k) {
        var l = last[k].list, marked = l.filter(function (x) { return /^\s*final\s*$/i.test((D.detail[x.id] || {}).s || ''); });
        if (marked.length === 1) finals[g][marked[0].id] = 1; else if (l.length === 1 && last[k].date.slice(0, 4) < thisYear) finals[g][l[0].id] = 1;
      });
    }
    return !!finals[g][m.id];
  }
  function occasion(m, g, withYear) { // "Rugby World Cup final, Eden Park, Auckland, 1987"
    var st = (D.detail[m.id] || {}).s || '', c = isFinal(m, g) ? m.comp + ' final' : /semi/i.test(st) ? m.comp + ' semi-final' : /quarter/i.test(st) ? m.comp + ' quarter-final' : m.comp;
    return c + (m.venue ? ', ' + m.venue : '') + (withYear ? ', ' + year(m) : '');
  }

  // ---- the evidence each question shows
  function logo(g, t) { var f = A.on('logos') && window.ShieldLogos && ShieldLogos[g] && ShieldLogos[g][t]; return f ? '<span class="qlogo"><img src="' + f + '" alt=""></span>' : '<span class="qlogo none"></span>'; }
  // a scoreboard; hide is 'home', 'away' or 'score' for the blank, lit marks what was just filled in
  function board(m, g, hide, meta, lit) {
    function row(t, pts, side) {
      var blank = hide === side, on = lit === side || lit === 'score';
      return '<div class="sbrow' + (on ? ' lit' : '') + '"' + (blank ? '' : ' style="' + A.vars(t) + '"') + '><span class="sbkit' + (blank ? ' blank' : '') + '"></span>' +
        (blank ? '<span class="qlogo none"></span><span class="sbteam blank">?</span>' : logo(g, t) + '<span class="sbteam">' + esc(nm(t)) + '</span>') +
        '<span class="sbpts' + (hide === 'score' ? ' blank' : '') + '">' + (hide === 'score' ? '?' : pts) + '</span></div>';
    }
    return '<div class="qcard"><div class="sb">' + row(m.home, m.hs, 'home') + row(m.away, m.as, 'away') + '</div><p class="sbmeta">' + meta + '</p></div>';
  }
  function dayCard(at) { var p = at.split('-'); return '<div class="qcard qday"><span class="qm">' + A.MON[+p[1] - 1] + '</span><span class="qd">' + +p[2] + '</span><span class="qy">' + p[0] + '</span></div>'; }
  function clues(t, g, list) { return '<div class="qcard qclues" style="' + A.vars(t) + '"><span class="sbkit"></span>' + logo(g, t) + '<ul>' + list.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></div>'; }

  // right and wrong are values; label turns a value into words, and with team set the options carry each nation's colours and logo
  function ask(q, right, wrong, r, x) {
    var vals = shuffle(uniq([right].concat(wrong)).slice(0, 4), r), label = x.label || String;
    return { q: q, o: vals.map(label), a: vals.indexOf(right), t: x.team ? vals : null, g: x.team || null, why: x.why, href: x.href, card: x.card || '', done: x.done || x.card || '' };
  }

  var KINDS = {
    winner: function (day, key, r, g) { // who won this World Cup match? (the winner is the blank)
      var m = fresh(pool(g, day, function (m) { return m.hs != null && m.win !== 'D' && both(g, m) && CUP.test(m.comp); }), key, 'winner' + g, id);
      if (!m) return null; var t = m.win, other = loser(m), side = t === m.home ? 'home' : 'away', meta = esc(occasion(m, g, true));
      var near = uniq(A.M[g].filter(function (x) { return Math.abs(year(x) - year(m)) <= 4 && (x.home === other || x.away === other); }).map(function (x) { return x.home === other ? x.away : x.home; }).filter(function (c) { return c !== t && big(g, c); }));
      if (near.length < 3) near = near.concat(BIG[g].filter(function (c) { return c !== t && c !== other && near.indexOf(c) < 0; }));
      return ask('Who won this one?', t, shuffle(near, r).slice(0, 3), r, { team: g, label: nm, why: res(m) + ', ' + occasion(m, g, true) + '.', href: link(g, m), card: board(m, g, side, meta), done: board(m, g, null, meta, side) });
    },
    year: function (day, key, r, g) { // when was this? (a World Cup final or a record win; the year is the blank)
      var best = {}; pool(g, day, function (m) { return m.hs != null && m.win !== 'D' && both(g, m); }).forEach(function (m) { var k = m.win + '>' + loser(m), mg = Math.abs(m.hs - m.as); if (!best[k] || mg > best[k].mg) best[k] = { m: m, mg: mg }; });
      var recs = Object.keys(best).map(function (k) { return best[k].m; }).filter(function (m) { return m.date >= '1970'; }), cups = pool(g, day, function (m) { return m.hs != null && isFinal(m, g); });
      var m = fresh(cups.concat(recs), key, 'year' + g, id); if (!m) return null;
      var y = year(m), now = +day.slice(0, 4), fin = isFinal(m, g), wrong, note = fin ? '' : nm(m.win) + '’s biggest win over ' + nm(loser(m));
      if (fin) wrong = spread(cups.map(year).filter(function (v) { return v !== y; }), y, r);
      else wrong = spread(A.M[g].filter(function (x) { return (x.home === m.home && x.away === m.away) || (x.home === m.away && x.away === m.home); }).map(year).filter(function (v) { return v < now && Math.abs(v - y) <= 25; }), y, r);
      if (wrong.length < 3) wrong = wrong.concat(spread([-9, -6, -4, -3, 3, 4, 6, 9].map(function (d) { return y + d; }).filter(function (v) { return v < now && v > 1871 && wrong.indexOf(v) < 0; }), y, r)).slice(0, 3);
      var meta = function (shown) { return (note ? '<b>' + esc(note) + '</b><br>' : '') + esc(occasion(m, g, false)) + ', ' + (shown ? y : '<span class="blank">?</span>'); };
      return ask('When was this?', y, wrong, r, { why: res(m) + ' on ' + date(m.date) + (note ? ', still ' + note + '.' : '.'), href: link(g, m), card: board(m, g, null, meta(false)), done: board(m, g, null, meta(true)) });
    },
    score: function (day, key, r, g) { // what was the score? (the points are the blank)
      var m = fresh(pool(g, day, function (m) { return m.hs != null && both(g, m) && NOTABLE.test(m.comp) && m.date >= (g === 'm' ? '1987' : '1994') && m.hs !== m.as; }), key, 'score' + g, id);
      if (!m) return null; var a = m.hs, b = m.as, real = a + '–' + b, meta = esc(occasion(m, g, true)), w = [[b, a], [a + 3, b], [a, b + 4], [Math.max(0, a - 5), b], [a + 7, b + 3]].map(function (p) { return p[0] + '–' + p[1]; }).filter(function (x) { return x !== real; });
      return ask('What was the score?', real, shuffle(w, r).slice(0, 3), r, { label: function (s) { return nm(m.home) + ' ' + s + ' ' + nm(m.away); }, why: nm(m.win) + ' won by ' + A.plural(Math.abs(a - b), 'point') + '.', href: link(g, m), card: board(m, g, 'score', meta), done: board(m, g, null, meta, 'score') });
    },
    who: function (day, key, r, g) { // who am I? (a player's shield career as clues)
      function shirt(p) { var n = {}, top = 0; p.games.forEach(function (x) { if (x.a.no && !x.a.sub && x.a.no <= 15) { n[x.a.no] = (n[x.a.no] || 0) + 1; if (!top || n[x.a.no] > n[top]) top = x.a.no; } }); return top; }
      var P = A.players(g).list.filter(function (p) { return p.n >= 5 && p.from >= '1970' && p.from < day && big(g, p.team); });
      var p = fresh(P.filter(function (x) { return x.n >= 12; }), key, 'who' + g, function (x) { return x.id; }); if (!p) return null;
      var y0 = +p.from.slice(0, 4), y1 = +p.to.slice(0, 4), no = shirt(p), mates = P.filter(function (x) { return x.team === p.team && x.id !== p.id && Math.abs(+x.from.slice(0, 4) - y0) <= 8; });
      var same = no ? mates.filter(function (x) { return UNIT[shirt(x)] === UNIT[no]; }) : [];
      var wrong = uniq(shuffle(same, r).concat(shuffle(mates, r)).map(function (x) { return x.name; })).filter(function (n) { return n !== p.name; }).slice(0, 3);
      if (wrong.length < 3) return null;
      var c = [nm(p.team) + ', ' + (y0 === y1 ? 'in ' + y0 : y0 + ' to ' + y1)];
      if (no) c.push(p.from >= '1990' ? 'Mostly played ' + POS[no] + ', in the number ' + no + ' shirt' : 'Mostly wore number ' + no);
      c.push(A.plural(p.n, 'shield match', 'shield matches') + ', ' + A.plural(p.w, 'win'));
      if (p.won) c.push('On the side that took the shield ' + (p.won === 1 ? 'once' : p.won === 2 ? 'twice' : p.won + ' times'));
      if (p.cap) c.push('Captain in ' + (p.cap === 1 ? 'one of them' : p.cap + ' of them'));
      c.push(p.pts ? A.plural(p.pts, 'point') + (p.tries ? ', including ' + A.plural(p.tries, 'try', 'tries') : '') : 'No points scored');
      return ask('Who am I?', p.name, wrong, r, { why: p.name + ' played ' + A.plural(p.n, 'shield match', 'shield matches') + ' for ' + nm(p.team) + (y0 === y1 ? ' in ' + y0 : ' from ' + y0 + ' to ' + y1) + '.', href: '#/' + g + '/player/' + p.id, card: clues(p.team, g, c) });
    },
    holder: function (day, key, r, g) { // who held the shield on this day?
      var H = A.H[g], R = H.reigns.filter(function (x) { return S.length(x, day) >= 60 && x.from < day; }), rg = fresh(R, key, 'holder' + g, function (x) { return x.team + x.from; });
      if (!rg) return null; var span = S.length(rg, day), d = new Date(rg.from + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + Math.floor(r() * (span - 1))); var at = d.toISOString().slice(0, 10);
      var near = uniq(H.reigns.filter(function (x) { return Math.abs(+x.from.slice(0, 4) - +at.slice(0, 4)) < 25 && x.team !== rg.team; }).map(function (x) { return x.team; }));
      if (near.length < 3) near = near.concat(uniq(H.reigns.map(function (x) { return x.team; })).filter(function (t) { return t !== rg.team && near.indexOf(t) < 0; }));
      return ask('Who held the ' + A.SHIELDS[g].name + ' on this day?', rg.team, shuffle(near, r).slice(0, 3), r, { team: g, label: nm, why: nm(rg.team) + ' held it from ' + date(rg.from) + (rg.to ? ' to ' + date(rg.to) : ' and still do') + '.', href: '#/' + g + '/date/' + at, card: dayCard(at) });
    },
    scorer: function (day, key, r, g) { // who scored most for the winners of a shield match?
      var c = A.H[g].steps.filter(function (s) { var x = D.detail[s.m.id]; return s.m.date < day && x && x.e && x.l && s.win !== 'D' && s.m.hs != null && s.m.date >= '1995'; }), s = fresh(c, key, 'scorer' + g, function (x) { return x.m.id; }); if (!s) return null;
      var t = s.win, list = A.scorers(s.m, t, 8).filter(function (p) { return p.id !== null; }); if (list.length < 1 || (list[1] && list[1].pts === list[0].pts)) return null;
      var top = list[0], side = (D.detail[s.m.id].l[s.m.home === t ? 0 : 1] || []).filter(function (p) { return p[0] !== top.id && p[2] & 4; }).map(function (p) { return D.players[p[0]][0]; });
      if (side.length < 3) return null;
      return ask('Who scored the most points for ' + nm(t) + '?', top.name, shuffle(side, r).slice(0, 3), r, { why: top.name + ' scored ' + A.plural(top.pts, 'point') + '.', href: link(g, s.m), card: board(s.m, g, null, esc(occasion(s.m, g, true))) });
    },
    never: function (day, key, r, g) { // which has never held it? (the others held it, if only briefly)
      var T = A.stats(g), held = T.filter(function (x) { return x.reigns; }).sort(function (a, b) { return a.days - b.days; }).slice(0, 7).map(function (x) { return x.team; }), nope = T.filter(function (x) { return !x.reigns && x.played >= 2; }).map(function (x) { return x.team; });
      var right = fresh(nope, key, 'never' + g, function (x) { return x; }); if (!right || held.length < 3) return null;
      var played = T.filter(function (x) { return x.team === right; })[0].played;
      return ask('Which of these has never held the ' + A.SHIELDS[g].name + '?', right, shuffle(held, r).slice(0, 3), r, { team: g, label: nm, why: nm(right) + ' have played ' + A.plural(played, 'shield match', 'shield matches') + ' without winning it.', href: '#/' + g + '/nation/' + right });
    }
  };

  function round(day, seed) {
    // a different mix each day: one question on women's rugby, then no kind twice, until there are five
    var r = rng(seed), men = shuffle([['winner', 'm'], ['year', 'm'], ['score', 'm'], ['who', 'm'], ['holder', 'm'], ['scorer', 'm'], ['never', 'm']], r), women = shuffle([['winner', 'w'], ['year', 'w'], ['score', 'w'], ['holder', 'w']], r), out = [], used = {};
    [women[0]].concat(men, women.slice(1)).forEach(function (p) {
      if (out.length >= 5 || used[p[0]]) return; var q = KINDS[p[0]](day, seed, r, p[1]);
      if (q && q.o.length >= 3 && q.a > -1) { q.kind = p[0] + '-' + p[1]; out.push(q); used[p[0]] = 1; }
    });
    return shuffle(out, r);
  }
  A.quiz = { round: round }; // for the tests

  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function streak(today) { var days = store('shield-quiz-days') || [], n = 0, d = new Date(today + 'T00:00:00Z'); while (days.indexOf(d.toISOString().slice(0, 10)) > -1) { n++; d.setUTCDate(d.getUTCDate() - 1); } return n; }
  function pips(got, n, now) { var l = []; for (var k = 0; k < n; k++) l.push('<li class="' + (k < got.length ? (got[k] ? 'hit' : 'miss') : k === now ? 'now' : '') + '">' + (k < got.length ? (got[k] ? '✓' : '✗') : k + 1) + '</li>'); return '<ol class="pips" aria-hidden="true">' + l.join('') + '</ol>'; }

  // keys 1 to 4 answer
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || !A.app.querySelector('.quiz .opts')) return;
    var b = A.app.querySelectorAll('.opt:not(:disabled)')[+e.key - 1]; if (b) { e.preventDefault(); b.click(); }
  });

  A.page('quiz', 'quiz', function (g, args) {
    var day = A.local(), practice = args[0] === 'practice', seed = practice ? 'p' + Date.now() : day, qs = round(day, seed), key = 'shield-quiz-' + day, got = practice ? [] : store(key) || [], i = got.length;
    function title() { return practice ? 'Practice round' : 'Daily quiz, ' + date(day); }
    function opt(q, k) {
      var t = q.t && q.t[k];
      return '<button type="button" class="opt' + (t ? ' team' : '') + '" data-k="' + k + '"' + (t ? ' style="' + A.vars(t) + '"' : '') + '><span class="key" aria-hidden="true">' + (k + 1) + '</span>' + (t ? '<span class="okit"></span>' + logo(q.g, t) : '') + '<span class="otext">' + esc(q.o[k]) + '</span></button>';
    }
    function draw() {
      if (i >= qs.length) return done();
      var q = qs[i];
      A.app.innerHTML = '<div class="wrap page quiz"><div class="qtop"><p class="soft">' + title() + '. Question ' + (i + 1) + ' of ' + qs.length + '</p>' + pips(got, qs.length, i) + '</div>' +
        '<h1 class="q">' + esc(q.q) + '</h1><div id="qshow">' + q.card + '</div><div class="opts" role="group" aria-label="Answers">' + q.o.map(function (o, k) { return opt(q, k); }).join('') + '</div><div id="qafter" aria-live="polite"></div></div>';
      A.app.querySelectorAll('.opt').forEach(function (b) { b.onclick = function () { answer(+b.dataset.k); }; });
      A.app.querySelector('.opt').focus({ preventScroll: true });
    }
    function answer(k) {
      var q = qs[i], ok = k === q.a; got.push(ok); if (!practice) store(key, got);
      A.app.querySelectorAll('.opt').forEach(function (b, n) { b.disabled = true; if (n === q.a) b.classList.add('right'); else if (n === k) b.classList.add('wrong'); });
      if (q.done !== q.card) el('qshow').innerHTML = q.done;
      A.app.querySelector('.pips').outerHTML = pips(got, qs.length, -1);
      el('qafter').innerHTML = '<div class="verdict ' + (ok ? 'hit' : 'miss') + '"><p><b>' + (ok ? 'Right.' : 'Not this time: it was ' + esc(q.o[q.a]) + '.') + '</b> ' + esc(q.why) + ' <a href="' + q.href + '">See it</a></p><button class="btn" type="button" id="qnext">' + (i + 1 < qs.length ? 'Next question' : 'See your score') + '</button></div>';
      el('qnext').focus(); el('qnext').onclick = function () { i++; draw(); };
    }
    function done() {
      var n = got.filter(Boolean).length, squares = got.map(function (x) { return x ? '🟩' : '🟥'; }).join(''), url = location.href.split('#')[0] + '#/' + g + '/quiz';
      if (!practice) { var days = store('shield-quiz-days') || []; if (days.indexOf(day) < 0) { days.push(day); store('shield-quiz-days', days.slice(-400)); } }
      var text = 'Rugby quiz, ' + date(day) + ': ' + n + '/' + qs.length + ' ' + squares + ' ' + url;
      A.app.innerHTML = '<div class="wrap page quiz"><div class="qtop"><p class="soft">' + title() + '</p>' + pips(got, qs.length, -1) + '</div><h1>' + n + ' out of ' + qs.length + '</h1><p class="lede">' + ['A tough day. Tomorrow brings five new questions.', 'One right. Tomorrow brings five new questions.', 'Two right.', 'Three right. Not bad at all.', 'Four right. Very good.', 'Five out of five. Perfect.'][Math.min(n, 5)] + (practice ? '' : ' Your streak: ' + A.plural(streak(day), 'day') + ' in a row.') + '</p>' +
        '<ol class="review">' + qs.map(function (q, k) { return '<li class="' + (got[k] ? 'hit' : 'miss') + '"><span class="qmark">' + (got[k] ? '✓<span class="sr"> Right</span>' : '✗<span class="sr"> Wrong</span>') + '</span><div><b>' + esc(q.q) + '</b> ' + esc(q.o[q.a]) + '. <a href="' + q.href + '">See it</a><p class="soft small">' + esc(q.why) + '</p></div></li>'; }).join('') + '</ol>' +
        '<p class="cardbtns"><button class="btn" type="button" id="qcopy">Copy your score</button>' + (A.on('cards') && !practice ? '<button class="btn quiet" type="button" id="qcard">Make a card</button>' : '') + '<a class="btn quiet" href="#/' + g + '/quiz/practice">' + (practice ? 'Another practice round' : 'Play a practice round') + '</a></p><p class="soft small" id="qmsg" role="status"></p></div>';
      el('qcopy').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { el('qmsg').textContent = 'Copied: ' + text; }, function () { el('qmsg').textContent = text; }); };
      if (el('qcard')) el('qcard').onclick = function () { A.card.show({ when: day, team: A.H.m.holder, page: 500, mast: 'Rugby quiz', kicker: 'Daily rugby quiz, ' + date(day), big: n + ' out of ' + qs.length, sub: [n === qs.length ? 'Perfect score' : 'Can you beat it?'], squares: got }, 'rugby-quiz-' + day, url); };
    }
    draw();
    return practice ? 'Practice quiz' : 'Daily quiz, ' + date(day);
  }, 'quiz');
})();
