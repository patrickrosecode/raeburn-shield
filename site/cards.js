/* Shareable cards: square pictures for a date, a match, a player or a quiz score, drawn in the look of their period. */
(function () {
  'use strict';
  var A = window.ShieldApp, D = A.D, esc = A.esc, nm = A.nm, date = A.date, el = A.el;
  A.feature('cards', 'Shareable cards', 'Pictures to share: who held the shield the day you were born, a match, a player or your quiz score.', 'Fun and sharing');
  var SIZE = 1080, SITE = 'patrickrosecode.github.io/raeburn-shield';
  // each period's paper, ink, accent and type; 'n' takes the holder's colours
  var STYLE = {
    v: { bg: '#e7ebe4', ink: '#1a1b18', soft: '#474a43', acc: '#7c1d16', big: '900 {s}px Besley', body: '400 {s}px Besley', frame: 'double' },
    s: { bg: '#100f0e', ink: '#f3f0e7', soft: '#c2bdb0', acc: '#f3f0e7', big: '400 {s}px Milonga', body: '400 {s}px "Sorts Mill Goudy"', frame: 'ornate' },
    f: { bg: '#f3b8a6', ink: '#15110f', soft: '#4d352d', acc: '#15110f', big: '900 {s}px "Roboto Serif"', body: '400 {s}px "Times New Roman", serif', mast: '700 {s}px UnifrakturCook', frame: 'rule' },
    m: { bg: '#d4d4d4', ink: '#0d0d0d', soft: '#474747', acc: '#0d0d0d', big: '400 {s}px "League Gothic"', body: '400 {s}px Cabin', frame: 'screen', grey: true },
    k: { bg: '#ffffff', ink: '#35102e', soft: '#6b4463', acc: '#e0236e', acc2: '#ffc61a', big: '400 {s}px Caprasimo', body: '700 {s}px "Helvetica Neue", Helvetica, Arial, sans-serif', frame: 'round' },
    t: { bg: '#000000', ink: '#ffffff', soft: '#00ffff', acc: '#ffff00', big: '400 {s}px Bedstead', body: '400 {s}px Bedstead', frame: 'teletext' },
    w: { bg: '#e8eef6', ink: '#000000', soft: '#4a4a4a', acc: '#003366', big: '700 {s}px "Trebuchet MS", Verdana, sans-serif', body: '400 {s}px Verdana, sans-serif', frame: 'bevel' },
    n: { bg: null, ink: null, soft: null, acc: null, big: "800 {s}px 'Big Shoulders Display'", body: "500 {s}px 'Public Sans'", frame: 'jersey' }
  };
  function font(t, s) { return t.replace('{s}', Math.round(s)); }
  function fit(ctx, text, tmpl, max, size) { do { ctx.font = font(tmpl, size); size -= 4; } while (ctx.measureText(text).width > max && size > 20); return size + 4; }
  function lines(ctx, text, tmpl, size, max) { ctx.font = font(tmpl, size); var out = [], line = ''; text.split(' ').forEach(function (w) { var t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }); if (line) out.push(line); return out; }
  function grey(hex) { var v = Math.round(parseInt(hex.substr(1, 2), 16) * .3 + parseInt(hex.substr(3, 2), 16) * .59 + parseInt(hex.substr(5, 2), 16) * .11), h = (v < 16 ? '0' : '') + v.toString(16); return '#' + h + h + h; }

  // card = { when: date for the look, team: colours, kicker, big, sub: [lines], foot, squares: [true/false] }
  function draw(card) {
    var e = A.look(card.when), st = {}, k; for (k in STYLE[e]) st[k] = STYLE[e][k];
    var kit = card.team ? A.kit(card.team) : ['#14532d', '#ffffff'];
    if (e === 'n') { st.bg = kit[0]; st.ink = A.ink(card.team || 'IRE'); st.soft = st.ink; st.acc = kit[1]; }
    if (st.grey) kit = kit.map(grey);
    var c = document.createElement('canvas'); c.width = c.height = SIZE; var x = c.getContext('2d'), W = SIZE, pad = 90, inner = W - pad * 2;
    x.fillStyle = st.bg; x.fillRect(0, 0, W, W); x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    // the frame of the period
    x.strokeStyle = st.ink; x.fillStyle = st.ink;
    if (st.frame === 'double') { x.lineWidth = 8; x.strokeRect(36, 36, W - 72, W - 72); x.lineWidth = 2; x.strokeRect(54, 54, W - 108, W - 108); }
    else if (st.frame === 'ornate') { x.lineWidth = 3; x.strokeRect(44, 44, W - 88, W - 88); x.lineWidth = 1.5; x.strokeRect(58, 58, W - 116, W - 116); [[58, 58], [W - 58, 58], [58, W - 58], [W - 58, W - 58]].forEach(function (p) { x.beginPath(); x.arc(p[0], p[1], 16, 0, 7); x.stroke(); }); }
    else if (st.frame === 'rule') { x.fillRect(pad, 150, inner, 6); x.fillRect(pad, 164, inner, 2); x.font = font(st.mast, 72); x.fillText(card.mast || 'The Shield', W / 2, 128); }
    else if (st.frame === 'screen') { x.fillStyle = '#ececec'; x.beginPath(); x.roundRect ? x.roundRect(40, 40, W - 80, W - 80, 60) : x.rect(40, 40, W - 80, W - 80); x.fill(); x.fillStyle = st.ink; }
    else if (st.frame === 'round') { x.fillStyle = st.acc2; x.beginPath(); x.arc(W - 120, 140, 70, 0, 7); x.fill(); x.fillStyle = st.acc; x.beginPath(); x.arc(110, W - 130, 50, 0, 7); x.fill(); x.fillStyle = st.ink; }
    else if (st.frame === 'teletext') { x.fillStyle = '#0000ff'; x.fillRect(0, 0, W, 110); x.fillStyle = '#ffff00'; x.font = font(st.body, 44); x.textAlign = 'left'; x.fillText('P' + (card.page || 100) + '  SHIELD', 40, 72); x.textAlign = 'center'; }
    else if (st.frame === 'bevel') { x.fillStyle = '#ffffff'; x.fillRect(60, 60, W - 120, W - 120); x.strokeStyle = '#003366'; x.lineWidth = 4; x.strokeRect(60, 60, W - 120, W - 120); x.fillStyle = '#003366'; x.fillRect(60, 60, W - 120, 70); x.fillStyle = '#ffffff'; x.font = font(st.body, 34); x.textAlign = 'left'; x.fillText(card.kicker ? card.kicker.split(',')[0] : '', 84, 107); x.textAlign = 'center'; }
    x.fillStyle = st.ink;
    // the kit stripe
    var sy = W - 230; x.fillStyle = kit[0]; x.fillRect(pad, sy, inner, 26); x.fillStyle = kit[1]; x.fillRect(pad, sy + 26, inner, 10);
    if (e === 'n') { x.fillStyle = st.ink; x.globalAlpha = .25; x.fillRect(pad, sy, inner, 36); x.globalAlpha = 1; }
    // the words
    var y = st.frame === 'rule' ? 250 : st.frame === 'teletext' || st.frame === 'bevel' ? 220 : 200;
    x.fillStyle = st.frame === 'teletext' ? '#00ffff' : st.soft; x.font = font(st.body, 40);
    lines(x, card.kicker || '', st.body, 40, inner).forEach(function (l) { x.fillText(l, W / 2, y); y += 52; });
    y += 30; var big = card.big, bs = fit(x, big, st.big, inner, e === 'm' ? 230 : 170), bl = [big];
    if (bs < 96 && big.indexOf(' ') > 0) { bl = lines(x, big, st.big, 130, inner); bs = Math.min.apply(null, bl.map(function (l) { return fit(x, l, st.big, inner, 130); })); }
    x.fillStyle = st.frame === 'teletext' ? '#ffff00' : st.frame === 'bevel' ? '#003366' : st.ink;
    bl.forEach(function (l) { x.font = font(st.big, bs); y += bs * .92; x.fillText(l, W / 2, y); y += bs * .12; });
    y += 40; x.fillStyle = st.frame === 'teletext' ? '#ffffff' : st.ink;
    (card.sub || []).forEach(function (s) { lines(x, s, st.body, 42, inner).forEach(function (l) { x.font = font(st.body, 42); x.fillText(l, W / 2, y + 20); y += 56; }); });
    if (card.squares) { var n = card.squares.length, sz = 70, gap = 18, sx = W / 2 - (n * sz + (n - 1) * gap) / 2; card.squares.forEach(function (ok, i) { x.fillStyle = ok ? (e === 'n' ? st.acc : '#1f8a4c') : (e === 'n' ? st.ink : '#b3261e'); x.globalAlpha = ok ? 1 : .55; x.fillRect(sx + i * (sz + gap), y + 10, sz, sz); x.globalAlpha = 1; }); }
    x.fillStyle = st.frame === 'teletext' ? '#00ffff' : st.soft; x.font = font(st.body, 30); x.fillText(card.foot || SITE, W / 2, W - 120);
    x.font = font(st.body, 24); x.fillText('Unofficial, compiled from Wikipedia', W / 2, W - 82);
    return c;
  }
  function fontsFor(when) { var e = A.look(when), st = STYLE[e]; return Promise.all([st.big, st.body, st.mast].filter(Boolean).map(function (t) { return document.fonts.load(font(t, 40)); })).catch(function () { /* draw with what's there */ }); }

  // the panel that shows a card with its buttons
  var lastFocus = null;
  function show(card, name, url) {
    fontsFor(card.when).then(function () {
      var c = draw(card), box = el('cardbox'); lastFocus = document.activeElement;
      if (!box) { box = document.createElement('div'); box.id = 'cardbox'; box.className = 'cardbox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Card to share'); document.body.appendChild(box); }
      box.innerHTML = '<div class="cardpanel"><img alt="' + esc(card.kicker + ' ' + card.big + '. ' + (card.sub || []).join(' ')) + '" src="' + c.toDataURL('image/png') + '"><div class="cardbtns"><button class="btn" type="button" id="cshare" hidden>Share</button><button class="btn" type="button" id="csave">Download image</button><button class="btn quiet" type="button" id="clink">Copy link</button><button class="btn quiet" type="button" id="cclose">Close</button></div><p class="soft small" id="cmsg" role="status"></p></div>';
      box.hidden = false; el('csave').focus(); var turn = box.dataset.turn = String(+(box.dataset.turn || 0) + 1);
      el('csave').onclick = function () { var a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = name + '.png'; a.click(); el('cmsg').textContent = 'Saved as ' + name + '.png'; };
      c.toBlob(function (blob) {
        if (box.hidden || box.dataset.turn !== turn || !blob) return; // closed, or another card opened, before the picture was ready
        var file = new File([blob], name + '.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { el('cshare').hidden = false; el('cshare').onclick = function () { navigator.share({ files: [file], title: card.big, text: card.kicker + ' ' + card.big, url: url }).catch(function () { /* closed */ }); }; }
        el('csave').onclick = function () { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.png'; a.click(); el('cmsg').textContent = 'Saved as ' + name + '.png'; };
      });
      el('clink').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { el('cmsg').textContent = 'Link copied.'; }, function () { el('cmsg').textContent = url; }); };
      el('cclose').onclick = close;
    });
  }
  function close() { var b = el('cardbox'); if (b) { b.hidden = true; b.innerHTML = ''; } if (lastFocus) lastFocus.focus(); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && el('cardbox') && !el('cardbox').hidden) close(); });
  document.addEventListener('click', function (e) { if (e.target.id === 'cardbox') close(); });
  addEventListener('hashchange', close);
  function slug(t) { return t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function button(text, fn) { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn quiet cardbtn'; b.textContent = text; b.onclick = fn; return b; }
  A.card = { show: show, draw: draw, button: button, slug: slug };

  // home page: the date on the dial, or your birthday
  function home(g) {
    if (!A.on('cards') || !el('born')) return;
    el('born').parentNode.parentNode.insertBefore(button('Make a card for this date', function () {
      var d = A.cur.dial.get(), r = A.S.at(A.H[g], d), born = el('born').value === d, today = d === A.now(g);
      show({ when: d, team: r.team, page: 100 + r.n, mast: A.SHIELDS[g].name, kicker: born ? 'The day I was born, ' + date(d) + ',' : today ? 'Today, ' + date(d) + ',' : 'On ' + date(d) + ',', big: nm(r.team), sub: [(today ? 'hold' : 'held') + ' the ' + A.SHIELDS[g].name, 'Day ' + A.num(A.S.days(r.from, d) + 1) + ' of reign ' + r.n] },
        slug((born ? 'born ' : '') + d + ' ' + nm(r.team)), location.href.split('#')[0] + '#/' + g + '/date/' + d);
    }), el('pswitch'));
  }
  A.hook('', home); A.hook('date', home);
  A.hook('match', function (g, args) {
    var m = A.M[g].filter(function (x) { return x.id === args[0]; })[0]; if (!m || !A.on('cards')) return;
    var s = A.STEP[g][m.id], h1 = A.app.querySelector('h1');
    h1.parentNode.insertBefore(button('Make a card for this match', function () {
      var res = !s ? 'A Test match' : !s.before ? nm(s.after) + ' became the first holders' : s.before !== s.after ? nm(s.after) + ' took the ' + A.SHIELDS[g].name : nm(s.after) + ' kept the ' + A.SHIELDS[g].name;
      show({ when: m.date, team: s ? s.after : m.win !== 'D' ? m.win : m.home, page: 200, mast: A.SHIELDS[g].name, kicker: date(m.date) + (m.venue ? ', ' + m.venue.split(',').pop().trim() : ''), big: m.hs == null ? nm(m.home) + ' v ' + nm(m.away) : nm(m.home) + ' ' + m.hs + '–' + m.as + ' ' + nm(m.away), sub: [res] }, slug(m.id), location.href);
    }), h1.nextSibling);
  });
  A.hook('player', function (g, args) {
    var p = A.players(g).by[args[0]]; if (!p || !A.on('cards')) return;
    var h1 = A.app.querySelector('h1');
    h1.parentNode.insertBefore(button('Make a card for ' + p.name, function () {
      show({ when: p.to, team: p.team, page: 300, mast: A.SHIELDS[g].name, kicker: nm(p.team) + ', ' + p.from.slice(0, 4) + (p.to.slice(0, 4) !== p.from.slice(0, 4) ? ' to ' + p.to.slice(0, 4) : ''), big: p.name, sub: [A.plural(p.n, 'shield game') + ', ' + A.plural(p.w, 'win'), A.plural(p.pts, 'point') + ', ' + A.plural(p.tries, 'try', 'tries')] }, slug(p.name), location.href);
    }), h1.nextSibling);
  });
})();
