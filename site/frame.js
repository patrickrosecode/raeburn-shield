/* The frame around every page: the menu, the trail above each heading, the footer's date, and the pages that hold the site together:
   Nations, How the shield works, the Records tabs, and the picture other sites show when someone shares a link (tools/preview.js takes it). */
(function () {
  'use strict';
  var A = window.ShieldApp, D = A.D, esc = A.esc, nm = A.nm, num = A.num, plural = A.plural, date = A.date, el = A.el;

  // ---------- the menu: eight entries; What if?, the map, the quiz and the rest are under More, Add a result has no entry, and the last sends people to Dave Algie's own shields
  var MENU = [['', 'The shield'], ['search', 'Matches'], ['nations', 'Nations'], ['players', 'Players', 'players'], ['records', 'Records', 'records'], ['lions', 'Lions & clubs', 'lions'], ['more', 'More'], ['support', 'Support the shield']];
  A.NAV.length = 0; MENU.forEach(function (n) { A.NAV.push(n); });
  A.FEATURES.forEach(function (f) { if (f.k === 'admin') f.group = null; });  // its page still works at #/m/admin
  var RECORDS = [['records', 'Record book', 'records'], ['table', 'All-time table', 'table'], ['challengers', 'Challenge record', 'challengers'], ['streaks', 'Streaks', 'streaks'], ['reigns', 'All reigns']];
  RECORDS.forEach(function (r) { A.PARENT[r[0]] = 'records'; });
  A.PARENT.nation = A.PARENT.h2h = 'nations'; A.PARENT.about = '';
  if (A.KEEP.indexOf('reigns') < 0) A.KEEP.push('reigns');

  // on a phone the menu folds away behind a button
  var top = document.querySelector('.top'), menu = el('menu');
  function fold(open) { top.classList.toggle('open', open); menu.setAttribute('aria-expanded', String(open)); el('menut').textContent = open ? 'Close the menu' : 'Menu'; }
  menu.onclick = function () { fold(!top.classList.contains('open')); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && top.classList.contains('open')) { fold(false); menu.focus(); } });

  el('stamp').textContent = 'Results last updated ' + date(D.built) + '.';

  // a table that fits its column keeps its headings in view as you scroll down it; a wider one scrolls sideways instead
  var queued = 0;
  function fit() { queued = 0; A.app.querySelectorAll('.scroll').forEach(function (x) { x.classList.toggle('fits', x.scrollWidth <= x.clientWidth + 1); }); }
  function later() { if (!queued) queued = requestAnimationFrame(fit); }
  new MutationObserver(later).observe(A.app, { childList: true, subtree: true }); addEventListener('resize', later);

  // ---------- the trail above a page's heading: Nations › Ireland. A page can set A.trail to [[path, label], ...] for a longer one
  function label(k) { var n = A.NAV.filter(function (x) { return x[0] === k && A.on(x[2]); })[0]; return n ? n[1] : null; }
  A.hook('*', function (g, page) {
    var trail = A.trail; A.trail = null; fold(false);
    document.documentElement.classList.toggle('shot', page === 'preview');
    if (page === '' || page === 'date' || page === 'preview') return;
    var here = A.PARENT[page] !== undefined ? A.PARENT[page] : page, box = A.app.querySelector('.page'), h1 = box && box.querySelector('h1');
    if (!box || !h1) return;
    if (!trail) { if (here === page || box.querySelector('.sidetabs') || label(here) === null) return; trail = [[here, label(here)]]; }
    var nav = document.createElement('nav'); nav.className = 'crumbs'; nav.setAttribute('aria-label', 'You are here');
    nav.innerHTML = '<ol>' + trail.map(function (t) { return '<li><a href="#/' + g + (t[0] ? '/' + t[0] : '') + '">' + esc(t[1]) + '</a></li>'; }).join('') + '<li><span aria-current="page">' + esc(h1.textContent.trim()) + '</span></li></ol>';
    box.insertBefore(nav, box.firstChild);
  });

  // ---------- Records: the record book, the all-time table and the rest, as tabs
  function recordTabs(cur) {
    return function (g) {
      var t = RECORDS.filter(function (r) { return A.on(r[2]) && A.pages[r[0]]; }), h1 = A.app.querySelector('.page h1'); if (t.length < 2 || !h1) return;
      var nav = document.createElement('nav'); nav.className = 'chips sidetabs'; nav.setAttribute('aria-label', 'Records');
      nav.innerHTML = t.map(function (r) { return '<a href="#/' + g + '/' + r[0] + '"' + (r[0] === cur ? ' aria-current="page"' : '') + '>' + r[1] + '</a>'; }).join('');
      h1.parentNode.insertBefore(nav, h1);
    };
  }
  RECORDS.forEach(function (r) { A.hook(r[0], recordTabs(r[0])); });

  // ---------- Nations: every nation that has played for the shield, holders first
  function disc(c, g) { return A.emblem(c, g, 'm') || '<span class="emblem m kitdot" style="' + A.vars(c) + '"></span>'; }
  A.page('nations', null, function (g) {
    var T = A.stats(g).filter(function (x) { return x.played; }), held = T.filter(function (x) { return x.reigns; }).sort(function (a, b) { return b.days - a.days || b.played - a.played; }), never = T.filter(function (x) { return !x.reigns; }).sort(function (a, b) { return b.played - a.played || (nm(a.team) < nm(b.team) ? -1 : 1); });
    function tile(x) {
      return '<li><a href="#/' + g + '/nation/' + x.team + '">' + disc(x.team, g) + '<span class="nt"><b>' + esc(nm(x.team)) + '</b>' + (x.holds ? '<span class="tag">Holders</span>' : '') + '<span class="soft">' +
        (x.reigns ? plural(x.reigns, 'reign') + ', ' + num(x.days) + ' days' : plural(x.played, 'shield match', 'shield matches')) + '</span></span></a></li>';
    }
    var N = A.nations(g), pick = A.on('h2h') ? '<form class="filters" id="h2hf"><label>Head-to-head<select class="field" id="ha">' + A.opts(N, A.H[g].holder) + '</select></label><label>against<select class="field" id="hb">' + A.opts(N, '', 'Choose a nation') + '</select></label><button class="btn">Compare</button></form>' : '';
    A.app.innerHTML = '<div class="wrap page"><h1>Nations</h1><p class="lede">' + plural(T.length, 'nation has', 'nations have') + ' played for the ' + A.SHIELDS[g].name + ' since ' + A.start(g).slice(0, 4) + ', and ' + held.length + ' of them have held it.</p>' + pick +
      '<section><div class="head"><h2>Have held it</h2><span class="soft">Most days as holders first</span></div><ul class="nationgrid">' + held.map(tile).join('') + '</ul></section>' +
      (never.length ? '<section><div class="head"><h2>Have played for it, never held it</h2><span class="soft">Most shield matches first</span></div><ul class="nationgrid">' + never.map(tile).join('') + '</ul></section>' : '') + '</div>';
    if (el('h2hf')) el('h2hf').onsubmit = function (e) { e.preventDefault(); var a = el('ha').value, b = el('hb').value; if (!b || a === b) { el('hb').focus(); return; } location.hash = '#/' + g + '/h2h/' + a + '/' + b; };
    return 'Nations';
  }, 'nations');

  // ---------- How the shield works: the rules, where it began, who holds it now
  A.page('rules', null, function (g) {
    var H = A.H[g], name = A.SHIELDS[g].name, first = H.reigns[0], m = first.won, r = H.reigns[H.reigns.length - 1], gb = H.reigns.filter(function (x) { return x.inherited; })[0];
    var where = m && m.venue ? m.venue : '', place = g === 'w' ? 'the city' : 'the ground';
    A.app.innerHTML = '<div class="wrap page rules"><h1>How the shield works</h1><p class="lede">The ' + name + ' passes from nation to nation. Whoever holds it puts it on the line every time they play a Test, and whoever beats them takes it.</p>' +
      '<section><h2>The rules</h2><ol class="rulelist">' +
      '<li>The holders put the shield on the line in every full Test they play: home or away, in a tournament or a one-off match.</li>' +
      '<li>If the holders win or draw, they keep it.</li>' +
      '<li>If they lose, the winners take the shield and become the new holders.</li>' +
      '<li>Only a Test between two national teams counts. The holders can lose to the British &amp; Irish Lions, the Barbarians, a club or an invitation side and still keep it.' + (A.on('holders') && A.pages.holders ? ' <a href="#/' + g + '/holders">Every time the holders played one</a>' : '') + '</li>' +
      (gb ? '<li>When a team stops playing, the shield passes on. Great Britain held it when their women’s team stopped playing, so on ' + date(gb.from) + ' it passed to ' + esc(nm(gb.team)) + '.</li>' : '') + '</ol></section>' +
      (m ? '<section><h2>Where it began</h2><p>The first ' + (g === 'w' ? 'women’s ' : '') + 'international was played ' + (where ? 'at ' + esc(where) + ', ' : '') + 'on ' + date(m.date) + '. ' + esc(nm(first.team)) + ' beat ' + esc(nm(first.beat)) + ' and became the first holders, and the shield takes its name from ' + place + '. <a href="#/' + g + '/match/' + m.id + '">The first match</a></p></section>' : '') +
      '<section><h2>Who holds it now</h2><p>' + esc(nm(r.team)) + ', in reign ' + r.n + '. ' + A.story(r, g) + ' <a href="#/' + g + '">Today on the dial</a></p></section>' +
      '<section><h2>The official record</h2><p>The Raeburn Shield was devised by Dave Algie, and the official home of both shields is <a href="https://www.raeburnandutrechtshields.com/">raeburnandutrechtshields.com</a>. This site works the line out again from open data, one Test at a time. <a href="#/' + g + '/about">How the data was put together</a></p></section></div>';
    return 'How the shield works';
  }, '');

  // ---------- Support the shield: everything of Dave Algie's, who devised both shields. Every link goes to his own site or accounts.
  var DAVE = 'https://raeburnandutrechtshields.com/';
  var BACK = [
    [DAVE + 'support-us-merchandise', 'Shop and donate', 'Mugs, hoodies, and donations toward having the shields made.'],
    [DAVE + 'support-us-merchandise', 'Have your name engraved on a shield', 'Dave’s shop sells places in the silverwork of the Raeburn Shield and the Utrecht Shield.'],
    [DAVE + 'our-shield-bearers', 'Become a Shield Bearer', 'Any purchase or donation puts your name on the roll of honour.']];
  var FOLLOW = [
    ['https://x.com/RaeburnShield', '@RaeburnShield on X', 'Posting about a shield match? Tag @RaeburnShield.'],
    ['https://www.instagram.com/utrechtshield/', '@utrechtshield on Instagram', ''],
    ['https://www.tiktok.com/@utrechtshield', '@utrechtshield on TikTok', ''],
    [DAVE + 'rugbys-raeburn-and-utrecht-shield-blog', 'The shields’ blog', 'On the official site.']];
  var READ = [
    [DAVE + 'pressandmedia', 'Who is Dave Algie?', 'How the shield began, and the people who helped make it.'],
    [DAVE + 'raeburn-shield', 'The Raeburn Shield', 'The men’s shield, on the official site.'],
    [DAVE + 'the-utrecht-shield', 'The Utrecht Shield', 'The women’s shield, on the official site.']];
  function offsite(list) { return '<ul class="offsite">' + list.map(function (l) { return '<li><a href="' + l[0] + '">' + l[1] + '</a>' + (l[2] ? '<span>' + l[2] + '</span>' : '') + '</li>'; }).join('') + '</ul>'; }
  A.page('support', null, function () {
    A.app.innerHTML = '<div class="wrap page support"><h1>Support the shield</h1><p class="lede">Dave Algie devised the Raeburn Shield and the Utrecht Shield, and keeps the official record of both. The idea began in a chat on a rugby fan forum in 2008. This site is an unofficial fan companion: everything below goes to Dave and the official shields.</p>' +
      '<section><h2>Back the shields</h2>' + offsite(BACK) + '</section>' +
      '<section><h2>Follow Dave</h2>' + offsite(FOLLOW) + '</section>' +
      '<section><h2>Read more</h2>' + offsite(READ) + '<p class="aside">The official home of both shields is <a href="' + DAVE + '">raeburnandutrechtshields.com</a>.</p></section></div>';
    return 'Support the shield';
  }, 'support');

  function nth(n) { var t = n % 100, e = n % 10; return n + (t > 10 && t < 14 ? 'th' : e === 1 ? 'st' : e === 2 ? 'nd' : e === 3 ? 'rd' : 'th'); }
  // ---------- the picture shown when someone shares a link: today's holders of both shields, 1200 by 630
  A.pages.preview = function () {
    function holder(g) { var H = A.H[g], r = H.reigns[H.reigns.length - 1]; return { g: g, r: r, team: r.team }; }
    var m = holder('m'), w = holder('w'), k = A.kit(m.team);
    var logo = function (x) { return A.emblem(x.team, x.g, 'x') || '<span class="emblem x kitdot" style="' + A.vars(x.team) + '"></span>'; };
    A.app.innerHTML = '<div class="preview" style="--jersey:' + k[0] + ';--jersey-ink:' + A.ink(m.team) + '"><div class="pv-top">' + document.querySelector('.crest').outerHTML.replace(/markcut/g, 'pvcut') + '<span class="pv-name">Raeburn Shield<small>Rugby union’s lineal world title</small></span></div>' +
      '<div class="pv-main"><div class="pv-say"><p class="pv-who">' + esc(nm(m.team)) + '</p><p class="pv-how">hold the Raeburn Shield. They won it on ' + date(m.r.from) + ', starting the ' + nth(m.r.n) + ' reign since 1871.</p></div>' + logo(m) + '</div>' +
      '<div class="pv-foot"><span>Utrecht Shield: ' + A.sw(w.team) + '<b>' + esc(nm(w.team)) + '</b></span><span>Who held it on the day you were born?</span></div></div>';
    var who = A.app.querySelector('.pv-who'), n = nm(m.team).length; who.style.fontSize = Math.min(200, Math.round(1480 / Math.max(n, 6))) + 'px';
    A.preview = 'm:' + m.r.n + m.team + ' w:' + w.r.n + w.team;  // tools/preview.js redraws the picture only when this changes
    return 'Preview';
  };
})();
