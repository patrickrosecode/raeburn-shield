/* On this day: shield matches played on today's date (or any date) in history. */
(function () {
  'use strict';
  var A = window.ShieldApp, S = A.S, esc = A.esc, nm = A.nm, date = A.date, plural = A.plural, el = A.el;
  A.feature('day', 'On this day', 'Shield matches played on any date in history, and who held it on that day 25, 50 or 100 years ago.', 'History', 'day');
  function md(d) { return d.slice(5); }
  function label(m) { var p = m.split('-'); return +p[1] + ' ' + A.MON[p[0] - 1]; }
  function shift(m, by) { var d = new Date(Date.UTC(2000, m.slice(0, 2) - 1, +m.slice(3))); d.setUTCDate(d.getUTCDate() + by); return d.toISOString().slice(5, 10); }
  function onDay(g, m) { return A.M[g].filter(function (x) { return md(x.date) === m; }); }
  A.page('day', 'day', function (g, args) {
    var today = A.local(), m = /^\d\d-\d\d$/.test(args[0] || '') ? args[0] : md(today), all = onDay(g, m).reverse(), sh = all.filter(function (x) { return A.STEP[g][x.id]; });
    var ch = sh.filter(function (x) { var s = A.STEP[g][x.id]; return s.before !== s.after; }), y = +today.slice(0, 4), first = A.start(g), last = A.now(g);
    var ago = [1, 5, 10, 25, 50, 75, 100, 125, 150].map(function (n) { var d = (y - n) + '-' + m; return d >= first && d <= last && !(m === '02-29' && (y - n) % 4) ? { n: n, d: d, r: S.at(A.H[g], d) } : null; }).filter(Boolean);
    var next = null; for (var i = 1; i < 366 && !next; i++) { var k = shift(m, i); if (onDay(g, k).some(function (x) { return A.STEP[g][x.id]; })) next = k; }
    A.app.innerHTML = '<div class="wrap page"><h1>On this day: ' + label(m) + '</h1><div class="filters"><button class="btn quiet" type="button" id="dprev">' + label(shift(m, -1)) + '</button><label>Pick a day<input class="field" type="date" id="dpick" value="' + y + '-' + m + '"></label><button class="btn quiet" type="button" id="dnext">' + label(shift(m, 1)) + '</button>' + (m !== md(today) ? '<a href="#/' + g + '/day">Today</a>' : '') + '</div>' +
      '<p class="lede">' + (sh.length === 1 ? 'One ' + A.SHIELDS[g].name + ' match has been played on ' + label(m) + (ch.length ? ', and the shield changed hands in it' : '') + '.' : sh.length ? plural(sh.length, A.SHIELDS[g].name + ' match', A.SHIELDS[g].name + ' matches') + ' have been played on ' + label(m) + (ch.length ? ', and the shield changed hands in ' + (ch.length === 1 ? 'one' : ch.length) + ' of them' : '') + '.' : 'No ' + A.SHIELDS[g].name + ' match has been played on ' + label(m) + '.' + (next ? ' The next date with one is <a href="#/' + g + '/day/' + next + '">' + label(next) + '</a>.' : '')) + '</p>' +
      (sh.length ? '<section><h2>Shield matches on ' + label(m) + '</h2><div id="list"></div></section>' : '') +
      (ago.length ? '<section><h2>Who held it on ' + label(m) + '</h2><ul class="ago">' + ago.map(function (a) { return '<li style="' + A.vars(a.r.team) + '"><span class="soft">' + plural(a.n, 'year') + ' ago, ' + a.d.slice(0, 4) + '</span><a href="#/' + g + '/date/' + a.d + '"><b>' + esc(nm(a.r.team)) + '</b></a></li>'; }).join('') + '</ul></section>' : '') +
      (all.length > sh.length ? '<section><h2>Other Tests on ' + label(m) + '</h2><p class="more"><button class="btn quiet" type="button" id="dall">Show ' + plural(all.length - sh.length, 'Test') + '</button></p><div id="others"></div></section>' : '') + '</div>';
    if (sh.length) A.table(sh, g, el('list'));
    function go(k) { location.hash = '#/' + g + '/day/' + k; }
    el('dprev').onclick = function () { go(shift(m, -1)); }; el('dnext').onclick = function () { go(shift(m, 1)); };
    el('dpick').onchange = function () { if (this.value) go(this.value.slice(5)); };
    if (el('dall')) el('dall').onclick = function () { this.parentNode.remove(); A.table(all.filter(function (x) { return !A.STEP[g][x.id]; }), g, el('others')); };
    return 'On this day: ' + label(m);
  });
  // the home page gets a short version for today
  function home(g) {
    var box = A.app.querySelector('.hero + .wrap'); if (!box || !A.on('day')) return;
    var m = md(A.local()), sh = onDay(g, m).filter(function (x) { return A.STEP[g][x.id]; }).reverse(), sec = document.createElement('section'), next = null;
    for (var i = 1; i < 366 && !next && !sh.length; i++) { var k = shift(m, i); if (onDay(g, k).some(function (x) { return A.STEP[g][x.id]; })) next = k; }
    sec.innerHTML = '<div class="head"><h2>On this day</h2><a href="#/' + g + '/day">More from ' + label(m) + '</a></div>' + (sh.length ? '<ul class="otd">' + sh.slice(0, 4).map(function (x) { var s = A.STEP[g][x.id]; return '<li><span class="soft">' + x.date.slice(0, 4) + '</span> ' + A.mlink(g, x, esc(nm(x.home)) + ' ' + A.scoreOf(x).replace('Pre-points', 'v') + ' ' + esc(nm(x.away))) + ': ' + A.outcome(s, g) + '</li>'; }).join('') + '</ul>' : '<p>No shield match has been played on ' + label(m) + '.' + (next ? ' The next date with one is <a href="#/' + g + '/day/' + next + '">' + label(next) + '</a>.' : '') + '</p>');
    var after = box.querySelector('section:not(.counter)'); box.insertBefore(sec, after ? after.nextSibling : null);
  }
  A.hook('', home); A.hook('date', home);
})();
