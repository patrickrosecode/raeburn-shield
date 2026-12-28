/* Other teams: the British & Irish Lions, the Barbarians, invitation sides, and clubs, provinces and counties.
   Every match a nation played against one of them. Only a Test between two nations moves the shield, so none of
   these ever do, even when the holders lose. Data: site/special.js (tools/special.py), through ShieldApp.special. */
(function () {
  'use strict';
  var A = window.ShieldApp, D = A.D, esc = A.esc, nm = A.nm, date = A.date, el = A.el, fold = A.Q.fold;
  A.feature('lions', 'The Lions', 'Every match the British & Irish Lions have played against a nation, tour by tour, and how they did against the holders.', 'History', 'lions');
  A.feature('holders', 'The holders against other teams', 'Every match the holders played against the Lions, the Barbarians, an invitation side or a club, won or lost.', 'History', 'holders');
  A.feature('others', 'Barbarians, clubs and invitation sides', 'Every match a nation played against the Barbarians, a club, a province or an invitation side, with a page for each side.', 'History', 'clubs');
  var at = A.NAV.map(function (n) { return n[0]; }).indexOf('more');
  A.NAV.splice(at < 0 ? A.NAV.length - 1 : at, 0, ['lions', 'Lions & clubs', 'lions']);

  var K = {
    lions: { feat: 'lions', path: 'lions', tab: 'The Lions', title: 'The British & Irish Lions', head: 'Lions', who: 'the Lions', logo: 'BIL', years: true,
      lede: 'The Lions are picked from England, Ireland, Scotland and Wales, and tour South Africa, New Zealand and Australia in turn. The Lions aren’t a nation, so their matches can’t move the shield, not even when they beat the holders. Here is every match they have played against a nation.' },
    barbarians: { feat: 'others', path: 'barbarians', tab: 'The Barbarians', title: 'The Barbarians', head: 'Barbarians', who: 'the Barbarians', logo: 'BAR',
      lede: 'The Barbarians are an invitation club: players from any country, asked to play attacking rugby. A touring nation often meets them at the end of its tour. They aren’t a nation, so their matches can’t move the shield, not even when they beat the holders.' },
    club: { feat: 'others', path: 'clubs', tab: 'Clubs and provinces', title: 'Clubs and provinces', one: 'Club or province',
      lede: 'Clubs, provinces, counties and regional sides that have played a touring nation. They can’t take the shield, but some have beaten the holders.' },
    invitation: { feat: 'others', path: 'invitation', tab: 'Invitation sides', title: 'Invitation sides', one: 'Invitation side',
      lede: 'Select and invitation sides, combined teams and second national teams such as England A that have played a nation. They can’t take the shield, but some have beaten the holders.' }
  };
  var ORDER = ['lions', 'barbarians', 'club', 'invitation'];
  var WHY = 'Only a Test between two nations can move the shield, so none of these matches count, not even when the holders lost.';
  var SOURCE = 'From Wikipedia’s pages on tours, on the Lions and on the Barbarians. Where a page gives only a score, it is read the way round its Tests show; rows that can’t be told are left out, so older tours are less complete.';

  // ---------- the data, from the other side's point of view
  function sc(x) { return x.s ? x.s[1] + '–' + x.s[0] : ''; }
  function res(x) { return x.r === 'L' ? 'Won' : x.r === 'W' ? 'Lost' : 'Drew'; }
  function cls(x) { return x.r === 'L' ? 'took' : x.r === 'W' ? 'lost' : ''; }
  function times(n) { return n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'; }
  function tally(l) { var t = { w: 0, d: 0, l: 0 }; l.forEach(function (x) { t[x.r === 'L' ? 'w' : x.r === 'W' ? 'l' : 'd']++; }); return t; }
  function games(g, k) { return A.special(g).filter(function (x) { return x.k === k; }); }

  // one side under the many ways pages write it: "Cardiff RFC" and "Cardiff", "NSW Waratahs" and "New South Wales"
  function base(n) {
    n = n.replace(/\s+(RFC|RFU|RU|R\.F\.C\.|Rugby Football Union|Rugby Football Club|Rugby Union|Rugby Club|Rugby|F\.?C\.?)$/i, '').trim();
    n = n.replace(/^NSW\b/, 'New South Wales').replace(/^(A\.C\.T\.|Australian Capital Territory)$/, 'ACT');
    if (/^(New South Wales )?Waratahs$/.test(n)) n = 'New South Wales';
    if (/^(Queensland )?Reds$/.test(n)) n = 'Queensland';
    if (n === 'Lions') n = 'Lions (Johannesburg)';  // South Africa's franchise, not the British & Irish Lions
    return n;
  }
  function skey(n) { return fold(base(n)).replace(/[^a-z0-9]/g, ''); }
  function most(o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a] || a.localeCompare(b); })[0]; }
  var SIDES = {};
  function sides(g) {
    if (SIDES[g]) return SIDES[g];
    var by = {};
    A.special(g).forEach(function (x) {
      if (x.k === 'lions') return;
      var k = x.k === 'barbarians' ? 'barbarians' : skey(x.o), s = by[k] || (by[k] = { key: k, list: [], names: {}, kinds: {}, wikis: {} });
      s.list.push(x); s.names[base(x.o)] = (s.names[base(x.o)] || 0) + 1; s.kinds[x.k] = (s.kinds[x.k] || 0) + 1; if (x.w) s.wikis[x.w] = (s.wikis[x.w] || 0) + 1;
    });
    Object.keys(by).forEach(function (k) { var s = by[k]; s.name = k === 'barbarians' ? 'The Barbarians' : most(s.names); s.k = most(s.kinds); s.wiki = most(s.wikis) || ''; });
    return (SIDES[g] = by);
  }
  function list(o) { return Object.keys(o).map(function (k) { return o[k]; }); }
  function the(name) { return A.the ? A.the(name) : name; }

  // ---------- pieces
  function tabs(g, cur) {
    var on = ORDER.filter(function (k) { return A.on(K[k].feat); }), t = (A.on('holders') && on.length ? [['holders', 'holders', 'The holders']] : []).concat(on.map(function (k) { return [k, K[k].path, K[k].tab]; }));
    return t.length < 2 ? '' : '<nav class="chips sidetabs" aria-label="Other teams">' + t.map(function (x) { return '<a href="#/' + g + '/' + x[1] + '"' + (x[0] === cur ? ' aria-current="page"' : '') + '>' + x[2] + '</a>'; }).join('') + '</nav>';
  }
  function src(x) { return A.on('wiki') && x.p ? ' <a class="src" href="https://en.wikipedia.org/wiki/' + encodeURIComponent(x.p.replace(/ /g, '_')) + '" title="Source: ' + esc(x.p) + '">Source</a>' : ''; }
  function table(g, l, head) {
    return '<div class="scroll"><table class="lionst" data-csv="1"><thead><tr><th>Date</th><th>Against</th><th class="score">' + esc(head) + '</th><th>Result</th><th>Ground</th></tr></thead><tbody>' + l.map(function (x) {
      return '<tr' + (x.holders ? ' class="held"' : '') + '><td class="date"><a href="#/' + g + '/date/' + x.d + '" title="Who held the shield that day">' + date(x.d, 'short') + '</a></td>' +
        '<td><span class="team">' + (A.emblem(x.t, g) || '') + '<a href="#/' + g + '/nation/' + x.t + '">' + esc(nm(x.t)) + '</a></span>' + (x.holders ? ' <span class="tag">Holders</span>' : '') + '</td>' +
        '<td class="score">' + sc(x) + '</td><td class="' + cls(x) + '">' + res(x) + '</td><td>' + esc(x.v || '') + src(x) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  // one spreadsheet for every row shown
  function csv(btn, rows, file) {
    if (!btn) return;
    btn.onclick = function () {
      var out = rows().map(function (tr) { return [].map.call(tr.children, function (c) { var v = c.textContent.replace(/\s*Source$/, '').replace(/\s+/g, ' ').trim(); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); });
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + out.join('\r\n')], { type: 'text/csv' })); a.download = file() + '.csv'; a.click();
    };
  }
  function csvButton() { return A.on('csv') ? '<button type="button" class="csv" id="scsv">Download as a spreadsheet</button>' : ''; }
  function tableRows() { return [].slice.call(A.app.querySelectorAll('#llist tr')).filter(function (tr, i) { return i === 0 || !tr.querySelector('th'); }); }

  // a line for each nation met more than once that year, and one for the holders met
  function summary(g, l) {
    var by = {}, out = [];
    l.forEach(function (x) { (by[x.t] = by[x.t] || []).push(x); });
    Object.keys(by).forEach(function (c) {
      var m = by[c], t = tally(m), n = esc(nm(c));
      if (m.length > 1) out.push((t.w > t.l ? 'Won the series against ' + n : t.w < t.l ? 'Lost the series to ' + n : 'Drew the series with ' + n) + ' ' + t.w + '–' + t.l + (t.d ? ', with ' + (t.d === 1 ? 'one draw' : t.d + ' draws') : '') + '.');
      var h = m.filter(function (x) { return x.holders; }), hw = h.filter(function (x) { return x.r === 'L'; }).length;
      if (h.length) out.push(n + ' held the ' + A.SHIELDS[g].name + (hw ? '. They were beaten ' + times(hw) + ', but the shield stayed with ' + n + '.' : ' and kept it.'));
    });
    return out.join(' ');
  }

  // ---------- one team's matches: the Lions and the Barbarians, and each club or invitation side
  // o: { kind, l, title, logo, lede, head, years, file, back }
  function teamPage(g, args, o) {
    var l = o.l, st = { f: args[0] && /^[A-Z]{3}$/.test(args[0]) ? args[0] : '' };
    var t = tally(l), h = l.filter(function (x) { return x.holders; }), ht = tally(h), count = {};
    l.forEach(function (x) { count[x.t] = (count[x.t] || 0) + 1; });
    var main = Object.keys(count).filter(function (c) { return count[c] >= 3; }).sort(function (a, b) { return count[b] - count[a]; }).slice(0, 6);
    if (st.f && !count[st.f]) st.f = '';
    var chips = l.length < 8 ? [] : [['', 'All']].concat(h.length ? [['holders', 'Against the holders']] : []).concat(main.map(function (c) { return [c, nm(c)]; })).concat(Object.keys(count).length > main.length && main.length ? [['others', 'Others']] : []);
    A.app.innerHTML = '<div class="wrap page sidepage">' + tabs(g, o.kind) + '<div class="titled">' + (o.logo ? A.emblem(o.logo, 'm', 'l') : '') + '<h1>' + esc(o.title) + '</h1></div>' +
      '<p class="lede">' + o.lede + '</p>' +
      '<dl class="figs"><div><dt>Matches</dt><dd>' + l.length + '</dd></div><div><dt>Won</dt><dd>' + t.w + '</dd></div><div><dt>Drawn</dt><dd>' + t.d + '</dd></div><div><dt>Lost</dt><dd>' + t.l + '</dd></div>' +
      '<div><dt>Against the holders</dt><dd>' + h.length + '</dd></div><div><dt>Beat the holders</dt><dd>' + ht.w + '</dd></div></dl>' +
      (chips.length ? '<div class="chips" role="group" aria-label="Show">' + chips.map(function (c) { return '<button type="button" class="chip" data-f="' + c[0] + '" aria-pressed="false">' + esc(c[1]) + '</button>'; }).join('') + '</div>' : '') +
      '<div id="llist"></div>' + csvButton() + '<p class="soft small">' + SOURCE + ' Scores are ' + esc(o.whose) + ' first.' + (o.back || '') + '</p></div>';
    function draw() {
      var f = st.f, pick = l.filter(function (x) { return !f || (f === 'holders' ? x.holders : f === 'others' ? main.indexOf(x.t) < 0 : x.t === f); });
      if (o.years) {
        var years = {};
        pick.forEach(function (x) { (years[x.d.slice(0, 4)] = years[x.d.slice(0, 4)] || []).push(x); });
        el('llist').innerHTML = Object.keys(years).sort().reverse().map(function (y) { var s = summary(g, years[y]); return '<section class="tour"><h2>' + y + '</h2>' + (s ? '<p>' + s + '</p>' : '') + table(g, years[y], o.head) + '</section>'; }).join('') || '<p>No matches.</p>';
      } else el('llist').innerHTML = pick.length ? '<div class="tour">' + table(g, pick.slice().reverse(), o.head) + '</div>' : '<p>No matches.</p>';
      A.app.querySelectorAll('.sidepage .chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.f === f)); });
    }
    A.app.querySelectorAll('.sidepage .chip').forEach(function (b) { b.onclick = function () { st.f = b.dataset.f; draw(); }; });
    draw();
    csv(el('scsv'), tableRows, function () { return o.file + (st.f ? '-' + st.f.toLowerCase() : ''); });
    return st.f && D.teams[st.f] ? nm(st.f) + ' and ' + o.title : o.title;
  }
  function none(g, k, text) {
    A.app.innerHTML = '<div class="wrap page sidepage">' + tabs(g, k) + '<h1>' + K[k].title + '</h1><p class="lede">' + text + '</p><p><a href="#/m/' + K[k].path + '">' + K[k].title + ' and the Raeburn Shield</a></p></div>';
    return K[k].title;
  }

  A.page('lions', 'lions', function (g, args) {
    var l = games(g, 'lions');
    if (!l.length) return none(g, 'lions', 'The Lions haven’t played a women’s Test, so there’s nothing here for the ' + A.SHIELDS[g].name + ' yet.');
    return teamPage(g, args, { kind: 'lions', l: l, title: K.lions.title, logo: 'BIL', lede: K.lions.lede, head: 'Lions', whose: 'the Lions’', years: true, file: 'british-irish-lions' });
  }, 'lions');
  A.page('barbarians', 'others', function (g, args) {
    var l = games(g, 'barbarians');
    if (!l.length) return none(g, 'barbarians', 'We haven’t found a women’s match between the Barbarians and a nation yet.');
    return teamPage(g, args, { kind: 'barbarians', l: l, title: K.barbarians.title, logo: 'BAR', lede: K.barbarians.lede, head: 'Barbarians', whose: 'the Barbarians’', file: 'barbarians' });
  }, 'lions');

  // ---------- the holders against other teams: every match, won or lost, decade by decade
  function opp(g, x) {
    var name = x.k === 'lions' ? 'British & Irish Lions' : x.k === 'barbarians' ? 'Barbarians' : base(x.o);
    var to = x.k === 'lions' ? 'lions' : x.k === 'barbarians' ? 'barbarians' : 'side/' + skey(x.o);
    return '<span class="team">' + (K[x.k].logo ? A.emblem(K[x.k].logo, 'm') : '') + (A.on(K[x.k].feat) ? '<a href="#/' + g + '/' + to + '">' + esc(name) + '</a>' : esc(name)) + '</span>';
  }
  A.page('holders', 'holders', function (g) {
    var kinds = ORDER.filter(function (k) { return A.on(K[k].feat); });
    var l = A.special(g).filter(function (x) { return x.holders && kinds.indexOf(x.k) > -1; }), st = { r: '', k: '' };
    if (!l.length) { A.app.innerHTML = '<div class="wrap page sidepage">' + tabs(g, 'holders') + '<h1>The holders against other teams</h1><p class="lede">We haven’t found a match between the holders of the ' + A.SHIELDS[g].name + ' and a side that isn’t a nation yet.</p></div>'; return 'The holders against other teams'; }
    var won = l.filter(function (x) { return x.r === 'W'; }).length, drew = l.filter(function (x) { return x.r === 'D'; }).length, by = {}, most = {};
    l.forEach(function (x) { by[x.k] = (by[x.k] || 0) + 1; most[x.t] = (most[x.t] || 0) + 1; });
    var top = Object.keys(most).sort(function (a, b) { return most[b] - most[a]; })[0];
    A.app.innerHTML = '<div class="wrap page sidepage">' + tabs(g, 'holders') + '<h1>The holders against other teams</h1>' +
      '<p class="lede">Every match the holders of the ' + A.SHIELDS[g].name + ' played against a side that isn’t a nation: the Lions, the Barbarians, invitation sides and clubs. They kept the shield every time, won or lost, because only a Test between two nations can move it.</p>' +
      '<dl class="figs"><div><dt>Matches</dt><dd>' + l.length + '</dd></div><div><dt>Holders won</dt><dd>' + won + '</dd></div><div><dt>Drawn</dt><dd>' + drew + '</dd></div><div><dt>Holders lost</dt><dd>' + (l.length - won - drew) + '</dd></div><div><dt>Most often</dt><dd>' + esc(nm(top)) + ', ' + most[top] + '</dd></div></dl>' +
      '<div class="chips" role="group" aria-label="Result"><button type="button" class="chip" data-r="" aria-pressed="true">Every result</button><button type="button" class="chip" data-r="W" aria-pressed="false">Holders won</button><button type="button" class="chip" data-r="LD" aria-pressed="false">Holders lost or drew</button></div>' +
      '<div class="chips" role="group" aria-label="Kind of side"><button type="button" class="chip" data-k="" aria-pressed="true">Every kind of side</button>' + kinds.filter(function (k) { return by[k]; }).map(function (k) { return '<button type="button" class="chip" data-k="' + k + '" aria-pressed="false">' + K[k].tab + ' (' + by[k] + ')</button>'; }).join('') + '</div>' +
      '<div id="llist"></div>' + csvButton() + '<p class="soft small">' + SOURCE + ' Scores are the holders’ first.' + (A.on('beaten') ? ' <a href="#/' + g + '/beaten">Only the defeats and draws</a>' : '') + '</p></div>';
    function draw() {
      var pick = l.filter(function (x) { return (!st.r || st.r.indexOf(x.r) > -1) && (!st.k || x.k === st.k); }), dec = {};
      pick.forEach(function (x) { var d = x.d.slice(0, 3) + '0s'; (dec[d] = dec[d] || []).push(x); });
      el('llist').innerHTML = Object.keys(dec).sort().reverse().map(function (d) {
        return '<section class="tour"><h2>' + d + '</h2><div class="scroll"><table class="lionst holderst" data-csv="1"><thead><tr><th>Date</th><th>Holders</th><th>Against</th><th class="score">Score</th><th>Result</th><th>Ground</th></tr></thead><tbody>' + dec[d].slice().reverse().map(function (x) {
          return '<tr class="r' + x.r + '"><td class="date"><a href="#/' + g + '/date/' + x.d + '">' + date(x.d, 'short') + '</a></td><td><span class="team">' + (A.emblem(x.t, g) || '') + '<a href="#/' + g + '/nation/' + x.t + '">' + esc(nm(x.t)) + '</a></span></td><td>' + opp(g, x) + '</td>' +
            '<td class="score">' + (x.s ? x.s[0] + '–' + x.s[1] : '') + '</td><td class="' + (x.r === 'W' ? 'took' : x.r === 'L' ? 'lost' : '') + '">' + (x.r === 'W' ? 'Won' : x.r === 'L' ? 'Lost' : 'Drew') + '</td><td>' + esc(x.v || '') + src(x) + '</td></tr>';
        }).join('') + '</tbody></table></div></section>';
      }).join('') || '<p>No matches.</p>';
      A.app.querySelectorAll('.sidepage .chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.r != null ? b.dataset.r === st.r : b.dataset.k === st.k)); });
    }
    A.app.querySelectorAll('.sidepage .chip').forEach(function (b) { b.onclick = function () { if (b.dataset.r != null) st.r = b.dataset.r; else st.k = b.dataset.k; draw(); }; });
    draw();
    csv(el('scsv'), tableRows, function () { return 'holders-against-other-teams'; });
    return 'The holders against other teams';
  }, 'lions');

  // ---------- every club, or every invitation side: one row each, and a page each
  function listPage(g, args, kind) {
    var c = K[kind], nat = args[0] && D.teams[args[0]] ? args[0] : '', st = { q: '', sort: 'n' };
    var all = list(sides(g)).filter(function (s) { return s.k === kind; });
    if (!all.length) return none(g, kind, 'We haven’t found any for the ' + A.SHIELDS[g].name + ' yet.');
    var nats = {}; all.forEach(function (s) { s.list.forEach(function (x) { nats[x.t] = 1; }); });
    var rows = all.map(function (s) {
      var l = nat ? s.list.filter(function (x) { return x.t === nat; }) : s.list; if (!l.length) return null;
      return { s: s, l: l, t: tally(l), h: l.filter(function (x) { return x.holders && x.r === 'L'; }).length, from: l[0].d.slice(0, 4), to: l[l.length - 1].d.slice(0, 4) };
    }).filter(Boolean);
    var n = rows.reduce(function (a, r) { return a + r.l.length; }, 0), w = rows.reduce(function (a, r) { return a + r.t.w; }, 0), hb = rows.reduce(function (a, r) { return a + r.h; }, 0);
    A.app.innerHTML = '<div class="wrap page sidepage">' + tabs(g, kind) + '<h1>' + c.title + (nat ? ' against ' + esc(nm(nat)) : '') + '</h1><p class="lede">' + c.lede + ' ' + WHY + '</p>' +
      '<dl class="figs"><div><dt>Sides</dt><dd>' + rows.length + '</dd></div><div><dt>Matches</dt><dd>' + n + '</dd></div><div><dt>Won by these sides</dt><dd>' + w + '</dd></div><div><dt>Beat the holders</dt><dd>' + hb + '</dd></div></dl>' +
      '<div class="filters"><label class="wide">Find a side<input class="field" id="sq" type="search" autocomplete="off"></label><label>Against<select class="field" id="sn"><option value="">Every nation</option>' +
      Object.keys(nats).sort(function (a, b) { return nm(a).localeCompare(nm(b)); }).map(function (k) { return '<option value="' + k + '"' + (k === nat ? ' selected' : '') + '>' + esc(nm(k)) + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="chips" role="group" aria-label="Sort by"><button type="button" class="chip" data-s="n" aria-pressed="true">Most matches</button><button type="button" class="chip" data-s="w" aria-pressed="false">Most wins</button><button type="button" class="chip" data-s="h" aria-pressed="false">Beat the holders</button><button type="button" class="chip" data-s="a" aria-pressed="false">A to Z</button></div>' +
      '<div id="slist"></div>' + csvButton() + '<p class="soft small">' + SOURCE + ' Won, drawn and lost are the side’s own results.</p></div>';
    function draw() {
      var q = fold(st.q).trim(), pick = rows.filter(function (r) { return !q || fold(r.s.name).indexOf(q) > -1; });
      pick.sort(function (a, b) { return st.sort === 'a' ? a.s.name.localeCompare(b.s.name) : (st.sort === 'w' ? b.t.w - a.t.w : st.sort === 'h' ? b.h - a.h : 0) || b.l.length - a.l.length || a.s.name.localeCompare(b.s.name); });
      if (st.sort === 'h') pick = pick.filter(function (r) { return r.h; });
      el('slist').innerHTML = pick.length ? '<div class="scroll"><table class="sidelist clublist" data-csv="1"><thead><tr><th>Side</th><th class="num">Played</th><th class="num">Won</th><th class="num">Drawn</th><th class="num">Lost</th><th class="num">Beat the holders</th><th>Years</th></tr></thead><tbody>' + pick.map(function (r) {
        return '<tr><td><a href="#/' + g + '/side/' + r.s.key + '">' + esc(r.s.name) + '</a></td><td class="num">' + r.l.length + '</td><td class="num">' + r.t.w + '</td><td class="num">' + r.t.d + '</td><td class="num">' + r.t.l + '</td><td class="num">' + (r.h || '') + '</td><td>' + (r.from === r.to ? r.from : r.from + '–' + r.to) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<p>No sides match “' + esc(st.q) + '”.</p>';
      A.app.querySelectorAll('.sidepage .chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.s === st.sort)); });
    }
    A.app.querySelectorAll('.sidepage .chip').forEach(function (b) { b.onclick = function () { st.sort = b.dataset.s; draw(); }; });
    el('sq').oninput = function () { st.q = this.value; draw(); };
    el('sn').onchange = function () { location.hash = '#/' + g + '/' + c.path + (this.value ? '/' + this.value : ''); };
    draw();
    csv(el('scsv'), function () { return [].slice.call(A.app.querySelectorAll('#slist tr')); }, function () { return c.path + (nat ? '-' + nat.toLowerCase() : ''); });
    return c.title + (nat ? ' against ' + nm(nat) : '');
  }
  A.page('clubs', 'others', function (g, args) { return listPage(g, args, 'club'); }, 'lions');
  A.page('invitation', 'others', function (g, args) { return listPage(g, args, 'invitation'); }, 'lions');

  A.page('side', 'others', function (g, args) {
    var s = sides(g)[args[0]];
    if (!s) { A.app.innerHTML = '<div class="wrap page sidepage">' + tabs(g, 'club') + '<h1>Side not found</h1><p class="lede">There’s no side at this address for the ' + A.SHIELDS[g].name + '. <a href="#/' + g + '/clubs">Every club and province</a></p></div>'; return 'Side not found'; }
    if (s.key === 'barbarians') { location.replace('#/' + g + '/barbarians'); return K.barbarians.title; }
    var t = tally(s.list), beat = s.list.filter(function (x) { return x.holders && x.r === 'L'; }), name = esc(s.name);
    var lede = name + ' played a nation ' + times(s.list.length) + ': won ' + t.w + ', drew ' + t.d + ' and lost ' + t.l + '.' +
      (beat.length ? ' They beat the holders ' + times(beat.length) + (beat.length <= 3 ? ' (' + beat.map(function (x) { return esc(nm(x.t)) + ', ' + date(x.d); }).join('; ') + ')' : '') + ', but the shield stayed where it was, because only a Test between two nations can move it.' : ' ' + WHY) +
      (A.on('wiki') && s.wiki ? ' <a href="https://en.wikipedia.org/wiki/' + encodeURIComponent(s.wiki.replace(/ /g, '_')) + '">' + esc(s.name) + ' on Wikipedia</a>' : '');
    A.trail = [['lions', 'Lions & clubs'], [K[s.k].path, K[s.k].tab]];
    return teamPage(g, args.slice(1), { kind: s.k, l: s.list, title: s.name, lede: lede, head: 'Score', whose: s.name + '’s', file: s.key, back: ' <a href="#/' + g + '/' + K[s.k].path + '">Every ' + (s.k === 'club' ? 'club and province' : 'invitation side') + '</a>' });
  }, 'lions');

  // ---------- search: the pages by name, and each side by its name
  function nat1(q) { return q.nations.length === 1 ? '/' + q.nations[0] : ''; }
  A.FINDS.push({ rx: /\bnon ?(?:international|test|nation)|\bholders?\b.*\b(?:clubs?|lions|barbarians|other (?:teams|sides))\b|\b(?:clubs?|lions|barbarians)\b.*\bholders?\b/, feat: 'holders', title: 'The holders against other teams', about: 'Every match the holders played against a side that isn’t a nation', path: function () { return 'holders'; } });
  A.FINDS.push({ rx: /\blions?\b|\bbritish (?:and|&) irish\b|\bbritish isles\b/, feat: 'lions', title: 'The British & Irish Lions', about: 'Every match against a nation', path: function (g, q) { return 'lions' + nat1(q); } });
  A.FINDS.push({ rx: /\bbarbarians?\b|\bbaa ?baas?\b/, feat: 'others', title: 'The Barbarians', about: 'Every match against a nation', path: function (g, q) { return 'barbarians' + nat1(q); } });
  A.FINDS.push({ rx: /\bclubs?\b|\bprovinces?\b|\bcounties\b/, feat: 'others', title: 'Clubs and provinces', about: 'Every club that has played a nation', path: function (g, q) { return 'clubs' + nat1(q); } });
  A.FINDS.push({ rx: /\binvitation\b|\bworld xv\b|\bselect xv\b/, feat: 'others', title: 'Invitation sides', about: 'Every invitation side that has played a nation', path: function (g, q) { return 'invitation' + nat1(q); } });
  A.FINDS.push({ feat: 'others', list: function (t, q, g) {
    t = t.replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); if (t.length < 4) return [];
    var words = t.split(' ');
    return list(sides(g)).filter(function (s) {
      if (s.key === 'barbarians') return false;
      var n = fold(s.name).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(), nw = n.split(' ');
      // the whole name typed, or (when no nation was named) every word typed starting a word of the name
      return (' ' + t + ' ').indexOf(' ' + n + ' ') > -1 || (!q.nations.length && words.every(function (w) { return nw.some(function (x) { return x.indexOf(w) === 0; }); }));
    }).sort(function (a, b) { return b.list.length - a.list.length; }).slice(0, 3).map(function (s) {
      return { path: 'side/' + s.key, title: s.name, about: K[s.k].one + ', ' + A.plural(s.list.length, 'match against a nation', 'matches against nations') };
    });
  } });

  // ---------- on each nation's page: its record against each kind of side
  A.hook('nation', function (g, args) {
    var c = args[0]; if (!D.teams[c]) return;
    var mine = A.special(g).filter(function (x) { return x.t === c && A.on(K[x.k].feat); }); if (!mine.length) return;
    var body = ORDER.map(function (k) {
      var l = mine.filter(function (x) { return x.k === k; }); if (!l.length) return '';
      var t = tally(l), hl = l.filter(function (x) { return x.holders && x.r !== 'W'; }).length;
      return '<tr><td>' + K[k].tab + '</td><td class="num">' + l.length + '</td><td class="num">' + t.l + '</td><td class="num">' + t.d + '</td><td class="num">' + t.w + '</td><td class="num">' + (hl || '') + '</td><td><a href="#/' + g + '/' + K[k].path + '/' + c + '">Every match</a></td></tr>';
    }).join('');
    var sec = document.createElement('section'); sec.className = 'otherssec';
    sec.innerHTML = '<h2>Against other teams</h2><p>' + esc(nm(c)) + '’s matches against sides that aren’t nations. ' + WHY + '</p><div class="scroll"><table class="sidelist" data-csv="1"><thead><tr><th></th><th class="num">Played</th><th class="num">Won</th><th class="num">Drawn</th><th class="num">Lost</th><th class="num">Lost or drew as holders</th><th></th></tr></thead><tbody>' + body + '</tbody></table></div>';
    var list_ = el('list'); if (list_) list_.parentNode.parentNode.insertBefore(sec, list_.parentNode); else A.app.querySelector('.wrap').appendChild(sec);
  });

  // ---------- on each player's page: the matches they played in, for the other side or against it
  A.hook('player', function (g, args) {
    var id = +args[0]; if (!D.players[id]) return;
    var l = A.special(g).filter(function (x) { return (x.mine.indexOf(id) > -1 || x.theirs.indexOf(id) > -1) && A.on(K[x.k].feat); }); if (!l.length) return;
    function who(x) { return x.k === 'lions' ? 'the Lions' : x.k === 'barbarians' ? 'the Barbarians' : esc(the(base(x.o))); }
    function line(x) {
      var side = x.theirs.indexOf(id) > -1, them = esc(nm(x.t)) + (x.holders ? ', the holders' : ''), s = x.s ? (side ? sc(x) : x.s[0] + '–' + x.s[1]) : '';
      var r = side ? res(x).toLowerCase() : x.r === 'W' ? 'won' : x.r === 'L' ? 'lost' : 'drew', logo = side ? K[x.k].logo : x.t;
      return '<li>' + (logo ? A.emblem(logo, logo === x.t ? g : 'm') || '' : '') + '<span><b>' + (side ? 'For ' + who(x) + ' against ' + them : 'For ' + them + ', against ' + who(x)) + ': ' + r + (s ? ' ' + s : '') + '</b>, <a href="#/' + g + '/date/' + x.d + '">' + date(x.d) + '</a>' + (x.v ? ', ' + esc(x.v) : '') + '.</span></li>';
    }
    var place = A.app.querySelector('.wrap > section.beatensec');
    function add(cls, h, part, more) {
      if (!part.length) return;
      var known = A.special(g).filter(function (x) { return x.lineups && (cls === 'lionssec' ? x.k === 'lions' : x.k !== 'lions'); }).length;
      var sec = document.createElement('section'); sec.className = cls;
      sec.innerHTML = '<h2>' + h + '</h2><ul class="beatenlist">' + part.slice().reverse().map(line).join('') + '</ul><p class="soft small">' + WHY + ' Line-ups are known for only ' + known + ' of these matches, so some may be missing. ' + more + '</p>';
      var first = A.app.querySelector('.wrap > section');
      if (place) place.parentNode.insertBefore(sec, place.nextSibling); else if (first) first.parentNode.insertBefore(sec, first); else A.app.querySelector('.wrap').appendChild(sec);
      place = sec;
    }
    add('lionssec', 'The Lions', l.filter(function (x) { return x.k === 'lions'; }), '<a href="#/' + g + '/lions">Every Lions match</a>');
    add('otherssec', 'The Barbarians and other teams', l.filter(function (x) { return x.k !== 'lions'; }), '<a href="#/' + g + '/barbarians">Every Barbarians match</a>');
  });
})();
