/* Shared by the shield widgets. Each widget is a page another website shows in a frame (an iframe).
   Options in the address: g=w for the Utrecht Shield (the Raeburn Shield otherwise); bg, ink and accent, colours as six-digit
   hex without the #; font and head, Google Fonts families for text and headings; link=0 for no link back to the full history. */
(function () {
  'use strict';
  var W = window.ShieldWidgetData, P = new URLSearchParams(location.search), g = P.get('g') === 'w' ? 'w' : 'm', S = W[g], root = document.documentElement;
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  // ---- the look: colours and fonts from the address
  function hex(k) { var v = (P.get(k) || '').replace(/^#/, ''); return /^[0-9a-f]{6}$/i.test(v) ? '#' + v : ''; }
  function lum(h) { var v = [1, 3, 5].map(function (i) { var x = parseInt(h.substr(i, 2), 16) / 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }
  function on(h) { var l = lum(h); return 1.05 / (l + .05) >= (l + .05) / .05 ? '#ffffff' : '#111111'; } // black or white, whichever reads better on h
  var bg = hex('bg'), ink = hex('ink'), accent = hex('accent');
  if (bg) { root.style.setProperty('--bg', bg); if (lum(bg) < .2) root.style.colorScheme = 'dark'; }
  if (ink) root.style.setProperty('--ink', ink);
  if (accent) root.style.setProperty('--accent', accent);
  root.style.setProperty('--on-accent', on(accent || getComputedStyle(root).getPropertyValue('--accent').trim() || '#7d5500'));
  function family(k) { var v = (P.get(k) || '').trim(); return /^[A-Za-z0-9 ]{2,40}$/.test(v) ? v : ''; }
  var font = family('font'), head = family('head'), want = [font, head].filter(Boolean);
  if (want.length) {
    var l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?' + want.filter(function (f, i) { return want.indexOf(f) === i; }).map(function (f) { return 'family=' + f.replace(/ /g, '+') + ':wght@400;500;600;700;800'; }).join('&') + '&display=swap';
    document.head.appendChild(l);
    if (font) root.style.setProperty('--body', "'" + font + "', system-ui, sans-serif");
    if (head) { root.style.setProperty('--display', "'" + head + "', system-ui, sans-serif"); root.style.setProperty('--tight', '0'); }
  }

  // ---- the shield's history
  var R = S.reigns.map(function (r, i) { return { n: i + 1, team: r[0], from: r[1], to: r[2] || null, beat: r[3], score: r[4], venue: r[5], defences: r[6], inherited: !!r[7] }; });
  var M = S.matches.map(function (m) { return { date: m[0], home: m[1], away: m[2], hs: m[3], as: m[4], venue: m[5], comp: m[6], before: m[7], after: m[8] }; });
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function local() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { var t = local(); return S.last > t ? S.last : t; }
  function days(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5); }
  function at(d) { var lo = 0, hi = R.length - 1, hit = 0; while (lo <= hi) { var mid = (lo + hi) >> 1; if (R[mid].from <= d) { hit = mid; lo = mid + 1; } else hi = mid - 1; } return R[hit]; }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function plural(n, w) { return num(n) + ' ' + w + (n === 1 ? '' : 's'); }
  function date(d, form) {
    var y = +d.slice(0, 4), m = +d.slice(5, 7) - 1, day = +d.slice(8), wd = WD[new Date(Date.UTC(y, m, day)).getUTCDay()];
    return form === 'short' ? day + ' ' + MON[m].slice(0, 3) + ' ' + y : form === 'day' ? day + ' ' + MON[m] : (form === 'full' ? wd + ' ' : '') + day + ' ' + MON[m] + ' ' + y;
  }
  function span(a, b) { // "2 years, 41 days"
    var y = b.slice(0, 4) - a.slice(0, 4), an = (+a.slice(0, 4) + y) + a.slice(4); if (an > b) { y--; an = (+a.slice(0, 4) + y) + a.slice(4); }
    var left = days(an.slice(5) === '02-29' ? an.slice(0, 5) + '03-01' : an, b); return y ? plural(y, 'year') + (left > 0 ? ', ' + plural(left, 'day') : '') : plural(left, 'day');
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nm(t) { return W.teams[t] || t; }
  function kit(t) { return W.kit[t] || ['#8b949a', '#ffffff']; }
  function inkOn(t) { return on(kit(t)[0]); }
  function logo(t) { return W.logos[g][t] ? '../' + W.logos[g][t] : ''; }
  function badge(t, cls) { // the team's logo on a white disc, or a disc in their colours
    var src = logo(t), k = kit(t);
    return src ? '<span class="badge ' + (cls || '') + '"><img src="' + src + '" alt=""></span>' : '<span class="badge plain ' + (cls || '') + '" style="background:' + k[0] + ';box-shadow:inset 0 0 0 3px ' + k[1] + '"></span>';
  }
  function score(m) { return m.hs === '' ? 'v' : m.hs + '–' + m.as; }
  function outcome(m) { return !m.before ? nm(m.after) + ' are the first holders' : m.after !== m.before ? nm(m.after) + ' take the shield' : nm(m.after) + ' keep the shield'; }
  function story(r) {
    if (r.inherited) return 'Passed to England when Great Britain’s women’s team disbanded.';
    return 'Won by beating ' + esc(nm(r.beat)) + (r.score ? ' ' + r.score : '') + ' on ' + date(r.from) + (r.venue ? ' at ' + esc(r.venue) : '') + '.';
  }
  function credit(box) { // where the results come from, and a way to the full history
    box.innerHTML = 'Results from Wikipedia, updated every morning.' + (P.get('link') === '0' ? '' : ' <a href="' + W.site + '#/' + g + '" target="_blank" rel="noopener">The full history</a>');
  }
  window.ShieldWidget = { W: W, S: S, g: g, R: R, M: M, P: P, MON: MON, local: local, today: today, days: days, at: at, num: num, plural: plural, date: date, span: span, esc: esc,
    nm: nm, kit: kit, inkOn: inkOn, logo: logo, badge: badge, score: score, outcome: outcome, story: story, credit: credit, el: function (id) { return document.getElementById(id); } };
})();
