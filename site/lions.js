/* The British & Irish Lions: every match they have played against a nation, tour by tour, marking the holders.
   The Lions aren't a nation, so these matches never move the shield, even when the Lions beat the holders.
   Data: the Lions' rows in site/special.js (tools/special.py), through ShieldApp.special from beaten.js. */
(function () {
  'use strict';
  var A = window.ShieldApp, D = A.D, esc = A.esc, nm = A.nm, date = A.date, el = A.el;
  A.feature('lions', 'The Lions', 'Every match the British & Irish Lions have played against a nation, tour by tour, and how they did against the holders.', 'History', 'lions');
  var at = A.NAV.map(function (n) { return n[0]; }).indexOf('more');
  A.NAV.splice(at < 0 ? A.NAV.length - 1 : at, 0, ['lions', 'Lions', 'lions']);

  function games(g) { return A.special(g).filter(function (x) { return x.k === 'lions'; }); }
  // from the Lions' side: their points first, and their result
  function sc(x) { return x.s ? x.s[1] + '–' + x.s[0] : ''; }
  function res(x) { return x.r === 'L' ? 'Won' : x.r === 'W' ? 'Lost' : 'Drew'; }
  function cls(x) { return x.r === 'L' ? 'took' : x.r === 'W' ? 'lost' : ''; }
  function times(n) { return n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'; }
  function tally(l) { var t = { w: 0, d: 0, l: 0 }; l.forEach(function (x) { t[x.r === 'L' ? 'w' : x.r === 'W' ? 'l' : 'd']++; }); return t; }
  var WHY = 'The Lions aren’t a nation, so their matches can’t move the shield, not even when they beat the holders.';

  // one line for each nation the Lions played more than once that year, and one for the holders they met
  function summary(g, l) {
    var by = {}, out = [];
    l.forEach(function (x) { (by[x.t] = by[x.t] || []).push(x); });
    Object.keys(by).forEach(function (c) {
      var m = by[c], t = tally(m), n = esc(nm(c));
      if (m.length > 1) out.push((t.w > t.l ? 'Won the series against ' + n : t.w < t.l ? 'Lost the series to ' + n : 'Drew the series with ' + n) + ' ' + t.w + '–' + t.l + (t.d ? ', with ' + (t.d === 1 ? 'one draw' : t.d + ' draws') : '') + '.');
      var h = m.filter(function (x) { return x.holders; }), hw = h.filter(function (x) { return x.r === 'L'; }).length;
      if (h.length) out.push(n + ' held the ' + A.SHIELDS[g].name + (hw ? '. The Lions beat them ' + times(hw) + ', but the shield stayed with ' + n + '.' : ' and kept it.'));
    });
    return out.join(' ');
  }

  function table(g, l) {
    return '<div class="scroll"><table class="lionst" data-csv="1"><thead><tr><th>Date</th><th>Against</th><th class="score">Lions</th><th>Result</th><th>Ground</th></tr></thead><tbody>' + l.map(function (x) {
      return '<tr' + (x.holders ? ' class="held"' : '') + '><td class="date"><a href="#/' + g + '/date/' + x.d + '" title="Who held the shield that day">' + date(x.d, 'short') + '</a></td>' +
        '<td><span class="team">' + (A.emblem(x.t, g) || '') + '<a href="#/' + g + '/nation/' + x.t + '">' + esc(nm(x.t)) + '</a></span>' + (x.holders ? ' <span class="tag">Holders</span>' : '') + '</td>' +
        '<td class="score">' + sc(x) + '</td><td class="' + cls(x) + '">' + res(x) + '</td>' +
        '<td>' + esc(x.v || '') + (A.on('wiki') && x.p ? ' <a class="src" href="https://en.wikipedia.org/wiki/' + encodeURIComponent(x.p.replace(/ /g, '_')) + '" title="Source: ' + esc(x.p) + '">Source</a>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }

  // ---------- the page: #/m/lions, or #/m/lions/RSA for one nation
  A.page('lions', 'lions', function (g, args) {
    var l = games(g), st = { f: args[0] && /^[A-Z]{3}$/.test(args[0]) ? args[0] : '' };
    if (!l.length) {
      A.app.innerHTML = '<div class="wrap page"><h1>The British & Irish Lions</h1><p class="lede">The Lions haven’t played a women’s Test, so there’s nothing here for the ' + A.SHIELDS[g].name + ' yet.</p><p><a href="#/m/lions">The Lions and the Raeburn Shield</a></p></div>';
      return 'The Lions';
    }
    var t = tally(l), h = l.filter(function (x) { return x.holders; }), ht = tally(h), count = {};
    l.forEach(function (x) { count[x.t] = (count[x.t] || 0) + 1; });
    var main = Object.keys(count).filter(function (c) { return count[c] >= 5; }).sort(function (a, b) { return count[b] - count[a]; });
    if (st.f && main.indexOf(st.f) < 0 && !count[st.f]) st.f = '';
    var chips = [['', 'All'], ['holders', 'Against the holders']].concat(main.map(function (c) { return [c, nm(c)]; })).concat(Object.keys(count).length > main.length ? [['others', 'Others']] : []);
    A.app.innerHTML = '<div class="wrap page lions"><div class="titled">' + A.emblem('BIL', 'm', 'l') + '<h1>The British & Irish Lions</h1></div>' +
      '<p class="lede">The Lions are picked from England, Ireland, Scotland and Wales, and tour South Africa, New Zealand and Australia in turn. ' + WHY + ' Here is every match they have played against a nation.</p>' +
      '<dl class="figs"><div><dt>Matches</dt><dd>' + l.length + '</dd></div><div><dt>Won</dt><dd>' + t.w + '</dd></div><div><dt>Drawn</dt><dd>' + t.d + '</dd></div><div><dt>Lost</dt><dd>' + t.l + '</dd></div>' +
      '<div><dt>Against the holders</dt><dd>' + h.length + '</dd></div><div><dt>Beat the holders</dt><dd>' + ht.w + '</dd></div></dl>' +
      '<div class="chips" role="group" aria-label="Show">' + chips.map(function (c) { return '<button type="button" class="chip" data-f="' + c[0] + '" aria-pressed="false">' + esc(c[1]) + '</button>'; }).join('') + '</div>' +
      '<div id="llist"></div>' + (A.on('csv') ? '<button type="button" class="csv" id="lcsv">Download as a spreadsheet</button>' : '') + '<p class="soft small">From Wikipedia’s pages on the Lions’ matches with each nation and on their tours. Scores are the Lions’ first. Matches against provinces and clubs on tour aren’t listed.</p></div>';
    function draw() {
      var f = st.f, pick = l.filter(function (x) { return !f || (f === 'holders' ? x.holders : f === 'others' ? main.indexOf(x.t) < 0 : x.t === f); }), years = {};
      pick.forEach(function (x) { (years[x.d.slice(0, 4)] = years[x.d.slice(0, 4)] || []).push(x); });
      el('llist').innerHTML = Object.keys(years).sort().reverse().map(function (y) {
        var s = summary(g, years[y]);
        return '<section class="tour"><h2>' + y + '</h2>' + (s ? '<p>' + s + '</p>' : '') + table(g, years[y]) + '</section>';
      }).join('') || '<p>No matches.</p>';
      A.app.querySelectorAll('.lions .chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.f === f)); });
    }
    A.app.querySelectorAll('.lions .chip').forEach(function (b) { b.onclick = function () { st.f = b.dataset.f; draw(); }; });
    draw();
    // one spreadsheet for every match shown, rather than one for each year
    if (el('lcsv')) el('lcsv').onclick = function () {
      var trs = [].slice.call(A.app.querySelectorAll('#llist tr')).filter(function (tr, i) { return i === 0 || !tr.querySelector('th'); });
      var rows = trs.map(function (tr) { return [].map.call(tr.children, function (c) { var v = c.textContent.replace(/\s*Source$/, '').replace(/\s+/g, ' ').trim(); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); });
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv' })); a.download = 'british-irish-lions' + (st.f ? '-' + st.f.toLowerCase() : '') + '.csv'; a.click();
    };
    return st.f && D.teams[st.f] ? nm(st.f) + ' and the Lions' : 'The Lions';
  }, 'lions');

  // search: "lions", "british and irish", "british isles"; with a nation, that nation's matches
  A.FINDS.push({ rx: /\blions?\b|\bbritish (?:and|&) irish\b|\bbritish isles\b/, feat: 'lions', title: 'The British & Irish Lions', about: 'Every match against a nation', path: function (g, q) { return 'lions' + (q.nations.length === 1 ? '/' + q.nations[0] : ''); } });

  // ---------- on each nation's page: their record against the Lions
  A.hook('nation', function (g, args) {
    var c = args[0]; if (!A.on('lions') || !D.teams[c]) return;
    var l = games(g).filter(function (x) { return x.t === c; }); if (!l.length) return;
    var t = tally(l), h = l.filter(function (x) { return x.holders; }), hl = h.filter(function (x) { return x.r === 'L'; }).length, n = esc(nm(c));
    var sec = document.createElement('section'); sec.className = 'lionssec';
    sec.innerHTML = '<h2>Against the Lions</h2><p>' + n + ' have played the Lions ' + times(l.length) + ': won ' + t.l + ', drew ' + t.d + ' and lost ' + t.w + '.' +
      (h.length ? ' ' + (h.length === l.length ? 'They held the shield every time' : 'They held the shield for ' + h.length + ' of those matches') + (hl ? ', and the Lions beat them ' + times(hl) + ' without taking it.' : ', and never lost one.') : '') +
      ' <a href="#/' + g + '/lions/' + c + '">Every match</a></p>';
    var list_ = el('list'); if (list_) list_.parentNode.parentNode.insertBefore(sec, list_.parentNode); else A.app.querySelector('.wrap').appendChild(sec);
  });

  // ---------- on each player's page: the Lions matches they played in, for the Lions or against them
  A.hook('player', function (g, args) {
    var id = +args[0]; if (!A.on('lions') || !D.players[id]) return;
    var l = games(g).filter(function (x) { return x.mine.indexOf(id) > -1 || x.theirs.indexOf(id) > -1; }); if (!l.length) return;
    var known = games(g).filter(function (x) { return x.lineups; }).length;
    var body = '<ul class="beatenlist">' + l.slice().reverse().map(function (x) {
      var lion = x.theirs.indexOf(id) > -1, them = esc(nm(x.t)) + (x.holders ? ', the holders' : ''), s = x.s ? (lion ? sc(x) : x.s[0] + '–' + x.s[1]) : '';
      var r = lion ? res(x).toLowerCase() : x.r === 'W' ? 'won' : x.r === 'L' ? 'lost' : 'drew';
      var line = lion ? 'For the Lions against ' + them : 'For ' + them + ', against the Lions';
      return '<li>' + (A.emblem(lion ? 'BIL' : x.t, 'm') || '') + '<span><b>' + line + ': ' + r + (s ? ' ' + s : '') + '</b>, <a href="#/' + g + '/date/' + x.d + '">' + date(x.d) + '</a>' + (x.v ? ', ' + esc(x.v) : '') + '.</span></li>';
    }).join('') + '</ul><p class="soft small">' + WHY + ' Line-ups are known for ' + known + ' of the Lions’ matches, so some may be missing. <a href="#/' + g + '/lions">Every Lions match</a></p>';
    var sec = document.createElement('section'); sec.className = 'lionssec'; sec.innerHTML = '<h2>The Lions</h2>' + body;
    var b = A.app.querySelector('.wrap > section.beatensec'), first = A.app.querySelector('.wrap > section');
    if (b) b.parentNode.insertBefore(sec, b.nextSibling); else if (first) first.parentNode.insertBefore(sec, first); else A.app.querySelector('.wrap').appendChild(sec);
  });
})();
