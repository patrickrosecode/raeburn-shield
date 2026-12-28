(function () {
  'use strict';
  var D = window.SHIELD_DATA, S = window.Shield, Q = window.ShieldSearch;
  var SHIELDS = { m: { name: 'Raeburn Shield', who: 'Men' }, w: { name: 'Utrecht Shield', who: 'Women' } };
  var KIT = { // jersey, trim
    ENG: ['#f3f3f0', '#c8102e'], IRE: ['#00714b', '#ffffff'], SCO: ['#0b1f4b', '#ffffff'], WAL: ['#c4122f', '#ffffff'], FRA: ['#1f3fa6', '#e8112d'], ITA: ['#1b6ac9', '#ffffff'],
    NZL: ['#101214', '#ffffff'], AUS: ['#f7b500', '#0b6b3a'], RSA: ['#0b5133', '#f2b61c'], ARG: ['#8fc3ea', '#ffffff'], JPN: ['#e06a78', '#ffffff'], SAM: ['#2450b5', '#ffffff'], ROU: ['#f5d000', '#1d3c8b'],
    FIJ: ['#ffffff', '#101214'], TGA: ['#a80f24', '#ffffff'], CAN: ['#d4152c', '#ffffff'], USA: ['#1b2a57', '#b22234'], NED: ['#f26a1b', '#ffffff'], GBR: ['#23356e', '#c8102e'], ESP: ['#b8141f', '#f5c400'],
    GEO: ['#8c1527', '#ffffff'], URU: ['#79b4df', '#101214'], NAM: ['#14408c', '#d4152c'], POR: ['#9c1c2b', '#0b6b3a'], KOR: ['#d8dde6', '#b22234'], RUS: ['#b5202e', '#1d3c8b'], GER: ['#222222', '#e0b000'], KAZ: ['#2fa7b8', '#f5d000'], SWE: ['#f2c800', '#1b5fa8']
  };
  var store = 'shield-added-results', M = {}, H = {}, F = {}, STEP = {}, PLAYERS = {}, added = [], playing = null;
  var app = el('app'), tip = el('tip');

  // ---------- small helpers
  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nm(c) { return D.teams[c] || c; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function local() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function num(n) { return n.toLocaleString('en-GB'); }
  function plural(n, one, many) { return num(n) + ' ' + (n === 1 ? one : many || one + 's'); }
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function date(d, style) {
    var p = d.split('-'), t = +p[2] + ' ' + (style === 'short' ? MON[p[1] - 1].slice(0, 3) : MON[p[1] - 1]) + ' ' + p[0];
    return style === 'full' ? WD[new Date(d + 'T00:00:00Z').getUTCDay()] + ' ' + t : t;
  }
  function span(a, b) { // calendar years and days between two dates
    var n = S.days(a, b); if (n < 365) return plural(n, 'day');
    var y = b.slice(0, 4) - a.slice(0, 4), an = (+a.slice(0, 4) + y) + a.slice(4); if (an > b) { y--; an = (+a.slice(0, 4) + y) + a.slice(4); }
    var left = S.days(an.slice(5) === '02-29' ? an.slice(0, 5) + '03-01' : an, b); return plural(y, 'year') + (left > 0 ? ', ' + plural(left, 'day') : '');
  }
  function kit(c) { return KIT[c] || ['#8b949a', '#ffffff']; }
  function lum(h) { var v = [1, 3, 5].map(function (i) { var x = parseInt(h.substr(i, 2), 16) / 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }
  function ink(c) { var l = lum(kit(c)[0]); return 1.05 / (l + .05) >= (l + .05) / (.0086 + .05) ? '#ffffff' : '#15191c'; }
  // pale kits get a trim-coloured edge on the light page, and dark kits on the dark one, so no bar disappears
  function vars(c) { var k = kit(c), l = lum(k[0]), soft = 'var(--edge)'; return '--a:' + k[0] + ';--b:' + k[1] + ';--i:' + ink(c) + ';--el:' + (l > .75 ? k[1] : soft) + ';--ed:' + (l < .05 ? k[1] : soft); }
  function sw(c) { return '<span class="sw" style="' + vars(c) + '"></span>'; }
  // the union's emblem on a white disc, if the logos are switched on and we have one; size s (table rows) or l (page headings)
  function emblem(c, g, size) { var f = on('logos') && window.ShieldLogos && ShieldLogos[g] && ShieldLogos[g][c]; return f ? '<span class="emblem ' + (size || 's') + '"><img src="' + f + '" alt=""></span>' : ''; }
  function team(c, g, plain) { return '<span class="team">' + sw(c) + (plain ? esc(nm(c)) : '<a href="#/' + g + '/nation/' + c + '">' + esc(nm(c)) + '</a>') + '</span>'; }
  function opts(list, sel, first) { return (first ? '<option value="">' + first + '</option>' : '') + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === sel ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  function now(g) { var t = local(), h = H[g].steps, l = h.length ? h[h.length - 1].m.date : t; return l > t ? l : t; }
  function start(g) { return D.start[g][0]; }
  function norm(x) { var w = x.hs > x.as ? x.home : x.as > x.hs ? x.away : 'D'; return { id: x.g + '-' + x.date + '-' + x.home + '-' + x.away, date: x.date, g: x.g, home: x.home, away: x.away, hs: x.hs, as: x.as, win: w, venue: x.venue || '', comp: x.comp || 'Test match', added: true }; }

  // ---------- state: published results plus anything added on the admin page
  function load() { try { added = JSON.parse(localStorage.getItem(store) || '[]'); } catch (e) { added = []; } if (!Array.isArray(added)) added = []; }
  function save() { try { localStorage.setItem(store, JSON.stringify(added)); } catch (e) { /* private window: results last until the tab closes */ } rebuild(); }
  function rebuild() {
    var by = {}; S.unpack(D).forEach(function (m) { by[m.id] = m; });
    added.forEach(function (x) { var m = norm(x); by[m.id] = m; });
    ['m', 'w'].forEach(function (g) {
      M[g] = Object.keys(by).map(function (k) { return by[k]; }).filter(function (m) { return m.g === g; }).sort(S.byDate);
      H[g] = S.run(M[g], D.start[g]); STEP[g] = {}; H[g].steps.forEach(function (s) { STEP[g][s.m.id] = s; }); PLAYERS[g] = null;
      F[g] = D.fixtures.filter(function (f) { return f[1] === g && !by[g + '-' + f[0] + '-' + f[2] + '-' + f[3]]; }).map(function (f) { return { date: f[0], g: g, home: f[2], away: f[3], venue: D.venues[f[4]], comp: D.comps[f[5]], kick: f[6] || '', id: g + '-' + f[0] + '-' + f[2] + '-' + f[3] }; }).sort(S.byDate);
    });
    var n = el('notice'); n.hidden = !added.length;
    n.innerHTML = '<div class="wrap"><span>Showing ' + plural(added.length, 'result') + ' you added in this browser.</span><a href="#/' + cur.g + '/admin">Review</a><button type="button" id="undo">Remove ' + (added.length === 1 ? 'it' : 'them') + '</button></div>';
    if (added.length) el('undo').onclick = function () { added = []; save(); route(); };
  }

  // ---------- players: only people confirmed as having taken the field
  function worth(d, kind) { return kind === 0 ? (d < '1971-09-01' ? 3 : d < '1992-07-01' ? 4 : 5) : kind === 1 ? 2 : kind === 2 ? 3 : d < '1948-09-01' ? 4 : 3; }
  function players(g) {
    if (PLAYERS[g]) return PLAYERS[g];
    var by = {}, gaps = {};
    H[g].steps.forEach(function (s) {
      var x = D.detail[s.m.id] || {};
      [s.m.home, s.m.away].forEach(function (t, i) {
        var seen = {}, res = s.after === t ? (s.before === t ? 'def' : 'won') : (s.before === t ? 'lost' : 'fail');
        ((x.l || [])[i] || []).forEach(function (r) { if (r[2] & 4) seen[r[0]] = { no: r[1], cap: !!(r[2] & 1), sub: !!(r[2] & 2) }; });
        if (!((x.l || [])[i] || []).length) (gaps[t] = gaps[t] || []).push(s.m.date);
        ((x.e || [])[i] || []).forEach(function (r) {
          if (typeof r[0] !== 'number') return;
          var p = seen[r[0]] = seen[r[0]] || { no: null }; p.k = p.k || [0, 0, 0, 0]; p.k[r[1]] += r[2];
        });
        Object.keys(seen).forEach(function (id) {
          var p = by[id] = by[id] || { id: +id, name: D.players[id][0], team: t, games: [], n: 0, st: 0, won: 0, def: 0, lost: 0, fail: 0, w: 0, d: 0, l: 0, cap: 0, tries: 0, con: 0, pen: 0, drop: 0, pts: 0 }, a = seen[id], k = a.k || [0, 0, 0, 0];
          var pts = k.reduce(function (z, c, j) { return z + c * worth(s.m.date, j); }, 0);
          p.games.push({ s: s, a: a, res: res, k: k, tries: k[0], pts: pts }); p.n++; p[res]++; p[s.win === 'D' ? 'd' : s.win === t ? 'w' : 'l']++; p.tries += k[0]; p.con += k[1]; p.pen += k[2]; p.drop += k[3]; p.pts += pts; if (a.cap) p.cap++; if (a.no && !a.sub) p.st++;
        });
      });
    });
    var list = Object.keys(by).map(function (k) { return by[k]; });
    list.forEach(function (p) { p.from = p.games[0].s.m.date; p.to = p.games[p.games.length - 1].s.m.date; p.unknown = (gaps[p.team] || []).filter(function (d) { return d > p.from && d < p.to; }).length - p.games.filter(function (x) { return x.a.no === null && x.s.m.date > p.from && x.s.m.date < p.to; }).length; });
    return (PLAYERS[g] = { list: list, by: by });
  }

  // ---------- shared pieces
  function scoreOf(m) { return m.hs == null ? (m.win === 'D' ? 'Drawn' : 'Pre-points') : m.hs + '–' + m.as; }
  function outcome(s, g) {
    if (!s) return '<span class="soft">Not a shield match</span>';
    if (!s.before) return '<span class="took">' + esc(nm(s.after)) + ' became first holders</span>';
    if (s.before !== s.after) return '<span class="took">' + esc(nm(s.after)) + ' took it</span>';
    return esc(nm(s.after)) + ' kept it' + (s.win === 'D' ? ' with a draw' : '');
  }
  function row(m, g) {
    var h = m.win === m.home, a = m.win === m.away;
    return '<tr><td class="date">' + date(m.date, 'short') + '</td><td><a href="#/' + g + '/match/' + m.id + '">' + (h ? '<b>' : '') + esc(nm(m.home)) + (h ? '</b>' : '') + ' v ' + (a ? '<b>' : '') + esc(nm(m.away)) + (a ? '</b>' : '') + '</a></td><td class="score">' + scoreOf(m) + '</td><td>' + outcome(STEP[g][m.id], g) + '</td><td class="place soft">' + esc(m.comp) + (m.venue ? ', ' + (on('grounds') && m.v != null && pages.ground ? '<a href="#/' + g + '/ground/' + m.v + '">' + esc(m.venue) + '</a>' : esc(m.venue)) : '') + '</td></tr>';
  }
  function table(list, g, box, cap) { // newest first, in pages
    cap = cap || 25;
    box.innerHTML = list.length ? '<div class="scroll"><table class="games"><thead><tr><th>Date</th><th>Match</th><th>Score</th><th>The shield</th><th>Competition and ground</th></tr></thead><tbody>' + list.slice(0, cap).map(function (m) { return row(m, g); }).join('') + '</tbody></table></div>' + (list.length > cap ? '<p class="more"><button class="btn quiet" type="button">Show ' + Math.min(100, list.length - cap) + ' more of ' + num(list.length - cap) + '</button></p>' : '') : '<p class="soft">No matches fit that.</p>';
    var b = box.querySelector('.more button'); if (b) b.onclick = function () { table(list, g, box, cap + 100); };
  }
  function story(r, g) { // how a reign began
    if (!r) return '';
    if (r.inherited) return 'Passed to England when Great Britain’s women’s team disbanded.';
    var m = r.won, w = m.win === m.home, s = m.hs == null ? '' : ' <span class="nb">' + Math.max(m.hs, m.as) + '–' + Math.min(m.hs, m.as) + '</span>';
    return 'Won by beating <a href="#/' + g + '/match/' + m.id + '">' + esc(nm(r.beat)) + s + '</a> on ' + date(m.date) + (m.venue ? ' at ' + esc(m.venue) : '') + '.';
  }
  function totals(hist, g) {
    var t = {}, n = now(g);
    hist.reigns.forEach(function (r) { var x = t[r.team] = t[r.team] || { team: r.team, reigns: 0, days: 0, defences: 0, longest: null }; x.reigns++; x.defences += r.defences; var d = S.length(r, n); x.days += d; if (!x.longest || d > S.length(x.longest, n)) x.longest = r; });
    return Object.keys(t).map(function (k) { return t[k]; }).sort(function (a, b) { return b.days - a.days; });
  }
  function lanes(g) {
    var a = start(g), b = now(g), all = S.days(a, b), step = g === 'm' ? 20 : 10, ax = '';
    function x(d) { return S.days(a, d) / all * 100; }
    for (var y = Math.ceil(a.slice(0, 4) / step) * step; y <= +b.slice(0, 4); y += step) ax += '<span style="left:' + x(y + '-01-01').toFixed(2) + '%">' + y + '</span>';
    return '<div class="lanes" id="lanes">' + totals(H[g], g).map(function (t) {
      return '<div class="lane"><span>' + team(t.team, g) + '</span><div class="track">' + H[g].reigns.map(function (r, i) {
        return r.team !== t.team ? '' : '<i style="' + vars(r.team) + ';left:' + x(r.from).toFixed(3) + '%;width:' + (x(r.to || b) - x(r.from)).toFixed(3) + '%" data-r="' + i + '"></i>';
      }).join('') + '</div><span class="tot">' + plural(t.reigns, 'reign') + ', ' + (t.days < 365 ? plural(t.days, 'day') : plural(Math.round(t.days / 365.25 * 10) / 10, 'year')) + '</span></div>';
    }).join('') + '<div class="axis">' + ax + '</div><div class="mark" id="mark" style="--x:1"></div></div>';
  }
  function showTip(e, html) { tip.innerHTML = html; tip.hidden = false; var w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX - w / 2)) + 'px'; tip.style.top = (e.clientY - h - 16 < 4 ? e.clientY + 20 : e.clientY - h - 16) + 'px'; }
  function reignTip(r, g) { return '<strong>' + esc(nm(r.team)) + '</strong><br>' + date(r.from) + ' to ' + (r.to ? date(r.to) : 'now') + '<br>' + span(r.from, r.to || now(g)) + ', ' + plural(r.defences, 'defence'); }

  // ---------- the look of each period. With the switch on, the page is dressed for the date being shown.
  var LOOK = window.ShieldLooks, lookOf = LOOK.at; // the list of looks and their dates is in looks.js
  var period = false; try { period = localStorage.getItem('shield-period') === 'on'; } catch (e) { /* fine without */ } // the modern look unless the reader turns the period looks on
  function look(d) { return period && d ? lookOf(d)[1] : 'n'; }
  function dress(d) { var e = look(d); if (document.documentElement.dataset.era !== e) document.documentElement.dataset.era = e; }
  function periodSwitch(d) { return '<label class="check"><input type="checkbox" role="switch" class="period"' + (period ? ' checked' : '') + '><span>Change the look with the date' + (period && d && lookOf(d)[1] !== 'n' ? ' (now: ' + lookOf(d)[2] + ')' : '') + '</span></label>'; }
  document.addEventListener('change', function (e) { if (!e.target.classList.contains('period')) return; period = e.target.checked; try { localStorage.setItem('shield-period', period ? 'on' : 'off'); } catch (x) { /* fine without */ } if (cur.redress) cur.redress(); });

  // ---------- pages
  var pages = {};
  function stop() { if (playing) { clearTimeout(playing.t); playing = null; var b = el('play'); if (b) b.textContent = 'Play every reign'; } }
  function scorers(m, t, n) { // [{id|null, name, pts, tries}] for one side, best first
    var x = D.detail[m.id] || {}, i = m.home === t ? 0 : 1, by = {};
    ((x.e || [])[i] || []).forEach(function (r) { var p = by[r[0]] = by[r[0]] || { id: typeof r[0] === 'number' ? r[0] : null, name: typeof r[0] === 'number' ? D.players[r[0]][0] : r[0], pts: 0, tries: 0 }; p.pts += worth(m.date, r[1]) * r[2]; if (!r[1]) p.tries += r[2]; });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.pts - a.pts || b.tries - a.tries; }).slice(0, n || 99);
  }
  function press(s, g) { // the last result, for the sports paper's stop press box
    var m = s.m; return '<b>Stop press</b><span>' + (m.hs == null ? esc(nm(m.home)) + ' v ' + esc(nm(m.away)) : esc(nm(m.home)) + ' ' + m.hs + ', ' + esc(nm(m.away)) + ' ' + m.as) + ' (' + date(m.date) + '). ' + outcome(s, g) + '.</span>';
  }
  function matchCard(s, g) {
    var m = s.m, has = (D.detail[m.id] || {}).l;
    function side(t) {
      var l = scorers(m, t, 4), sc = t === m.home ? m.hs : m.as;
      return '<div style="' + vars(t) + '"><div class="n"><a href="#/' + g + '/nation/' + t + '">' + esc(nm(t)) + '</a></div><div class="v">' + (sc == null ? (m.win === t ? 'Won' : m.win === 'D' ? 'Drew' : 'Lost') : sc) + '</div><ul>' + l.map(function (p) { return '<li>' + (p.id === null ? esc(p.name) : '<a href="#/' + g + '/player/' + p.id + '">' + esc(p.name) + '</a>') + ' ' + p.pts + '</li>'; }).join('') + '</ul></div>';
    }
    return '<div class="versus card">' + side(m.home) + '<div class="mid"><strong>' + outcome(s, g) + '</strong><span class="soft">' + date(m.date) + '</span><span class="soft">' + esc(m.comp) + '</span><a class="btn" href="#/' + g + '/match/' + m.id + '">' + (has ? 'Line-ups and player stats' : 'Match details') + '</a></div>' + side(m.away) + '</div>';
  }
  // the holder's next match, at the visitor's own time when the match box gives the kick-off and its offset from UTC
  function kickoff(f) {
    var m = /^(\d\d:\d\d)([+-]\d\d:\d\d)?$/.exec(f.kick || ''); if (!m) return null;
    if (!m[2]) return { local: m[1] };
    var t = new Date(f.date + 'T' + m[1] + ':00' + m[2]), z = ''; if (isNaN(t)) return null;
    try { z = (new Intl.DateTimeFormat('en-GB', { timeZoneName: 'short' }).formatToParts(t).filter(function (p) { return p.type === 'timeZoneName'; })[0] || {}).value || ''; } catch (e) { z = ''; }
    return { at: t, time: pad(t.getHours()) + ':' + pad(t.getMinutes()), zone: z, day: t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()) };
  }
  function nextUp(g, nx, holder) {
    if (!nx) return '<div class="nextup"><div class="wrap"><span class="nl">Next defence</span><span class="nm">Not arranged yet</span><span class="nw">' + esc(nm(holder)) + ' keep the shield until their next Test</span></div></div>';
    var k = kickoff(nx), day = k && k.day || nx.date, left = S.days(local(), day), mins = k && k.at ? Math.round((k.at - Date.now()) / 60000) : null;
    var when = date(day, 'full') + (k ? ', ' + (k.at ? k.time + (k.zone ? ' ' + k.zone : '') : k.local + ' local time') : '');
    var count = mins !== null && mins <= 0 ? (mins > -120 ? 'Under way' : 'Result to come') : mins !== null && mins < 60 ? 'Kick-off in ' + plural(mins, 'minute') : mins !== null && mins < 1440 ? 'Kick-off in ' + plural(Math.round(mins / 60), 'hour') : left <= 0 ? 'Today' : left === 1 ? 'Tomorrow' : 'In ' + num(left) + ' days';
    return '<div class="nextup"><div class="wrap"><span class="nl">Next defence</span><a class="nm" href="#/' + g + '/h2h/' + nx.home + '/' + nx.away + '">' + esc(nm(nx.home)) + ' v ' + esc(nm(nx.away)) + '</a><span class="nw">' + when + (nx.venue ? '<span class="nv">, ' + esc(nx.venue) + '</span>' : '') + '</span><span class="nc">' + count + '</span></div></div>';
  }
  pages[''] = pages.date = function (g, args) {
    var first = start(g), last = now(g), y0 = +first.slice(0, 4), want = /^\d{4}-\d\d-\d\d$/.test(args[0] || '') ? args[0] : last, hist = H[g], steps = hist.steps;
    var long = hist.reigns.slice().sort(function (a, b) { return S.length(b, last) - S.length(a, last); })[0], most = hist.reigns.slice().sort(function (a, b) { return b.defences - a.defences; })[0];
    var nx = F[g].filter(function (f) { return f.home === hist.holder || f.away === hist.holder; })[0], days = nx && S.days(local(), nx.date), opp = nx && (nx.home === hist.holder ? nx.away : nx.home);
    app.innerHTML = nextUp(g, nx, hist.holder) + '<div class="hero" id="hero"><div class="flood" id="flood"></div><div class="wrap"><div class="say"><p class="when" id="when"></p><h1 class="who" id="who"></h1><p class="how" id="how"></p><p class="since" id="since"></p><p class="press" id="press"></p></div>' +
      '<div class="dialbox">' + LOOK.around + '<div id="dial"></div><p class="hint">Twist or scroll the outer ring for years, the inner ring for months, and the centre for days.</p></div>' +
      '<div class="controls"><button class="btn" type="button" id="prev">Previous holder</button><button class="btn" type="button" id="nextr">Next holder</button><button class="btn" type="button" id="today">Back to today</button></div></div><p class="sr" aria-live="polite" id="live"></p></div>' +
      '<div class="heroextra"><div class="wrap"><div class="tools"><button class="btn quiet" type="button" id="play">Play every reign</button><label class="born">Who held it the day you were born?<input class="field" type="date" id="born" min="' + first + '" max="' + last + '"></label><span id="pswitch"></span></div></div></div>' +
      '<div class="wrap"><section><div class="head"><h2 id="lasth">Latest shield match</h2><span class="soft" id="lastn"></span></div><div id="last"></div></section>' +
      '<section><div class="head"><h2>Every holder since ' + y0 + '</h2><span class="soft">Pick a bar to go to that reign</span></div>' + lanes(g) + '</section>' +
      '<section class="two"><div><h2>Next on the line</h2>' + (nx ? '<p class="lede" style="margin-top:12px">If ' + esc(nm(opp)) + ' beat ' + esc(nm(hist.holder)) + ' on ' + date(nx.date) + ', they take the shield. A win or a draw keeps it with ' + esc(nm(hist.holder)) + '.</p><p><a href="#/' + g + '/next">How soon could your team win it?</a></p>' : '<p class="lede" style="margin-top:12px">No fixture is listed yet for ' + esc(nm(hist.holder)) + '.</p>') + '</div>' +
      '<div><h2>Records</h2><dl class="figs"><div><dt>Longest reign: ' + esc(nm(long.team)) + ', from ' + long.from.slice(0, 4) + '</dt><dd>' + span(long.from, long.to || last) + '</dd></div><div><dt>Most defences in a row: ' + esc(nm(most.team)) + ', from ' + most.from.slice(0, 4) + '</dt><dd>' + most.defences + '</dd></div></dl><p><a href="#/' + g + '/reigns">See all ' + hist.reigns.length + ' reigns in a table</a></p></div></section></div>';
    var root = el('hero'), flood = el('flood'), worn = null, wornAt = 0, waiting = 0, lastStep = null, shownSwitch = '';
    function wear(c, d) { // the holder's colour spreads out from the shield. Colour and look together change at most about three times a second
      clearTimeout(waiting); var e = look(d); if (c === worn && e === document.documentElement.dataset.era) return;
      var t = performance.now(), gap = 360 - (t - wornAt); if (worn && gap > 0) { waiting = setTimeout(function () { if (el('hero') === root) wear(c, d); }, gap); return; }
      wornAt = t; if (e !== document.documentElement.dataset.era) { dress(d); if (dial) dial.fit(); } if (c === worn) return;
      var k = kit(c), was = worn; worn = c;
      root.style.setProperty('--jersey-ink', ink(c)); root.style.setProperty('--jersey-2', k[1]);
      function commit() { root.style.setProperty('--jersey', k[0]); flood.style.opacity = 0; }
      if (!was || matchMedia('(prefers-reduced-motion: reduce)').matches || !flood.animate || getComputedStyle(flood).display === 'none') return commit();
      var b = el('dial').getBoundingClientRect(), h = root.getBoundingClientRect(), at = (b.left + b.width / 2 - h.left) + 'px ' + (b.top + b.height / 2 - h.top) + 'px';
      flood.getAnimations().forEach(function (x) { x.cancel(); }); flood.style.background = k[0]; flood.style.opacity = 1;
      var an = flood.animate([{ clipPath: 'circle(' + b.width * .4 + 'px at ' + at + ')' }, { clipPath: 'circle(' + Math.hypot(h.width, h.height) + 'px at ' + at + ')' }], { duration: 340, easing: 'ease-out' }); an.onfinish = function () { if (worn === c) commit(); };
    }
    // one name size for the whole of a look, fitted to the longest name that held the shield in it, so the name doesn't grow and shrink as the holder changes
    var fits = {};
    function fitFor(d) {
      var e = look(d), key = e + period; if (fits[key]) return fits[key];
      var lo = '0000', hi = '9999', n = 1, len = 1;
      if (period) LOOK.list.forEach(function (l, i) { if (l[1] === e) { hi = l[0]; lo = i ? LOOK.list[i - 1][0] : '0000'; } });
      hist.reigns.forEach(function (r) { if (r.from < hi && (r.to || '9999') >= lo) { var t = nm(r.team); len = Math.max(len, t.length); t.split(' ').forEach(function (w) { n = Math.max(n, w.length); }); } });
      return (fits[key] = { n: n, len: len });
    }
    function stepAt(d) { var lo = 0, hi = steps.length - 1, hit = 0; while (lo <= hi) { var mid = (lo + hi) >> 1; if (steps[mid].m.date <= d) { hit = mid; lo = mid + 1; } else hi = mid - 1; } return steps[hit]; }
    function paint(d, settled) {
      var r = S.at(hist, d), c = r.team, today = d === last; wear(c, d);
      el('when').innerHTML = '<span class="pg">P' + (100 + r.n) + '</span> <span class="no"><i>No. </i>' + r.n + '</span> ' + (!today ? '' : last === local() ? 'Today, ' : 'After the result you added, ') + date(d, 'full'); el('who').textContent = nm(c); var f = fitFor(d); el('who').style.setProperty('--n', f.n); el('who').style.setProperty('--len', f.len);
      el('how').innerHTML = (today ? 'hold' : 'held') + ' the ' + SHIELDS[g].name + '. ' + story(r, g);
      var left = hist.reigns.length - r.n, seen = {}; hist.reigns.slice(r.n - 1).forEach(function (z) { seen[z.team] = 1; });
      el('since').textContent = 'Day ' + num(S.days(r.from, d) + 1) + ' of reign ' + r.n + '. ' + (today ? '' : left ? 'Since then it has changed hands ' + plural(left, 'time') + ' and ' + plural(Object.keys(seen).length, 'nation has', 'nations have') + ' held it.' : 'They still hold it.');
      el('mark').style.setProperty('--x', S.days(first, d) / S.days(first, last));
      el('prev').disabled = r.n === 1; el('nextr').hidden = r.n === hist.reigns.length; el('today').hidden = today;
      var s = stepAt(d); if (s !== lastStep) { lastStep = s; el('last').innerHTML = matchCard(s, g); el('press').innerHTML = press(s, g); el('lasth').textContent = s === steps[steps.length - 1] ? 'Latest shield match' : 'Last shield match before this date'; }
      var sw = periodSwitch(d); if (sw !== shownSwitch) { shownSwitch = sw; el('pswitch').innerHTML = sw; }
      if (settled && !playing) { el('live').textContent = date(d) + ': ' + nm(c) + ' held the shield.'; history.replaceState(null, '', today ? '#/' + g : '#/' + g + '/date/' + d); }
    }
    var dial = window.ShieldDial(el('dial'), { women: g === 'w', title: 'The ' + SHIELDS[g].name + ', lineal champions since ' + y0, first: first, last: last, reigns: hist.reigns, kit: kit, ink: ink, name: nm, logo: function (t) { return on('logos') && window.ShieldLogos && ShieldLogos[g][t] || ''; }, change: paint, holder: function (d) { var r = S.at(hist, d); return { team: r.team, day: 'day ' + num(S.days(r.from, d) + 1) }; } });
    cur.dial = dial; cur.redress = function () { wornAt = 0; paint(dial.get(), true); };
    function go(d) { stop(); dial.set(d); }
    dial.set(want < first ? first : want > last ? last : want, true);
    el('dial').addEventListener('grab', stop);
    el('today').onclick = function () { go(last); };
    el('prev').onclick = function () { var r = S.at(hist, dial.get()); if (r.n > 1) go(hist.reigns[r.n - 2].from); };
    el('nextr').onclick = function () { var r = S.at(hist, dial.get()); if (r.n < hist.reigns.length) go(hist.reigns[r.n].from); };
    el('born').onchange = function () { if (this.value) go(this.value); };
    el('play').onclick = function () { // one reign at a time; kept under three colour changes a second
      if (playing) return stop(); var n = S.at(hist, dial.get()).n; if (n === hist.reigns.length) n = 0; playing = {}; this.textContent = 'Pause';
      (function tick() { if (!el('dial') || !playing) return; if (n >= hist.reigns.length) { dial.set(last); return stop(); } dial.set(hist.reigns[n++].from); playing.t = setTimeout(tick, 420); })();
    };
    el('lanes').onclick = function (e) { var r = e.target.dataset.r; if (r != null) { go(hist.reigns[r].from); scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } };
    return SHIELDS[g].name + ': who holds it, and who held it on any day since ' + y0;
  };

  // other scripts' pages a search can lead to: { rx (tested on the folded text), path(g, q), title, about, feat },
  // or { list(folded text, q, g) giving [{ path, title, about }], feat }: those are offered below the players
  var FINDS = [];
  function finds(text, q, g) {
    var t = Q.fold(text), out = [];
    FINDS.forEach(function (f) {
      if (!on(f.feat)) return;
      (f.list ? f.list(t, q, g) : f.rx.test(t) ? [{ path: f.path(g, q), title: f.title, about: f.about }] : []).forEach(function (h) { out.push({ href: '#/' + g + '/' + h.path, title: h.title, about: h.about, low: !!f.list }); });
    });
    return out;
  }
  pages.search = function (g, args) {
    var text = args.join('/'), q = Q.parse(text, D.teams, local()), words = q.rest ? q.rest.split(' ') : [], notes = [], html = '', fx = finds(text, q, g);
    fx.forEach(function (f) { html += '<div class="answer" style="--a:var(--soft)"><div class="big"><a href="' + f.href + '">' + esc(f.title) + '</a></div><p>' + esc(f.about) + '</p></div>'; });
    el('q').value = text;
    var ps = words.length ? players(g).list.filter(function (p) { return Q.nameHit(words, p.name) && (!q.nations.length || q.nations.indexOf(p.team) > -1); }).sort(function (a, b) { return b.n - a.n; }) : [];
    var inVenue = words.length ? M[g].some(function (m) { return Q.venueHit(words, m.venue); }) : false, scope = args.all ? 'all' : 'shield';
    var hit = function (m) {
      if (q.nations[0] && m.home !== q.nations[0] && m.away !== q.nations[0]) return false;
      if (q.nations[1] && m.home !== q.nations[1] && m.away !== q.nations[1]) return false;
      if (q.from && (m.date < q.from || m.date > q.to)) return false;
      if (q.comp && !q.comp.test(m.comp)) return false;
      if (q.winner && m.win !== q.winner) return false;
      var s = STEP[g][m.id];
      if (q.only === 'draw' && m.win !== 'D') return false;
      if (q.only === 'change' && !(s && s.before !== s.after)) return false;
      if (q.only === 'defence' && !(s && s.before === s.after)) return false;
      if (words.length) return inVenue ? Q.venueHit(words, m.venue) : false;
      return true;
    };
    var list = M[g].filter(hit).reverse(), sh = list.filter(function (m) { return STEP[g][m.id]; });
    if (q.nations.length) notes.push(q.winner ? nm(q.winner) + ' beating ' + nm(q.nations[0] === q.winner ? q.nations[1] : q.nations[0]) : q.nations.map(nm).join(' v '));
    if (q.day) notes.push(date(q.day)); else if (q.from) notes.push(q.to === '9999-12-31' ? 'since ' + q.from.slice(0, 4) : q.from === '0000-01-01' ? 'up to ' + q.to.slice(0, 4) : q.from.slice(0, 4) === q.to.slice(0, 4) ? (q.from.slice(5, 7) === q.to.slice(5, 7) ? MON[q.from.slice(5, 7) - 1] + ' ' : '') + q.from.slice(0, 4) : q.from.slice(0, 4) + ' to ' + q.to.slice(0, 4));
    if (q.comp) { var cn = {}; M[g].forEach(function (m) { if (q.comp.test(m.comp)) cn[m.comp] = 1; }); var ck = Object.keys(cn); notes.push(ck.length > 1 && /Six/.test(q.comp.source) ? 'Six Nations and its earlier forms' : ck[0] || 'that competition'); }
    if (q.only) notes.push({ draw: 'draws', change: 'shield changed hands', defence: 'successful defences' }[q.only]);
    if (words.length && inVenue) notes.push('at “' + q.rest + '”');
    var ask = q.day || (q.ask === 'holder' && (q.from || !words.length) ? (q.from && q.from > start(g) ? (q.from > now(g) ? now(g) : q.from) : q.from ? null : now(g)) : null);
    if (ask && ask >= start(g)) { ask = ask > now(g) ? now(g) : ask; var r = S.at(H[g], ask); html += '<div class="answer" style="' + vars(r.team) + '"><span class="soft">' + date(ask, 'full') + '</span><div class="big">' + esc(nm(r.team)) + ' held the ' + SHIELDS[g].name + '</div><p>' + story(r, g) + ' <a href="#/' + g + '/date/' + ask + '">Open this date on the wheel</a></p></div>'; }
    else if (ask || (q.day && q.day < start(g))) html += '<div class="answer" style="--a:var(--soft)"><div class="big">Nobody held it yet</div><p>The first match was on ' + date(start(g)) + '.</p></div>';
    if (q.ask === 'longest' || q.ask === 'shortest' || q.ask === 'defences') {
      var n = now(g), rs = H[g].reigns.filter(function (z) { return !q.nations.length || q.nations.indexOf(z.team) > -1; }).filter(function (z) { return q.ask !== 'shortest' || z.to; }).sort(function (a, b) { return q.ask === 'defences' ? b.defences - a.defences : (S.length(b, n) - S.length(a, n)) * (q.ask === 'shortest' ? -1 : 1); }).slice(0, 10);
      html += '<h2>' + { longest: 'Longest reigns', shortest: 'Shortest reigns', defences: 'Most defences in one reign' }[q.ask] + '</h2>' + reignTable(rs, g);
    }
    if (ps.length) html += '<h2>Players</h2><div class="scroll">' + playerTable(ps.slice(0, 12), g) + '</div>' + (ps.length > 12 ? '<p class="soft small">' + (ps.length - 12) + ' more. Add a first name or nation to narrow it down.</p>' : '');
    var asks = /longest|shortest|defences/.test(q.ask || '') || (words.length && !inVenue), skip = asks || (q.ask === 'holder' && !q.nations.length && !q.comp && !q.from);
    if (!skip) {
      html += '<div class="head" style="margin-top:28px"><h2>' + (sh.length ? plural(sh.length, 'shield match', 'shield matches') : 'No shield matches') + (notes.length ? ': ' + esc(notes.join(', ')) : '') + '</h2>' + (q.nations.length === 2 ? '<a href="#/' + g + '/h2h/' + q.nations.join('/') + '">Open the full head-to-head</a>' : q.nations.length === 1 ? '<a href="#/' + g + '/nation/' + q.nations[0] + '">Open ' + esc(nm(q.nations[0])) + '’s page</a>' : '') + '</div>';
      if (list.length !== sh.length) html += '<div class="chips"><button type="button" data-s="shield" aria-pressed="true">Shield matches (' + num(sh.length) + ')</button><button type="button" data-s="all" aria-pressed="false">All Tests (' + num(list.length) + ')</button></div>';
      html += '<div id="list" style="margin-top:12px"></div>';
    } else if (words.length && !ps.length && !inVenue && !fx.length) {
      var og = g === 'm' ? 'w' : 'm', ot = players(og).list.filter(function (p) { return Q.nameHit(words, p.name); });
      html += '<p class="lede">Nothing matched “' + esc(q.rest) + '” in the ' + SHIELDS[g].name + '.</p>' + (ot.length ? '<p><a href="#/' + og + '/search/' + encodeURIComponent(text) + '">' + esc(ot[0].name) + ' played for the ' + SHIELDS[og].name + '. Switch to that shield</a></p>' : '<p class="soft">Players appear here only when a line-up or scorer list confirms they took the field in a shield match. Records are thin before 2000.</p>');
    }
    app.innerHTML = '<div class="wrap page"><h1>' + (text ? 'Search: ' + esc(text) : 'Search every match') + '</h1>' + (text ? '' : '<p class="lede">Type it the way you’d say it.</p>') +
      '<ul class="chips" style="margin-bottom:28px">' + ['Ireland v England', 'Six Nations 1990s', 'Who held it on 14 October 1999?', 'Draws in Dublin', 'Longest reign', 'Wales beat England', g === 'm' ? 'Dan Carter' : 'Emily Scarratt'].map(function (t) { return '<li><a href="#/' + g + '/search/' + encodeURIComponent(t) + '">' + esc(t) + '</a></li>'; }).join('') + '</ul>' + html + '</div>';
    var box = el('list'); if (box) table(sh.length ? sh : list, g, box);
    if (box && !sh.length && list.length) flip('all');
    function flip(k) { app.querySelectorAll('[data-s]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.s === k); }); table(k === 'all' ? list : sh, g, box); }
    app.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { flip(b.dataset.s); }; });
    return text ? 'Search: ' + text : 'Search every match';
  };

  function nations(g) { var s = {}; M[g].forEach(function (m) { s[m.home] = s[m.away] = 1; }); return Object.keys(s).map(function (c) { return [c, nm(c)]; }).sort(function (a, b) { return a[1] < b[1] ? -1 : 1; }); }
  pages.h2h = function (g, args) {
    var a = D.teams[args[0]] ? args[0] : 'IRE', b = D.teams[args[1]] && args[1] !== a ? args[1] : a === 'ENG' ? 'IRE' : 'ENG', list = M[g].filter(function (m) { return (m.home === a && m.away === b) || (m.home === b && m.away === a); }).reverse(), sh = list.filter(function (m) { return STEP[g][m.id]; });
    function tally(l) { var t = { a: 0, b: 0, d: 0 }; l.forEach(function (m) { t[m.win === a ? 'a' : m.win === b ? 'b' : 'd']++; }); return t; }
    var t = tally(sh), all = tally(list), ta = sh.filter(function (m) { var s = STEP[g][m.id]; return s.before === b && s.after === a; }).length, tb = sh.filter(function (m) { var s = STEP[g][m.id]; return s.before === a && s.after === b; }).length, N = nations(g);
    app.innerHTML = '<div class="wrap page"><h1>' + esc(nm(a)) + ' v ' + esc(nm(b)) + '</h1><div class="filters"><label>First nation<select class="field" id="ha">' + opts(N, a) + '</select></label><label>Second nation<select class="field" id="hb">' + opts(N, b) + '</select></label></div>' +
      '<div class="versus"><div style="' + vars(a) + '"><div class="n"><a href="#/' + g + '/nation/' + a + '">' + esc(nm(a)) + '</a></div><div class="v">' + t.a + '</div></div><div class="mid"><strong>' + plural(sh.length, 'shield match', 'shield matches') + '</strong><span class="soft">' + plural(t.d, 'draw') + '</span></div><div style="' + vars(b) + '"><div class="n"><a href="#/' + g + '/nation/' + b + '">' + esc(nm(b)) + '</a></div><div class="v">' + t.b + '</div></div></div>' +
      '<p>' + (sh.length ? esc(nm(a)) + ' have taken the shield from ' + esc(nm(b)) + ' ' + plural(ta, 'time') + ', and ' + esc(nm(b)) + ' have taken it from ' + esc(nm(a)) + ' ' + plural(tb, 'time') + '. ' : 'These two have never met with the shield on the line. ') + (list.length ? 'Across all ' + plural(list.length, 'Test') + ' it’s ' + esc(nm(a)) + ' ' + all.a + ', ' + esc(nm(b)) + ' ' + all.b + ', with ' + plural(all.d, 'draw') + '.' : '') + '</p>' +
      '<div class="chips"><button type="button" data-s="shield" aria-pressed="' + !!sh.length + '">Shield matches (' + sh.length + ')</button><button type="button" data-s="all" aria-pressed="' + !sh.length + '">All Tests (' + list.length + ')</button></div><div id="list" style="margin-top:12px"></div></div>';
    table(sh.length ? sh : list, g, el('list'));
    app.querySelectorAll('[data-s]').forEach(function (x) { x.onclick = function () { app.querySelectorAll('[data-s]').forEach(function (y) { y.setAttribute('aria-pressed', y === x); }); table(x.dataset.s === 'all' ? list : sh, g, el('list')); }; });
    el('ha').onchange = el('hb').onchange = function () { location.hash = '#/' + g + '/h2h/' + el('ha').value + '/' + el('hb').value; };
    return nm(a) + ' v ' + nm(b);
  };

  function reignTable(list, g) {
    var n = now(g);
    return '<div class="scroll"><table><thead><tr><th class="num">No.</th><th>Holder</th><th>From</th><th>To</th><th>Length</th><th class="num">Defences</th><th>How it began</th></tr></thead><tbody>' + list.map(function (r) {
      return '<tr><td class="num">' + r.n + '</td><td>' + team(r.team, g) + '</td><td class="date">' + date(r.from, 'short') + '</td><td class="date">' + (r.to ? date(r.to, 'short') : 'Still holding') + '</td><td>' + span(r.from, r.to || n) + '</td><td class="num">' + r.defences + '</td><td>' + (r.inherited ? 'Inherited from Great Britain' : '<a href="#/' + g + '/match/' + r.won.id + '">Beat ' + esc(nm(r.beat)) + (r.won.hs == null ? '' : ' ' + Math.max(r.won.hs, r.won.as) + '–' + Math.min(r.won.hs, r.won.as)) + '</a>') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  pages.reigns = function (g) { app.innerHTML = '<div class="wrap page"><h1>All ' + H[g].reigns.length + ' reigns</h1>' + reignTable(H[g].reigns.slice().reverse(), g) + '</div>'; return 'All reigns of the ' + SHIELDS[g].name; };

  pages.nation = function (g, args) {
    var c = args[0]; if (!D.teams[c]) return pages.h2h(g, []);
    var t = totals(H[g], g).filter(function (x) { return x.team === c; })[0], ms = H[g].steps.filter(function (s) { return s.m.home === c || s.m.away === c; }), rs = H[g].reigns.filter(function (r) { return r.team === c; }), lost = ms.filter(function (s) { return s.before === c && s.after !== c; }).length, fail = ms.filter(function (s) { return s.before !== c && s.after !== c; }).length;
    var ps = players(g).list.filter(function (p) { return p.team === c; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 10), last = rs[rs.length - 1];
    app.innerHTML = '<div class="wrap page"><div class="titled">' + emblem(c, g, 'l') + '<h1>' + (emblem(c, g, 'l') ? '' : sw(c)) + esc(nm(c)) + '</h1></div><p class="lede">' + (t ? (last.to ? 'They last held the ' + SHIELDS[g].name + ' on ' + date(last.to) + ', ' + span(last.to, now(g)) + ' ago.' : 'They hold the ' + SHIELDS[g].name + ' right now.') : ms.length ? 'They have played for the ' + SHIELDS[g].name + ' but never won it.' : 'They have never played for the ' + SHIELDS[g].name + '.') + '</p>' +
      '<dl class="figs"><div><dt>Shield matches</dt><dd>' + ms.length + '</dd></div><div><dt>Reigns</dt><dd>' + (t ? t.reigns : 0) + '</dd></div><div><dt>Days as holders</dt><dd>' + num(t ? t.days : 0) + '</dd></div><div><dt>Defences</dt><dd>' + (t ? t.defences : 0) + '</dd></div><div><dt>Times lost</dt><dd>' + lost + '</dd></div><div><dt>Failed challenges</dt><dd>' + fail + '</dd></div></dl>' +
      '<form class="filters" id="vs"><label>Compare with<select class="field" id="vsn">' + opts(nations(g).filter(function (x) { return x[0] !== c; }), '', 'Choose a nation') + '</select></label></form>' +
      (rs.length ? '<section><h2>Reigns</h2>' + reignTable(rs.slice().reverse().slice(0, 12), g) + (rs.length > 12 ? '<p class="more"><button class="btn quiet" type="button" id="allr">Show all ' + rs.length + '</button></p>' : '') + '</section>' : '') +
      (ps.length ? '<section><h2>Most shield matches</h2><div class="scroll">' + playerTable(ps, g) + '</div></section>' : '') + '<section><h2>Shield matches</h2><div id="list"></div></section></div>';
    table(ms.map(function (s) { return s.m; }).reverse(), g, el('list'));
    el('vsn').onchange = function () { location.hash = '#/' + g + '/h2h/' + c + '/' + this.value; };
    if (el('allr')) el('allr').onclick = function () { this.closest('section').innerHTML = '<h2>Reigns</h2>' + reignTable(rs.slice().reverse(), g); };
    return nm(c) + ' and the ' + SHIELDS[g].name;
  };

  function sideName(m, t) { return m.home === t ? m.away : m.home; }
  pages.match = function (g, args) {
    var m = M[g].filter(function (x) { return x.id === args[0]; })[0]; if (!m) { dress(null); app.innerHTML = '<div class="wrap page"><h1>Match not found</h1><p><a href="#/' + g + '/search">Search every match</a></p></div>'; return 'Match not found'; }
    dress(m.date); cur.redress = function () { route(); };
    var s = STEP[g][m.id], x = D.detail[m.id] || {}, P = s ? players(g).by : {};
    function who(k) { return typeof k === 'number' ? '<a href="#/' + g + '/player/' + k + '">' + esc(D.players[k][0]) + '</a>' : esc(k); }
    function career(id) { var p = P[id]; if (!p) return ''; for (var i = 0; i < p.games.length; i++) if (p.games[i].s === s) return i + 1; return ''; }
    function side(i) { // one row per player: shirt, what they scored, and how many shield matches this made
      var l = ((x.l || [])[i] || []).slice(), e = (x.e || [])[i] || [], k = {}, rows = [], idle = [], vague = false;
      e.forEach(function (r) { (k[r[0]] = k[r[0]] || [0, 0, 0, 0])[r[1]] += r[2]; });
      l.forEach(function (r) { var f = r[2]; if (f & 16) vague = true; if (f & 4) rows.push({ id: r[0], no: r[1], f: f, k: k[r[0]] }); else idle.push(who(r[0]) + (f & 16 ? '' : '')); delete k[r[0]]; });
      Object.keys(k).forEach(function (n) { rows.push({ id: /^\d+$/.test(n) ? +n : n, no: '', f: 0, k: k[n] }); });
      if (!rows.length) return { html: '<p class="soft">No line-up or scorers published for this side.</p>', rows: [] };
      rows.forEach(function (r) { var q = r.k || [0, 0, 0, 0]; r.pts = q.reduce(function (z, c, j) { return z + c * worth(m.date, j); }, 0); r.car = career(r.id); });
      function cell(v, kick) { return '<td class="num' + (kick === true ? ' kick' : '') + '">' + (v || '') + '</td>'; }
      function kicks(q) { return [['conversion', q[1]], ['penalty', q[2], 'penalties'], ['drop goal', q[3]]].filter(function (z) { return z[1]; }).map(function (z) { return plural(z[1], z[0], z[2]); }).join(', '); }
      var tot = [0, 1, 2, 3].map(function (j) { return rows.reduce(function (z, r) { return z + (r.k ? r.k[j] : 0); }, 0); });
      return { rows: rows, html: '<div class="scroll"><table class="stats"><thead><tr><th class="num"><abbr title="Shirt number">No.</abbr></th><th>Player</th><th class="num">Tries</th><th class="num kick"><abbr title="Conversions">Con</abbr></th><th class="num kick"><abbr title="Penalties">Pen</abbr></th><th class="num kick"><abbr title="Drop goals">DG</abbr></th><th class="num">Points</th><th class="num"><abbr title="Shield matches played, up to and including this one">Shield games</abbr></th></tr></thead><tbody>' +
        rows.map(function (r, n) { var q = r.k || []; return '<tr' + (r.no > 15 && !(rows[n - 1] && rows[n - 1].no > 15) ? ' class="bench"' : '') + '><td class="num soft">' + r.no + '</td><td>' + who(r.id) + (r.f & 1 ? ' <span class="soft small">captain</span>' : '') + (r.f & 2 ? ' <span class="soft small">came on</span>' : r.f & 8 ? ' <span class="soft small">replaced</span>' : '') + (kicks(q) ? '<span class="kicks">' + kicks(q) + '</span>' : '') + '</td>' + cell(q[0]) + cell(q[1], true) + cell(q[2], true) + cell(q[3], true) + '<td class="num"><b>' + (r.pts || '') + '</b></td>' + cell(r.car) + '</tr>'; }).join('') +
        '</tbody>' + (e.length ? '<tfoot><tr><td></td><td>Total</td>' + tot.map(function (v, j) { return cell(v, j > 0); }).join('') + '<td class="num"><b>' + rows.reduce(function (z, r) { return z + r.pts; }, 0) + '</b></td><td></td></tr></tfoot>' : '') + '</table></div>' +
        (idle.length ? '<p class="small soft">' + (vague ? 'Named on the bench, use not recorded: ' : 'Didn’t come on: ') + idle.join(', ') + '</p>' : '') + (!l.length ? '<p class="small soft">No line-up published, so only the scorers are listed.</p>' : '') };
    }
    var A = side(0), B = side(1), all = A.rows.map(function (r) { return [r, m.home]; }).concat(B.rows.map(function (r) { return [r, m.away]; })), full = ((x.l || [])[0] || []).length && ((x.l || [])[1] || []).length;
    function best(f) { var l = all.filter(function (z) { return f(z[0]) > 0; }).sort(function (p, q) { return f(q[0]) - f(p[0]); }); return l[0] && !(l[1] && f(l[1][0]) === f(l[0][0])) ? l[0] : null; } // nobody when it's a tie
    function star(t, z, v) { return z ? '<div><dt>' + t + '</dt><dd>' + who(z[0].id) + '</dd><span class="soft">' + v + ', ' + esc(nm(z[1])) + '</span></div>' : ''; }
    var top = best(function (r) { return r.pts; }), tr = best(function (r) { return r.k ? r.k[0] : 0; }), old = full && m.date >= '2009-01-01' && best(function (r) { return +r.car || 0; });
    var other = m.win === 'D' ? (s && s.before === m.home ? m.away : m.home) : m.win === m.home ? m.away : m.home, n = s ? H[g].steps.indexOf(s) : -1, pv = n > 0 && H[g].steps[n - 1].m, nxt = n > -1 && n < H[g].steps.length - 1 && H[g].steps[n + 1].m;
    var facts = [date(m.date, 'full'), m.comp + (x.s ? ', ' + x.s : ''), m.venue, x.ref && 'Referee: ' + x.ref, x.att && 'Attendance: ' + x.att].filter(Boolean);
    function res(t, sc) { return sc == null ? (m.win === t ? 'Won' : m.win === 'D' ? 'Drew' : 'Lost') : sc; }
    app.innerHTML = '<div class="wrap page"><h1>' + esc(nm(m.home)) + ' v ' + esc(nm(m.away)) + '</h1><p class="lede">' + facts.map(esc).join('<br>') + '</p>' +
      '<div class="versus"><div style="' + vars(m.home) + '"><div class="n"><a href="#/' + g + '/nation/' + m.home + '">' + esc(nm(m.home)) + '</a></div><div class="v">' + res(m.home, m.hs) + '</div></div><div class="mid"><strong>' + outcome(s, g) + '</strong></div><div style="' + vars(m.away) + '"><div class="n"><a href="#/' + g + '/nation/' + m.away + '">' + esc(nm(m.away)) + '</a></div><div class="v">' + res(m.away, m.as) + '</div></div></div>' +
      (m.hs == null ? '<p class="soft">This was decided on goals and tries, before rugby used points' + (x.raw ? '. Recorded as: ' + esc(x.raw) : '') + '.</p>' : '') +
      '<p class="acts">' + (s && s.before ? '<a class="btn" href="#/' + g + '/whatif/' + m.id + '/' + other + '">What if ' + esc(nm(other)) + ' had won?</a> ' : '') + '<a class="btn quiet" href="#/' + g + '/h2h/' + m.home + '/' + m.away + '">Head-to-head</a> <a class="btn quiet" href="#/' + g + '/date/' + (m.date < start(g) ? start(g) : m.date) + '">See this day on the shield</a></p>' +
      (s && !m.added ? '<section><h2>Player stats</h2>' + (top || tr || old ? '<dl class="figs stars">' + star('Most points', top, top && plural(top[0].pts, 'point')) + (tr ? star('Most tries', tr, plural(tr[0].k[0], 'try', 'tries')) : '') + star('Most shield experience', old, old && plural(old[0].car, 'shield match', 'shield matches')) + '</dl>' : '') +
        '<div class="two"><div><h3>' + team(m.home, g, 1) + '</h3>' + A.html + '</div><div><h3>' + team(m.away, g, 1) + '</h3>' + B.html + '</div></div>' + (m.date < '2009-01-01' && (A.rows.length || B.rows.length) ? '<p class="soft small">Shield games are a minimum here, because many line-ups before 2009 were never published.</p>' : '') + (x.e && !x.ok ? '<p class="soft small">The recorded scorers don’t fully add up to the final score, so some are missing.</p>' : '') + '</section>' : !s ? '<p class="soft">Player stats cover shield matches only.</p>' : '') +
      (pv || nxt ? '<nav class="pair" aria-label="Shield matches either side">' + (pv ? '<a href="#/' + g + '/match/' + pv.id + '"><span class="soft">Previous shield match</span>' + esc(nm(pv.home)) + ' v ' + esc(nm(pv.away)) + ', ' + date(pv.date, 'short') + '</a>' : '<span></span>') + (nxt ? '<a href="#/' + g + '/match/' + nxt.id + '"><span class="soft">Next shield match</span>' + esc(nm(nxt.home)) + ' v ' + esc(nm(nxt.away)) + ', ' + date(nxt.date, 'short') + '</a>' : '') + '</nav>' : '') +
      '<p class="small soft" style="margin-top:24px">' + (x.p || x.cite ? 'Sources: ' + (x.cite ? '<a href="' + esc(x.cite) + '">Wikipedia</a>' : x.p.map(function (i) { var t = D.pages[i], de = t.slice(0, 3) === 'de:'; return '<a href="https://' + (de ? 'de' : 'en') + '.wikipedia.org/wiki/' + encodeURIComponent((de ? t.slice(3) : t).replace(/ /g, '_')) + '">' + esc(de ? t.slice(3) : t) + '</a>'; }).join(', ')) : '') + '</p>' + periodSwitch(m.date) + '</div>';
    return nm(m.home) + ' v ' + nm(m.away) + ', ' + date(m.date);
  };

  // ---------- players
  function playerTable(list, g, sort) {
    function th(k, t, cls) { return '<th class="' + (cls || 'num') + '"' + (sort === k ? ' aria-sort="descending"' : '') + '>' + (sort ? '<button type="button" data-k="' + k + '">' + t + '</button>' : t) + '</th>'; }
    return '<table><thead><tr><th>Player</th><th>Nation</th>' + th('n', 'Games') + th('w', 'Wins') + th('won', 'Won the shield') + th('def', 'Defences') + th('lost', 'Lost it') + th('cap', 'As captain') + th('tries', 'Tries') + th('pts', 'Points') + '<th>Span</th></tr></thead><tbody>' + list.map(function (p) {
      return '<tr><td><a href="#/' + g + '/player/' + p.id + '">' + esc(p.name) + '</a></td><td>' + (emblem(p.team, g) ? '<span class="team">' + emblem(p.team, g) + '<a href="#/' + g + '/nation/' + p.team + '">' + esc(nm(p.team)) + '</a></span>' : team(p.team, g)) + '</td><td class="num"><b>' + p.n + '</b></td><td class="num">' + p.w + '</td><td class="num">' + p.won + '</td><td class="num">' + p.def + '</td><td class="num">' + p.lost + '</td><td class="num">' + p.cap + '</td><td class="num">' + p.tries + '</td><td class="num">' + p.pts + '</td><td class="date">' + p.from.slice(0, 4) + '–' + p.to.slice(0, 4) + '</td></tr>';
    }).join('') + '</tbody></table>';
  }
  function coverage(g) { var h = H[g].steps, n = h.filter(function (s) { return (D.detail[s.m.id] || {}).l; }).length, late = h.filter(function (s) { return s.m.date >= '2009-01-01'; }), ln = late.filter(function (s) { return (D.detail[s.m.id] || {}).l; }).length; return { n: n, all: h.length, late: late.length, ln: ln }; }
  pages.players = function (g, args) {
    var P = players(g).list, st = { k: 'n', t: args[0] && D.teams[args[0]] ? args[0] : '', q: '', cap: 40 }, c = coverage(g), T = {}; P.forEach(function (p) { T[p.team] = 1; });
    app.innerHTML = '<div class="wrap page"><h1>Players</h1><p class="lede">Games, wins, defences and points for everyone who took the field in a shield match. Unused substitutes don’t count.</p><p class="soft">' + num(P.length) + ' players so far. Line-ups exist for ' + c.n + ' of ' + c.all + ' shield matches, including ' + c.ln + ' of ' + c.late + ' since 2009. In earlier matches we can often confirm only the scorers, so older players are under-counted.</p>' +
      '<div class="filters"><label class="wide">Find a player<input class="field" id="pq" type="search" autocomplete="off"></label><label>Nation<select class="field" id="pt">' + opts(Object.keys(T).map(function (k) { return [k, nm(k)]; }).sort(function (a, b) { return a[1] < b[1] ? -1 : 1; }), st.t, 'All nations') + '</select></label></div><div id="plist"></div></div>';
    function draw() {
      var w = Q.fold(st.q).split(/\s+/).filter(Boolean), l = P.filter(function (p) { return (!st.t || p.team === st.t) && (!w.length || Q.nameHit(w, p.name)); }).sort(function (a, b) { return b[st.k] - a[st.k] || b.n - a.n || (a.name < b.name ? -1 : 1); });
      el('plist').innerHTML = l.length ? '<div class="scroll">' + playerTable(l.slice(0, st.cap), g, st.k) + '</div>' + (l.length > st.cap ? '<p class="more"><button type="button" class="btn quiet" id="pm">Show more of ' + num(l.length) + '</button></p>' : '') : '<p>No confirmed shield appearance for that name. Records are thin before 2000, so they may still have played.</p>';
      if (el('pm')) el('pm').onclick = function () { st.cap += 100; draw(); };
      el('plist').querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { st.k = b.dataset.k; draw(); var f = el('plist').querySelector('[data-k=' + st.k + ']'); if (f) f.focus(); }; });
    }
    el('pq').oninput = function () { st.q = this.value; st.cap = 40; draw(); }; el('pt').onchange = function () { st.t = this.value; st.cap = 40; draw(); }; draw();
    return 'Players in the ' + SHIELDS[g].name;
  };
  pages.player = function (g, args) {
    var p = players(g).by[args[0]], info = D.players[args[0]];
    if (!p) { app.innerHTML = '<div class="wrap page"><h1>' + (info ? esc(info[0]) : 'Player not found') + '</h1><p>' + (info ? 'Named on the bench for a shield match, but never recorded as coming on.' : '') + ' <a href="#/' + g + '/players">Back to players</a></p></div>'; return info ? info[0] : 'Player not found'; }
    var R = { won: 'Won the shield', def: 'Defended it', lost: 'Lost it', fail: 'Challenged, didn’t win it' }, opp = {}, rank = players(g).list.filter(function (z) { return z.n > p.n; }).length + 1;
    p.games.forEach(function (x) { var o = sideName(x.s.m, p.team), z = opp[o] = opp[o] || { n: 0, w: 0, t: 0, pts: 0 }; z.n++; if (x.s.win === p.team) z.w++; z.t += x.tries; z.pts += x.pts; });
    function figs(l, cls) { return '<dl class="figs ' + (cls || '') + '">' + l.map(function (z) { return '<div><dt>' + z[0] + '</dt><dd>' + z[1] + '</dd></div>'; }).join('') + '</dl>'; }
    app.innerHTML = '<div class="wrap page"><div class="card-top" style="' + vars(p.team) + '"><div class="titled">' + emblem(p.team, g, 'l') + '<h1>' + esc(p.name) + '</h1></div><p class="lede"><a href="#/' + g + '/nation/' + p.team + '">' + esc(nm(p.team)) + '</a>, ' + p.from.slice(0, 4) + (p.from.slice(0, 4) !== p.to.slice(0, 4) ? ' to ' + p.to.slice(0, 4) : '') + '. ' + (rank <= 100 ? (p.n > 1 ? 'Number ' + rank + ' on the all-time list for shield games' + (players(g).list.filter(function (z) { return z.n === p.n; }).length > 1 ? ', level with others' : '') + '. ' : '') : '') + (info[3] ? '<a href="https://en.wikipedia.org/wiki/' + encodeURIComponent(info[3].replace(/ /g, '_')) + '">Wikipedia</a>' : '') + '</p>' +
      figs([['Shield games', p.n], ['Wins', p.w], ['Won the shield', p.won], ['Defences', p.def], ['Points', num(p.pts)], ['Tries', p.tries]], 'bigfigs') + '</div>' +
      figs([['Started', p.st], ['Off the bench', p.games.filter(function (x) { return x.a.sub; }).length], ['As captain', p.cap], ['Draws', p.d], ['Losses', p.l], ['Win rate', Math.round(p.w / p.n * 100) + '%'], ['Lost the shield', p.lost], ['Conversions', p.con], ['Penalties', p.pen], ['Drop goals', p.drop]]) +
      (p.unknown > 0 ? '<p class="soft">This could be higher: ' + esc(nm(p.team)) + ' played ' + plural(p.unknown, 'more shield match', 'more shield matches') + ' in this period with no published line-up.</p>' : '') +
      '<section><h2>Every shield game</h2><div class="scroll"><table><thead><tr><th>Date</th><th>Against</th><th>Score</th><th>Shirt</th><th>Result for ' + esc(nm(p.team)) + '</th><th class="num">Tries</th><th class="num">Points</th></tr></thead><tbody>' + p.games.slice().reverse().map(function (x) {
        var m = x.s.m; return '<tr><td class="date">' + date(m.date, 'short') + '</td><td><a href="#/' + g + '/match/' + m.id + '">' + esc(nm(sideName(m, p.team))) + '</a></td><td class="score">' + (m.hs == null ? scoreOf(m) : m.home === p.team ? m.hs + '–' + m.as : m.as + '–' + m.hs) + '</td><td>' + (x.a.no ? x.a.no + (x.a.sub ? ', off the bench' : '') + (x.a.cap ? ', captain' : '') : '<span class="soft">scorer only</span>') + '</td><td class="' + (x.res === 'won' ? 'took' : x.res === 'lost' ? 'lost' : '') + '">' + R[x.res] + '</td><td class="num">' + (x.tries || '') + '</td><td class="num">' + (x.pts || '') + '</td></tr>';
      }).join('') + '</tbody></table></div></section>' +
      '<section><h2>By opponent</h2><div class="scroll"><table class="narrow"><thead><tr><th>Nation</th><th class="num">Games</th><th class="num">Wins</th><th class="num">Tries</th><th class="num">Points</th></tr></thead><tbody>' + Object.keys(opp).sort(function (c, d) { return opp[d].n - opp[c].n; }).map(function (c) { return '<tr><td>' + team(c, g) + '</td><td class="num">' + opp[c].n + '</td><td class="num">' + opp[c].w + '</td><td class="num">' + opp[c].t + '</td><td class="num">' + opp[c].pts + '</td></tr>'; }).join('') + '</tbody></table></div></section></div>';
    return p.name;
  };

  // ---------- what if
  // A what-if is a chain of changed results. The first is made in real life, each later one inside the branch before it.
  var RIP = {}, OPEN = {}, LANE = ['What really happened', 'After your first change', 'After your second change', 'After your third change'], TAG = ['Real life', 'Change 1', 'Change 2', 'Change 3'];
  function wlink(g, chain) { return '#/' + g + '/whatif' + chain.map(function (c) { return '/' + c.id + '/' + c.win; }).join(''); }
  function beatText(m, w) { return esc(nm(w)) + ' beat ' + esc(nm(sideName(m, w))) + (m.hs == null ? '' : ' ' + (w === m.home ? m.hs + '–' + m.as : m.as + '–' + m.hs)); }
  function changeText(m, w) { return w === 'D' ? esc(nm(m.home)) + ' and ' + esc(nm(m.away)) + ' draw' : esc(nm(w)) + ' beat ' + esc(nm(sideName(m, w))); }

  /* The timelines drawn like a transit map: one line per timeline, coloured by whoever holds the shield,
     a stop at each change of holder, branches splitting off at a changed result and joining again when the holders meet. */
  function timelines(g, lanes, chain, n) {
    var box = el('tree'), L = lanes.length, first = lanes[1].change.date, key = wlink(g, chain);
    var end = lanes.slice(1).reduce(function (a, l) { var e = l.rejoin || n; return e > a ? e : a; }, first);
    var live = lanes.filter(function (l, k) { return k && !l.rejoin; }).length > 0;
    function into(k, d) { var t = lanes[k].parent; while (t && lanes[t].rejoin && lanes[t].rejoin <= d) t = lanes[t].parent; return t; }
    var ev = [];
    lanes.forEach(function (l, k) {
      var lo = k ? l.change.date : first, hi = k ? l.rejoin || n : end, rs = l.h.reigns;
      rs.forEach(function (r, j) {
        if (r.from < lo || r.from > hi || (k && r.won && r.won.id === l.change.id)) return;
        ev.push({ d: r.from, k: k, kind: 'took', r: r, team: r.team, prev: j ? rs[j - 1].team : null });
      });
      if (!k) return;
      var st = l.step, c = l.change, after = c.win === 'D' ? st.before : c.win;
      ev.push({ d: c.date, k: k, kind: 'flip', m: st.m, win: c.win, team: after, prev: st.before, from: l.parent });
      if (st.after === st.before) ev.push({ d: c.date, k: l.parent, kind: 'kept', m: st.m, win: st.win, team: st.before });
      if (l.rejoin) {
        var t = into(k, l.rejoin), mine = ev.filter(function (e) { return e.k === k && e.d === l.rejoin; })[0];
        if (mine) mine.join = t; else ev.push({ d: l.rejoin, k: k, kind: 'join', team: S.at(l.h, l.rejoin).team, join: t });
      }
    });
    var by = {}; ev.forEach(function (e) { (by[e.d] = by[e.d] || []).push(e); });
    var rows = Object.keys(by).sort().map(function (d) { return { d: d, ev: by[d].sort(function (a, b) { return a.k - b.k; }) }; });
    // long stretches fold away, keeping the start, the end, and every split and join
    var keep = rows.map(function (r, i) { return i < 4 || i >= rows.length - 3 || r.ev.some(function (e) { return e.kind === 'flip' || e.kind === 'kept' || e.join !== undefined; }); });
    keep = keep.map(function (x, i) { return x || keep[i - 1] && rows[i - 1].ev.some(function (e) { return e.kind === 'flip' || e.join !== undefined; }) || keep[i + 1] && rows[i + 1] && rows[i + 1].ev.some(function (e) { return e.kind === 'flip' || e.join !== undefined; }); });
    var shown = [];
    for (var i = 0; i < rows.length;) {
      var j = i; while (j < rows.length && !keep[j]) j++;
      var id = key + '|' + (rows[i] && rows[i].d);
      if (j - i >= 4 && !OPEN[id]) { shown.push({ gap: rows.slice(i, j), id: id }); i = j; continue; }
      if (j > i) { rows.slice(i, j).forEach(function (r) { shown.push(r); }); i = j; continue; }
      shown.push(rows[i]); i++;
    }
    function line(e, ri) {
      var tag = '<span class="tr-tag" title="' + LANE[e.k] + '">' + TAG[e.k] + '</span>', txt = '', m = e.r ? e.r.won : e.m;
      if (e.kind === 'flip') txt = '<strong class="tr-flip">Changed:</strong> ' + changeText(m, e.win) + (e.team === e.prev ? ', so ' + esc(nm(e.team)) + ' keep the shield' : ' and take the shield');
      else if (e.kind === 'kept') txt = '<a href="#/' + g + '/match/' + m.id + '">' + (e.win === 'D' ? esc(nm(m.home)) + ' and ' + esc(nm(m.away)) + ' drew ' + scoreOf(m) : beatText(m, e.win)) + '</a>' + ', so ' + esc(nm(e.team)) + ' keep it';
      else if (e.kind === 'join') txt = esc(nm(e.team)) + ' hold it in both';
      else if (!m) txt = esc(nm(e.team)) + ' inherit it from ' + esc(nm(e.prev));
      else {
        txt = '<a href="#/' + g + '/match/' + m.id + '">' + beatText(m, e.team) + '</a>';
        if (e.k && e.k < 3 && e.prev && e.join === undefined) txt += ' <a class="tr-go" href="' + wlink(g, chain.slice(0, e.k).concat([{ id: m.id, win: e.prev }])) + '"' + (e.k < L - 1 ? ' title="This replaces the ' + TAG[e.k + 1].toLowerCase() + ' timeline"' : '') + '>What if ' + esc(nm(e.prev)) + ' had held on?</a>';
      }
      if (e.join !== undefined) txt += '. <span class="tr-joins">Back in step with ' + (e.join ? 'the ' + TAG[e.join].toLowerCase() + ' timeline' : 'real life') + ' from here.</span>';
      return '<p class="tr-ev" id="te-' + ri + '-' + e.k + '">' + tag + '<span>' + txt + '</span></p>';
    }
    var html = shown.map(function (r, ri) {
      if (r.gap) {
        var a = r.gap[0].d, b = r.gap[r.gap.length - 1].d, count = r.gap.reduce(function (s, x) { return s + x.ev.length; }, 0);
        return '<li class="tr-row tr-gap" id="tr-' + ri + '"><span class="tr-date">' + (a.slice(0, 4) === b.slice(0, 4) ? a.slice(0, 4) : a.slice(0, 4) + ' to ' + b.slice(0, 4)) + '</span><div class="tr-evs"><button type="button" class="tr-more" data-open="' + esc(r.id) + '">Show ' + plural(count, 'more change') + ' of holder</button></div></li>';
      }
      return '<li class="tr-row" id="tr-' + ri + '"><span class="tr-date">' + date(r.d, 'short') + '</span><div class="tr-evs">' + r.ev.map(function (e) { return line(e, ri); }).join('') + '</div></li>';
    }).join('');
    if (!live) html += '<li class="tr-row tr-gap" id="tr-same"><span class="tr-date">' + end.slice(0, 4) + ' to now</span><div class="tr-evs"><p class="soft tr-note">Every timeline is the same from here on.</p></div></li>';
    html += '<li class="tr-row tr-today"><span class="tr-date">Today</span><div class="tr-evs">' + lanes.map(function (l, k) { return k && l.rejoin ? '' : '<p class="tr-ev" id="te-T-' + k + '"><span class="tr-tag" title="' + LANE[k] + '">' + TAG[k] + '</span><span><b>' + esc(nm(l.h.holder)) + '</b> hold it</span></p>'; }).join('') + '</div></li>';
    box.style.setProperty('--rail', (26 + (L - 1) * 24) + 'px');
    box.innerHTML = '<svg class="rails" aria-hidden="true"></svg><ol>' + html + '</ol>';
    box.onclick = function (e) { var b = e.target.closest('[data-open]'); if (b) { OPEN[b.getAttribute('data-open')] = 1; timelines(g, lanes, chain, n); } };

    // where each line goes, row by row: [{at, id, team, stop, from, to}]
    var path = lanes.map(function () { return []; }), hold = lanes.map(function (l, k) { return k ? null : lanes[1].step.before; });
    path[0].push({ at: 'top', team: hold[0] });
    shown.forEach(function (r, ri) {
      if (r.gap) {
        lanes.forEach(function (l, k) { // a line only turns dotted where it hides a change of holder
          if (!path[k].length || path[k].done) return; var moved = false;
          r.gap.forEach(function (x) { x.ev.forEach(function (e) { if (e.k === k) { hold[k] = e.team; moved = true; } }); });
          if (moved) path[k].push({ at: 'gap0', id: 'tr-' + ri }, { at: 'gap1', id: 'tr-' + ri, team: hold[k] });
        });
        return;
      }
      r.ev.forEach(function (e) {
        var p = path[e.k], to = { at: 'ev', id: 'te-' + ri + '-' + e.k, team: e.team, stop: e.kind };
        if (e.kind === 'flip') p.push({ at: 'split', id: 'te-' + ri + '-' + e.from, from: e.from, team: e.team });
        p.push(to); hold[e.k] = e.team;
        if (e.join !== undefined) { p.push({ at: 'merge', to: e.join, team: e.team }); p.done = true; }
      });
    });
    lanes.forEach(function (l, k) { if (path[k].done || !path[k].length) return; if (!live) { path[k].push({ at: 'gap0', id: 'tr-same' }, { at: 'gap1', id: 'tr-same', team: hold[k] }); } path[k].push({ at: 'ev', id: 'te-T-' + k, team: l.h.holder, stop: 'end' }); });

    function draw() {
      var svg = box.querySelector('.rails'); if (!svg || !box.isConnected) return;
      var top = box.getBoundingClientRect().top, X = function (k) { return 13 + k * 24; };
      function y(id, part) { var e = document.getElementById(id); if (!e) return 0; var r = e.getBoundingClientRect(); return part === 'top' ? r.top - top : part === 'bottom' ? r.bottom - top : r.top - top + Math.min(r.height / 2, 12); }
      var runs = [], gaps = [], stops = [];
      path.forEach(function (p, k) {
        var at = null;
        p.forEach(function (q) {
          var x = X(k), yy, next;
          if (q.at === 'top') { at = { x: x, y: 0, team: q.team }; return; }
          if (q.at === 'split') { at = { x: X(q.from), y: y(q.id), team: q.team }; return; }
          if (q.at === 'gap0') { yy = y(q.id, 'top') + 4; runs.push({ d: 'M' + at.x + ' ' + at.y + 'V' + yy, team: at.team }); at = { x: x, y: yy, team: null }; return; }
          if (q.at === 'gap1') { yy = y(q.id, 'bottom') - 4; gaps.push('M' + x + ' ' + at.y + 'V' + yy); at = { x: x, y: yy, team: q.team }; return; }
          next = q.at === 'merge' ? { x: X(q.to), y: at.y + 20, team: q.team } : { x: x, y: y(q.id), team: q.team };
          var ym = (at.y + next.y) / 2;
          runs.push({ d: at.x === next.x ? 'M' + at.x + ' ' + at.y + 'V' + next.y : 'M' + at.x + ' ' + at.y + 'C' + at.x + ' ' + ym + ',' + next.x + ' ' + ym + ',' + next.x + ' ' + next.y, team: at.team === null ? q.team : (q.at === 'ev' && at.x !== next.x ? q.team : at.team) });
          if (q.at === 'ev') stops.push({ x: next.x, y: next.y, kind: q.stop, team: q.team });
          at = next;
        });
      });
      var h = box.offsetHeight;
      svg.setAttribute('width', 14 + 24 * L); svg.setAttribute('height', h); svg.setAttribute('viewBox', '0 0 ' + (14 + 24 * L) + ' ' + h);
      svg.innerHTML = runs.map(function (r) { return '<path class="case" d="' + r.d + '"/>'; }).join('') + runs.map(function (r) { return '<path class="run" stroke="' + kit(r.team)[0] + '" d="' + r.d + '"/>'; }).join('') + gaps.map(function (d) { return '<path class="gap" d="' + d + '"/>'; }).join('') +
        stops.map(function (s) {
          if (s.kind === 'flip') return '<path class="flip" d="M' + s.x + ' ' + (s.y - 8) + 'l8 8l-8 8l-8 -8z"/>';
          if (s.kind === 'end') return '<circle class="end" cx="' + s.x + '" cy="' + s.y + '" r="8" fill="' + kit(s.team)[0] + '"/>';
          return '<circle class="stop" cx="' + s.x + '" cy="' + s.y + '" r="' + (s.kind === 'kept' ? 4 : 5.5) + '"/>';
        }).join('');
    }
    draw(); cur.redraw = draw; if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  }

  pages.whatif = function (g, args) {
    var m = args[0] && M[g].filter(function (x) { return x.id === args[0]; })[0], s = m && STEP[g][m.id], n = now(g), html = '', lanes = null, chain = [];
    if (!RIP[g] || RIP[g].h !== H[g]) RIP[g] = { h: H[g], l: S.ripples(M[g], D.start[g], H[g]) };
    var rip = RIP[g].l, today = rip.filter(function (r) { return !r.rejoin; }).sort(function (a, b) { return a.m.date < b.m.date ? 1 : -1; }), big = rip.filter(function (r) { return r.rejoin; }).sort(function (a, b) { return S.days(b.m.date, b.rejoin) - S.days(a.m.date, a.rejoin); }).slice(0, 40), picked = 0;
    big = big.filter(function (r) { if (picked >= 8) return false; var f = {}; f[r.m.id] = r.alt; var ok = !unsure(S.whatIf(M[g], D.start[g], H[g], f).alt, r.m.date, r.rejoin).length; if (ok) picked++; return ok; });
    function li(r, then) { return '<li><a href="#/' + g + '/whatif/' + r.m.id + '/' + r.alt + '">' + esc(nm(r.alt)) + ' beat ' + esc(nm(sideName(r.m, r.alt))) + ', ' + date(r.m.date, 'short') + (then ? '<span class="then">' + sw(r.holder) + esc(nm(r.holder)) + ' today</span>' : '') + '</a></li>'; }
    function unsure(h, from, to) { var t = {}; h.reigns.forEach(function (z) { var known = D.full[g][z.team] || '', end = z.to && z.to < to ? z.to : to; if (z.from < to && (z.to || '9999') > from && known < end && S.days(known || '1871-01-01', end) > 200) t[z.team] = 1; }); return Object.keys(t); }
    if (s && s.before) {
      var alt = args[1] === 'D' || args[1] === m.home || args[1] === m.away ? args[1] : sideName(m, m.win);
      if (alt === m.win) alt = sideName(m, m.win);
      chain = [{ id: m.id, win: alt }];
      for (var i = 2; i + 1 < args.length && chain.length < 3; i += 2) chain.push({ id: args[i], win: args[i + 1] });
      lanes = S.tree(M[g], D.start[g], H[g], chain); chain = lanes.slice(1).map(function (l) { return { id: l.change.id, win: l.change.win }; });
      var real = m.win === 'D' ? 'it was drawn' : nm(m.win) + ' won', last = lanes[lanes.length - 1];
      var choices = [[m.home, nm(m.home) + ' win'], ['D', 'A draw'], [m.away, nm(m.away) + ' win']].filter(function (o) { return o[0] !== m.win; });
      html = '<p class="lede">What if ' + (alt === 'D' ? esc(nm(m.home)) + ' and ' + esc(nm(m.away)) + ' had drawn' : esc(nm(alt)) + ' had beaten ' + esc(nm(sideName(m, alt)))) + ' on ' + date(m.date) + '? In real life ' + esc(real) + (m.hs == null ? '' : ' (<a href="#/' + g + '/match/' + m.id + '">' + scoreOf(m) + '</a>)') + '.</p><div class="chips">' + choices.map(function (o) { return '<a href="#/' + g + '/whatif/' + m.id + '/' + o[0] + '"' + (o[0] === alt ? ' aria-current="true" aria-pressed="true"' : '') + '>' + esc(o[1]) + '</a>'; }).join('') + '</div>';
      if (lanes[1].same) html += '<div class="answer" style="' + vars(s.after) + ';margin-top:20px"><div class="big">Nothing would have changed. ' + esc(nm(s.after)) + ' would have kept the shield either way.</div></div>';
      else {
        var vs = S.compare(H[g], last.h), hold = last.h.holder, rh = H[g].holder, many = lanes.length > 2 ? (lanes.length === 3 ? 'With both changes, ' : 'With all three changes, ') : '';
        var head = many + (hold === rh ? esc(nm(rh)) + ' would still hold the shield today.' : esc(nm(hold)) + ' would hold the shield today, not ' + esc(nm(rh)) + '.');
        var sub = vs.same ? 'In the end, history would run just as it really did.' : vs.rejoin ? 'This timeline rejoins real life on ' + date(vs.rejoin) + ', after ' + span(vs.from, vs.rejoin) + ' on a different path.' : 'It never rejoins real life. The timelines have been apart since ' + date(vs.from) + '.';
        html += '<div class="answer" style="' + vars(hold) + ';margin-top:20px"><div class="big">' + head + '</div><p>' + sub + '</p><ul class="holders">' + lanes.map(function (l, k) { return '<li><span class="soft">' + LANE[k] + '</span><span class="team">' + sw(l.h.holder) + '<b>' + esc(nm(l.h.holder)) + '</b></span></li>'; }).join('') + '</ul></div>';
        if (lanes.length > 2) html += '<h3 class="sub">Your changes</h3><ol class="changes">' + lanes.slice(1).map(function (l, j) { var k = j + 1, mm = l.step.m; return '<li><span class="tr-tag" title="' + LANE[k] + '">' + TAG[k] + '</span><span>' + changeText(mm, l.change.win) + ', ' + date(mm.date, 'short') + (k > 1 ? ' <span class="soft">(made in the ' + TAG[k - 1].toLowerCase() + ' timeline)</span>' : '') + '</span> <a href="' + (k > 1 ? wlink(g, chain.slice(0, k - 1)) : '#/' + g + '/whatif') + '">Remove' + (k < lanes.length - 1 ? ' this and later changes' : '') + '</a></li>'; }).join('') + '</ol>';
        var end = vs.rejoin || n, shaky = unsure(last.h, vs.from || m.date, end);
        var cut = function (h) { return h.reigns.filter(function (r) { return r.from < end && (r.to || '9999') > vs.from; }).map(function (r) { return { r: r, a: r.from < vs.from ? vs.from : r.from, b: (r.to || n) > end ? end : r.to || n }; }); };
        var sum = function (h) { var t = {}; cut(h).forEach(function (z) { t[z.r.team] = (t[z.r.team] || 0) + S.days(z.a, z.b); }); return t; }, A = vs.same ? {} : sum(H[g]), B = vs.same ? {} : sum(last.h), keys = {}; Object.keys(A).concat(Object.keys(B)).forEach(function (k) { keys[k] = 1; });
        html += (shaky.length ? '<p class="caution">Treat this one as approximate. We don’t have a full list of Tests for ' + esc(shaky.map(nm).join(' or ')) + ', so they may have lost the shield sooner than shown.</p>' : '') +
          '<section><h2>How the timelines split</h2><p class="soft">Each line is a timeline, coloured by whoever holds the shield, with a stop at each change of holder. The label on each line says which timeline it is: <b>Real life</b> is what actually happened, <b>Change 1</b> is what would have happened after the result you changed' + (lanes.length > 2 ? ', and <b>Change 2</b>' + (lanes.length > 3 ? ' and <b>Change 3</b>' : '') + ' split off from the one before' : '') + '.' + (lanes.length < 4 ? ' To split a timeline again, pick “What if … had held on?” on it.' : '') + '</p><div class="tree" id="tree"></div></section>' +
          (vs.same ? '' : '<section><h2>Who gains, who loses out</h2><p class="soft">' + (lanes.length > 2 ? 'With all your changes, compared' : 'Compared') + ' with real life, ' + date(vs.from) + ' to ' + (vs.rejoin ? date(vs.rejoin) : 'today') + '.</p><div class="scroll"><table class="narrow"><thead><tr><th>Nation</th><th class="num">Really held it</th><th class="num">Would have</th><th class="num">Change</th></tr></thead><tbody>' + Object.keys(keys).map(function (k) { return [k, A[k] || 0, B[k] || 0]; }).sort(function (a, b) { return (b[2] - b[1]) - (a[2] - a[1]); }).map(function (z) { var d = z[2] - z[1]; return '<tr><td>' + team(z[0], g) + '</td><td class="num">' + plural(z[1], 'day') + '</td><td class="num">' + plural(z[2], 'day') + '</td><td class="num ' + (d > 0 ? 'took' : d < 0 ? 'lost' : '') + '">' + (d > 0 ? '+' : d < 0 ? '−' : '') + num(Math.abs(d)) + '</td></tr>'; }).join('') + '</tbody></table></div></section>');
      }
    } else html = '<p class="lede">Change one result and replay every Test since. Every other score stays as it was. Then change a result inside that new timeline, to see where it branches next.</p>';
    app.innerHTML = '<div class="wrap page"><h1>What if?</h1>' + html + '<section><h2>' + (s ? 'Try another match' : 'Pick a match') + '</h2><div class="filters"><label class="wide">Find a shield match<input class="field" id="wq" type="search" placeholder="e.g. Japan 2019" autocomplete="off"></label></div><div id="wl"></div>' +
      (today.length ? '<h3 class="sub">' + plural(today.length, 'result') + ' that would change who holds it today</h3><ul class="chips">' + today.map(function (r) { return li(r, true); }).join('') + '</ul>' : '') + '<h3 class="sub">Longest-lasting ripples</h3><ul class="chips">' + big.map(function (r) { return li(r); }).join('') + '</ul></section></div>';
    if (lanes && !lanes[1].same) timelines(g, lanes, chain, n);
    el('wq').oninput = function () {
      var q = Q.parse(this.value, D.teams), v = this.value.trim(); if (!v) { el('wl').innerHTML = ''; return; }
      var l = H[g].steps.filter(function (z) { var x = z.m; return z.before && q.nations.every(function (c) { return x.home === c || x.away === c; }) && (!q.from || (x.date >= q.from && x.date <= q.to)) && (!q.comp || q.comp.test(x.comp)) && (!q.rest || Q.venueHit(q.rest.split(' '), x.venue)); }).reverse().slice(0, 12);
      el('wl').innerHTML = l.length ? '<ul class="chips">' + l.map(function (z) { return '<li><a href="#/' + g + '/whatif/' + z.m.id + '/' + (z.win === 'D' ? sideName(z.m, z.before) : sideName(z.m, z.win)) + '">' + esc(nm(z.m.home)) + ' ' + scoreOf(z.m) + ' ' + esc(nm(z.m.away)) + ', ' + date(z.m.date, 'short') + '</a></li>'; }).join('') + '</ul>' : '<p class="soft">No shield matches fit that.</p>';
    };
    return 'What if?' + (m ? ' ' + nm(m.home) + ' v ' + nm(m.away) + ' ' + m.date.slice(0, 4) : '');
  };

  // ---------- how soon can my team win it
  pages.next = function (g, args) {
    var h = H[g].holder, R = S.routes(h, F[g]), fav = null; try { fav = localStorage.getItem('shield-team-' + g); } catch (e) { /* fine without */ }
    var N = nations(g), c = D.teams[args[0]] ? args[0] : fav && D.teams[fav] ? fav : h === 'ENG' ? 'IRE' : 'ENG', r = R[c], html;
    if (c === h) { var f = F[g].filter(function (x) { return x.home === h || x.away === h; })[0]; html = '<div class="answer" style="' + vars(c) + '"><div class="big">' + esc(nm(c)) + ' already hold it</div><p>' + (f ? 'Their next defence is against ' + esc(nm(sideName(f, c))) + ' on ' + date(f.date, 'full') + '.' : 'No defence is listed yet.') + '</p></div>'; }
    else if (!r) html = '<div class="answer" style="' + vars(c) + '"><div class="big">No route yet</div><p>None of the fixtures announced so far can bring the shield to ' + esc(nm(c)) + '.</p></div>';
    else {
      var last = r[r.length - 1].f, must = S.mustHold(r, h, F[g]);
      html = '<div class="answer" style="' + vars(c) + '"><div class="big">' + date(last.date, 'full') + '</div><p>The earliest ' + esc(nm(c)) + ' could take the shield, ' + (S.days(local(), last.date) > 0 ? plural(S.days(local(), last.date), 'day') + ' from now' : 'if the result goes their way') + '. It takes ' + plural(r.length, 'result') + ' to go their way.</p></div><ol class="route"><li style="' + vars(h) + '"><b>' + esc(nm(h)) + ' hold it now</b></li>' + r.map(function (z) { var keep = must.filter(function (q) { return q.team === z.from && q.f.date < z.f.date; }); return '<li style="' + vars(z.to) + '"><b>' + esc(nm(z.to)) + ' beat ' + esc(nm(z.from)) + '</b><br><span class="soft">' + date(z.f.date, 'full') + ', ' + esc(z.f.comp) + (z.f.venue ? ', ' + esc(z.f.venue) : '') + (keep.length ? '<br>' + esc(nm(z.from)) + ' must first avoid defeat against ' + esc(keep.map(function (q) { return nm(sideName(q.f, z.from)); }).join(', ')) : '') + '</span></li>'; }).join('') + '</ol>';
    }
    app.innerHTML = '<div class="wrap page"><h1>How soon can my team win it?</h1><div class="filters"><label>Your team<select class="field" id="nt">' + opts(N, c) + '</select></label></div>' + html +
      '<section class="two"><div><h2>Earliest date for every nation</h2><table><thead><tr><th>Nation</th><th>Earliest</th><th class="num">Results needed</th></tr></thead><tbody>' + Object.keys(R).filter(function (k) { return R[k].length; }).sort(function (a, b) { var x = R[a][R[a].length - 1].f.date, y = R[b][R[b].length - 1].f.date; return x < y ? -1 : x > y ? 1 : R[a].length - R[b].length; }).map(function (k) { return '<tr><td><span class="team">' + sw(k) + '<a href="#/' + g + '/next/' + k + '">' + esc(nm(k)) + '</a></span></td><td class="date">' + date(R[k][R[k].length - 1].f.date, 'short') + '</td><td class="num">' + R[k].length + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div><h2>' + esc(nm(h)) + '’s next matches</h2><table><thead><tr><th>Date</th><th>Against</th><th>Competition</th></tr></thead><tbody>' + (F[g].filter(function (x) { return x.home === h || x.away === h; }).slice(0, 10).map(function (x) { return '<tr><td class="date">' + date(x.date, 'short') + '</td><td>' + team(sideName(x, h), g) + '</td><td>' + esc(x.comp) + '</td></tr>'; }).join('') || '<tr><td colspan="3">None listed yet</td></tr>') + '</tbody></table><p class="soft small" style="margin-top:14px">Based on fixtures announced by ' + date(D.built) + '. World Cup knockout matches aren’t included until the teams are known.</p></div></section></div>';
    el('nt').onchange = function () { try { localStorage.setItem('shield-team-' + g, this.value); } catch (e) { /* fine without */ } location.hash = '#/' + g + '/next/' + this.value; };
    return 'How soon can ' + nm(c) + ' win the ' + SHIELDS[g].name + '?';
  };

  // ---------- admin
  pages.admin = function (g) {
    var N = nations(g), h = H[g].holder, pend = F[g].slice(0, 80), comps = {}; M[g].forEach(function (m) { comps[m.comp] = 1; });
    app.innerHTML = '<div class="wrap page"><h1>Add a result</h1><p class="lede">Enter a score and the holder, records, head-to-heads and what-ifs all update at once.</p><p class="soft">This is a test version. Results are saved only in this browser, and there is no login yet.</p>' +
      '<form class="entry" id="f" novalidate><label style="grid-column:1/-1">Use an upcoming fixture<select class="field" id="fx">' + opts(pend.map(function (f) { return [f.id, date(f.date, 'short') + ': ' + nm(f.home) + ' v ' + nm(f.away) + (f.home === h || f.away === h ? ' (shield match)' : '')]; }), '', 'Or fill in the details below') + '</select></label>' +
      '<label>Date<input class="field" type="date" id="fd" required min="' + now(g).slice(0, 4) + '-01-01"></label><label>Home nation<select class="field" id="fh">' + opts(N, '', 'Choose') + '</select></label><label>Home score<input class="field" type="number" id="fs" min="0" max="200" inputmode="numeric"></label><label>Away nation<select class="field" id="fa">' + opts(N, '', 'Choose') + '</select></label><label>Away score<input class="field" type="number" id="ft" min="0" max="200" inputmode="numeric"></label>' +
      '<label>Competition<select class="field" id="fc">' + opts(Object.keys(comps).sort().map(function (k) { return [k, k]; }), 'Test match') + '</select></label><label style="grid-column:span 2">Ground<input class="field" type="text" id="fv" maxlength="90"></label><button class="btn">Save result</button></form><p class="err" id="err" role="alert"></p><div id="done" aria-live="polite"></div>' +
      '<section><h2>Results you’ve added</h2><div id="mine"></div></section></div>';
    function mine() {
      var l = added.filter(function (x) { return x.g === g; });
      el('mine').innerHTML = l.length ? '<table><tbody>' + l.map(function (x) { var m = norm(x); return '<tr><td class="date">' + date(m.date, 'short') + '</td><td>' + esc(nm(m.home)) + ' ' + m.hs + '–' + m.as + ' ' + esc(nm(m.away)) + '</td><td>' + outcome(STEP[g][m.id], g) + '</td><td class="num"><button class="btn quiet" type="button" data-id="' + esc(m.id) + '">Remove</button></td></tr>'; }).join('') + '</tbody></table><p class="more"><button class="btn quiet" type="button" id="dl">Download as a file</button></p>' : '<p class="soft">None yet.</p>';
      el('mine').querySelectorAll('[data-id]').forEach(function (b) { b.onclick = function () { added = added.filter(function (x) { return norm(x).id !== b.dataset.id; }); save(); pages.admin(g); }; });
      if (el('dl')) el('dl').onclick = function () { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(added, null, 1)], { type: 'application/json' })); a.download = 'shield-results.json'; a.click(); };
    }
    el('fx').onchange = function () { var id = this.value, f = pend.filter(function (x) { return x.id === id; })[0]; if (!f) return; el('fd').value = f.date; el('fh').value = f.home; el('fa').value = f.away; el('fc').value = f.comp; el('fv').value = f.venue || ''; el('fs').focus(); };
    el('f').onsubmit = function (e) {
      e.preventDefault(); var x = { g: g, date: el('fd').value, home: el('fh').value, away: el('fa').value, hs: parseInt(el('fs').value, 10), as: parseInt(el('ft').value, 10), comp: el('fc').value, venue: el('fv').value.trim() };
      var bad = !x.date ? 'Choose the date of the match.' : x.date < start(g) ? 'The shield began on ' + date(start(g)) + '. Choose a later date.' : !x.home || !x.away ? 'Choose both nations.' : x.home === x.away ? 'Choose two different nations.' : !(x.hs >= 0) || !(x.as >= 0) ? 'Enter both scores as whole numbers.' : '';
      el('err').textContent = bad; if (bad) return;
      var was = H[g].holder, id = norm(x).id, rev = norm({ g: g, date: x.date, home: x.away, away: x.home, hs: 0, as: 0 }).id;
      if (M[g].some(function (m) { return m.id === rev; })) { el('err').textContent = 'That match is already listed as ' + nm(x.away) + ' v ' + nm(x.home) + '. Swap the two nations to update it.'; return; }
      added = added.filter(function (y) { return norm(y).id !== id; }).concat([x]); save(); pages.admin(g);
      var s = STEP[g][id], is = H[g].holder; el('done').innerHTML = '<div class="answer" style="' + vars(is) + '"><div class="big">' + (!s ? 'Saved. The shield wasn’t at stake in this one.' : was !== is ? esc(nm(is)) + ' now hold the ' + SHIELDS[g].name : 'Saved. ' + esc(nm(is)) + ' still hold the ' + SHIELDS[g].name) + '</div><p><a href="#/' + g + '">See it on the home page</a></p></div>'; el('done').scrollIntoView({ block: 'nearest' });
    };
    mine(); return 'Add a result';
  };

  pages.about = function (g) {
    var c = coverage(g);
    app.innerHTML = '<div class="wrap page"><h1>How the data was put together</h1><p class="lede">Every holder is worked out from scratch: start with the first match, then follow the shield through each Test its holder played.</p>' +
      '<p>If the holder wins or draws, they keep it. If they lose, the winner takes it. That gives ' + num(H[g].steps.length) + ' ' + SHIELDS[g].name + ' matches and ' + H[g].reigns.length + ' reigns from ' + num(M[g].length) + ' Tests.</p>' +
      '<h2>Which matches count</h2><p>Full Tests between national teams. Games against the British and Irish Lions, invitation sides and A teams don’t count. Great Britain’s women held the Utrecht Shield when the team disbanded in 1990, and it passed to England.</p>' +
      '<h2>Player records</h2><p>Someone counts as having played only if they started, are marked as coming on, or scored. Line-ups exist for ' + c.n + ' of ' + c.all + ' ' + SHIELDS[g].name + ' matches, and ' + c.ln + ' of ' + c.late + ' since 2009. Older totals are minimums.</p><p>Points use the scoring values of the time: a try was worth 3 points until 1971, 4 until 1992 and 5 since.</p>' +
      '<h2>Sources</h2><p>Compiled on ' + date(D.built) + ' from English and German Wikipedia, with each match cross-checked between pages where possible. Match pages link to their sources. Text and data from Wikipedia are shared under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. The typefaces Big Shoulders Display, Public Sans, Besley, Cabin, Caprasimo, League Gothic, Milonga, Roboto Serif, Sorts Mill Goudy and UnifrakturCook are used under the SIL Open Font License, and Bedstead is in the public domain.</p><h2>The period looks</h2><p>Turn on “Change the look with the date”, under the dial, and the site dresses for the date on the dial: ' + LOOK.list.slice(0, -1).map(function (l) { return l[2] + ' to ' + (l[0].slice(5) === '01-01' ? +l[0].slice(0, 4) - 1 : l[0].slice(0, 4)); }).join(', ') + ', and today’s look since.</p></div>';
    return 'How the data was put together';
  };

  // ---------- routing
  var cur = { g: 'm' }, NAV = [['', 'The shield'], ['players', 'Players', 'players'], ['search', 'Matches'], ['h2h', 'Head-to-head', 'h2h'], ['whatif', 'What if?', 'whatif'], ['next', 'My team’s next chance', 'next'], ['admin', 'Add a result', 'admin']];
  var PARENT = { date: '', match: 'search', reigns: '', nation: 'h2h', player: 'players' }, KEEP = ['search', 'h2h', 'players', 'whatif', 'next', 'admin', 'about'], NEEDS = { players: 'players', player: 'players', h2h: 'h2h', whatif: 'whatif', next: 'next', admin: 'admin' };
  // ---------- features: features.js lists those hidden on the published site; the Features page tries them on or off in this browser
  var FEATURES = [], tried = {}; try { tried = JSON.parse(localStorage.getItem('shield-features') || '{}') || {}; } catch (e) { tried = {}; }
  var HOOKS = {}; function hook(pg, f) { (HOOKS[pg] = HOOKS[pg] || []).push(f); } // extra sections other scripts add to a page once it is drawn
  function on(k) { if (!k) return true; if (tried[k] != null) return !!tried[k]; return (window.ShieldHidden || []).indexOf(k) < 0; }
  function feature(k, name, about, group) { FEATURES.push({ k: k, name: name, about: about, group: group }); }
  function tryFeature(k, v) { tried[k] = v; try { localStorage.setItem('shield-features', JSON.stringify(tried)); } catch (e) { /* this tab only */ } }
  function route() {
    stop(); tip.hidden = true; if (cur.dial) cur.dial.stop(); cur.dial = cur.redress = cur.redraw = null; closeSuggest();
    var p = location.hash.replace(/^#\/?/, '').split('/').map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } }), g = p[0] === 'w' ? 'w' : 'm', page = pages[p[1] || ''] && on(NEEDS[p[1]]) ? p[1] || '' : '', og = g === 'm' ? 'w' : 'm';
    cur.g = g; cur.page = page; var here = PARENT[page] !== undefined ? PARENT[page] : page, keep = KEEP.indexOf(page) > -1 ? '/' + page : '';
    el('brandname').textContent = SHIELDS[g].name; el('brandtag').textContent = (g === 'w' ? 'Women’s rugby’s' : 'Rugby union’s') + ' lineal world title'; el('brand').href = '#/' + g;
    document.querySelectorAll('[data-to]').forEach(function (a) { a.href = '#/' + g + '/' + a.dataset.to; });
    el('switch').innerHTML = ['m', 'w'].map(function (k) { return '<a href="#/' + k + keep + '"' + (k === g ? ' aria-current="true"' : '') + '>' + SHIELDS[k].who + '</a>'; }).join('');
    el('nav').innerHTML = NAV.filter(function (n) { return on(n[2]); }).map(function (n) { return '<a href="#/' + g + (n[0] ? '/' + n[0] : '') + '"' + (n[0] === here ? ' aria-current="page"' : '') + '>' + n[1] + '</a>'; }).join('');
    if (page !== 'search') el('q').value = '';
    if (page !== '' && page !== 'date' && page !== 'match') dress(null);
    var t = pages[page](g, p.slice(2)); (HOOKS[page] || []).forEach(function (f) { f(g, p.slice(2)); }); (HOOKS['*'] || []).forEach(function (f) { f(g, page, p.slice(2), t); }); document.title = t + (page ? ' | ' + SHIELDS[g].name : ''); scrollTo(0, 0);
  }
  // ---------- suggestions as you type: players first, then nations and dates
  var sug = el('suggest'), picks = [], pick = -1;
  function closeSuggest() { sug.hidden = true; pick = -1; el('q').setAttribute('aria-expanded', 'false'); el('q').removeAttribute('aria-activedescendant'); }
  function suggest() {
    var text = el('q').value.trim(), g = cur.g, og = g === 'm' ? 'w' : 'm', w = Q.fold(text).split(/\s+/).filter(Boolean); picks = []; pick = -1;
    if (text.length < 2) return closeSuggest();
    var q = Q.parse(text, D.teams, local());
    function add(k) { players(k).list.filter(function (p) { return Q.nameHit(w, p.name); }).sort(function (a, b) { return b.n - a.n; }).slice(0, k === g ? 6 : 2).forEach(function (p) { picks.push(['#/' + k + '/player/' + p.id, sw(p.team) + '<b>' + esc(p.name) + '</b>', esc(nm(p.team)) + (k === g ? '' : ', ' + SHIELDS[k].name) + ', ' + plural(p.n, 'shield game') + (p.pts ? ', ' + plural(p.pts, 'point') : '')]); }); }
    if (!q.day) { add(g); add(og); }
    if (q.day && q.day >= start(g) && q.day <= now(g)) { var r = S.at(H[g], q.day); picks.unshift(['#/' + g + '/date/' + q.day, sw(r.team) + '<b>' + esc(nm(r.team)) + '</b>', 'held the shield on ' + date(q.day)]); }
    if (q.nations.length === 2) picks.unshift(['#/' + g + '/h2h/' + q.nations.join('/'), '<b>' + esc(q.nations.map(nm).join(' v ')) + '</b>', 'Head-to-head']);
    if (q.nations.length === 1 && !q.rest) picks.unshift(['#/' + g + '/nation/' + q.nations[0], sw(q.nations[0]) + '<b>' + esc(nm(q.nations[0])) + '</b>', 'Nation']);
    var fx = finds(text, q, g);
    fx.filter(function (f) { return !f.low; }).reverse().forEach(function (f) { picks.unshift([f.href, '<b>' + esc(f.title) + '</b>', esc(f.about)]); });
    fx.filter(function (f) { return f.low; }).slice(0, 3).forEach(function (f) { picks.push([f.href, '<b>' + esc(f.title) + '</b>', esc(f.about)]); });
    picks.push(['#/' + g + '/search/' + encodeURIComponent(text), 'Search for “' + esc(text) + '”', '']);
    sug.innerHTML = picks.map(function (p, i) { return '<a id="sg' + i + '" role="option" aria-selected="false" tabindex="-1" href="' + p[0] + '"><span>' + p[1] + '</span><span class="soft">' + p[2] + '</span></a>'; }).join('');
    sug.hidden = false; el('q').setAttribute('aria-expanded', 'true');
  }
  el('q').addEventListener('input', suggest); el('q').addEventListener('focus', function () { if (this.value && cur.page !== 'search') suggest(); });
  el('q').addEventListener('keydown', function (e) {
    if (e.key === 'Escape') return closeSuggest(); if (sug.hidden || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && !(e.key === 'Enter' && pick > -1))) return; e.preventDefault();
    if (e.key === 'Enter') { location.hash = picks[pick][0]; return closeSuggest(); }
    if (sug.children[pick]) sug.children[pick].setAttribute('aria-selected', 'false'); pick = (pick + (e.key === 'ArrowDown' ? 1 : -1) + picks.length) % picks.length;
    sug.children[pick].setAttribute('aria-selected', 'true'); this.setAttribute('aria-activedescendant', 'sg' + pick);
  });
  document.addEventListener('pointerdown', function (e) { if (!el('search').contains(e.target)) closeSuggest(); });
  sug.addEventListener('click', closeSuggest);
  addEventListener('resize', function () { if (cur.redraw) cur.redraw(); });
  el('search').onsubmit = function (e) { e.preventDefault(); closeSuggest(); location.hash = '#/' + cur.g + '/search/' + encodeURIComponent(el('q').value.trim()); };
  addEventListener('hashchange', function () { route(); app.focus({ preventScroll: true }); });
  document.addEventListener('pointermove', function (e) {
    var t = e.target; if (t && t.dataset && t.dataset.r != null && t.tagName === 'I') showTip(e, reignTip(H[cur.g].reigns[t.dataset.r], cur.g)); else if (t && t.dataset && t.dataset.tip) showTip(e, t.dataset.tip); else tip.hidden = true;
  });
  // the other scripts (map, quiz and the rest) add their pages through this, then the first page is drawn
  window.ShieldApp = { D: D, S: S, Q: Q, SHIELDS: SHIELDS, M: M, H: H, F: F, STEP: STEP, cur: cur, pages: pages, NAV: NAV, PARENT: PARENT, KEEP: KEEP, NEEDS: NEEDS, FEATURES: FEATURES, on: on, feature: feature, hook: hook, tryFeature: tryFeature, app: app,
    el: el, esc: esc, nm: nm, pad: pad, local: local, num: num, plural: plural, MON: MON, WD: WD, date: date, span: span, kit: kit, emblem: emblem, FINDS: FINDS, ink: ink, lum: lum, vars: vars, sw: sw, team: team, opts: opts, now: now, start: start,
    scoreOf: scoreOf, outcome: outcome, row: row, table: table, story: story, totals: totals, showTip: showTip, reignTip: reignTip, look: look, dress: dress, periodSwitch: periodSwitch, players: players, scorers: scorers,
    matchCard: matchCard, worth: worth, nations: nations, sideName: sideName, reignTable: reignTable, playerTable: playerTable, coverage: coverage, route: route, stop: stop, LOOK: LOOK };
  document.addEventListener('DOMContentLoaded', function () { load(); rebuild(); route(); });
})();
