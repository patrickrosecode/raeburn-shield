/* The map: the shield's journey from ground to ground, played back match by match. */
(function () {
  'use strict';
  var A = window.ShieldApp, D = A.D, S = A.S, esc = A.esc, nm = A.nm, date = A.date, num = A.num, plural = A.plural, el = A.el;
  A.feature('map', 'Map of the shield’s travels', 'Follow the shield from ground to ground around the world, match by match.', 'History', 'map');
  var VIEWS = { follow: ['Follow the shield', null], world: ['Whole world', null], europe: ['Britain, Ireland and France', [-11, 41.5, 12, 59.5]], south: ['Southern hemisphere', [-75, -48, 180, -8]] };
  var SPEED = { slow: ['Slow', 1100], normal: ['Normal', 450], fast: ['Fast', 180] };
  function km(a, b) { var r = Math.PI / 180, d = Math.sin((b[0] - a[0]) * r / 2), e = Math.sin((b[1] - a[1]) * r / 2), h = d * d + Math.cos(a[0] * r) * Math.cos(b[0] * r) * e * e; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); }
  function box(v) {
    var W = window.ShieldWorld; if (!VIEWS[v][1]) return [0, 0, W.w, W.h];
    var b = VIEWS[v][1], pts = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]], [(b[0] + b[2]) / 2, b[1]], [(b[0] + b[2]) / 2, b[3]]].map(function (q) { return A.project(q[0], q[1]); });
    var x0 = Math.min.apply(null, pts.map(function (p) { return p[0]; })), x1 = Math.max.apply(null, pts.map(function (p) { return p[0]; })), y0 = Math.min.apply(null, pts.map(function (p) { return p[1]; })), y1 = Math.max.apply(null, pts.map(function (p) { return p[1]; }));
    return [x0, y0, x1 - x0, y1 - y0];
  }
  A.page('map', 'map', function (g, args) {
    var W = window.ShieldWorld; if (!W || !D.where) { A.wrapPage(A.head('The shield’s travels', 'The map isn’t available yet.')); return 'Map'; }
    var steps = A.H[g].steps, at = steps.map(function (s) { var w = s.m.v != null && D.where[s.m.v]; return w ? { ll: w, p: A.project(w[1], w[0]), v: s.m.v } : null; });
    var placed = at.filter(Boolean).length, total = 0, far = null, prev = null, visits = {};
    at.forEach(function (x, i) { if (!x) return; visits[x.v] = (visits[x.v] || 0) + 1; if (prev) { var d = km(prev.ll, x.ll); total += d; if (!far || d > far.d) far = { d: d, a: prev, b: x, i: i }; } prev = x; });
    var grounds = Object.keys(visits).sort(function (a, b) { return visits[b] - visits[a]; });
    var want = /^\d{4}-\d\d-\d\d$/.test(args[0] || '') ? args[0] : null, idx = steps.length - 1;
    if (want) for (var k = 0; k < steps.length; k++) if (steps[k].m.date <= want) idx = k;
    var view = 'follow', speed = 'normal', timer = null, cur = null, anim = 0, still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    // 'Follow the shield' frames the grounds of the last 30 shield matches, so the early years in Britain and Ireland fill the map
    function follow(i) {
      var xs = [], ys = [];
      for (var j = i; j >= 0 && xs.length < 30; j--) if (at[j]) { xs.push(at[j].p[0]); ys.push(at[j].p[1]); }
      if (!xs.length) return [0, 0, W.w, W.h];
      var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys), ratio = W.w / W.h;
      var w = Math.max((x1 - x0) * 1.25, 110), h = Math.max((y1 - y0) * 1.25 + 30, 0);
      if (w / h < ratio) w = h * ratio; else h = w / ratio;
      if (w >= W.w * .8) return [0, 0, W.w, W.h];
      return [Math.min(Math.max((x0 + x1) / 2 - w / 2, 0), W.w - w), Math.min(Math.max((y0 + y1) / 2 - h / 2, 0), W.h - h), w, h];
    }
    function frame(v, i) { return v === 'follow' ? follow(i) : box(v); }
    function aim(b) {
      var svg = el('msvg'), set = function (x) { svg.setAttribute('viewBox', x.map(function (n) { return n.toFixed(1); }).join(' ')); };
      cancelAnimationFrame(anim);
      if (!cur || still) { cur = b; set(b); return; }
      var from = cur.slice(), t0 = performance.now();
      (function step(t) { var k = Math.min(1, (t - t0) / 450), e = k * (2 - k); if (!svg.isConnected) return; cur = from.map(function (x, n) { return x + (b[n] - x) * e; }); set(cur); if (k < 1) anim = requestAnimationFrame(step); })(t0);
    }
    A.app.innerHTML = '<div class="wrap page mappage"><h1>The shield’s travels</h1><p class="lede">The ' + A.SHIELDS[g].name + ' has been played for at ' + plural(grounds.length, 'ground') + ' and has travelled about ' + num(Math.round(total / 1000) * 1000) + ' km between them since ' + A.start(g).slice(0, 4) + ', or ' + (total / 40075).toFixed(1) + ' times round the world.</p>' +
      '<div class="mapbar"><button class="btn" type="button" id="mplay">Play</button><label class="grow">Match<input type="range" id="mrange" min="0" max="' + (steps.length - 1) + '" value="' + idx + '"></label><label>Speed<select class="field" id="mspeed">' + Object.keys(SPEED).map(function (s) { return '<option value="' + s + '"' + (s === speed ? ' selected' : '') + '>' + SPEED[s][0] + '</option>'; }).join('') + '</select></label><label>Show<select class="field" id="mview">' + Object.keys(VIEWS).map(function (v) { return '<option value="' + v + '">' + VIEWS[v][0] + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="mapframe"><svg id="msvg" role="img" aria-label="World map of shield grounds" viewBox="0 0 ' + W.w + ' ' + W.h + '"><path class="land" d="' + W.land + '"/><g id="mdots"></g><g id="mtrail"></g><g id="mnow"></g></svg></div>' +
      '<div class="mapnow" id="mcap" aria-live="polite"></div><div id="mpswitch"></div>' +
      '<section class="two"><div><h2>Furthest trips</h2><ol class="trips">' + tripList() + '</ol></div><div><h2>Most shield matches</h2><div class="scroll"><table class="narrow"><thead><tr><th>Ground</th><th class="num">Matches</th></tr></thead><tbody>' + grounds.slice(0, 12).map(function (v) { return '<tr><td>' + (A.on('grounds') ? '<a href="#/' + g + '/ground/' + v + '">' + esc(D.venues[v]) + '</a>' : esc(D.venues[v])) + '</td><td class="num">' + visits[v] + '</td></tr>'; }).join('') + '</tbody></table></div></div></section>' +
      '<p class="soft small">' + plural(placed, 'shield match', 'shield matches') + ' of ' + num(steps.length) + ' are on the map. The rest were at grounds we couldn’t place with confidence. Grounds are placed from their Wikipedia articles; the map is from Natural Earth.</p></div>';
    function tripList() {
      var trips = []; var last = null; at.forEach(function (x, i) { if (!x) return; if (last) trips.push({ d: km(last.ll, x.ll), from: last.v, to: x.v, s: steps[i] }); last = x; });
      return trips.sort(function (a, b) { return b.d - a.d; }).slice(0, 6).map(function (t) { return '<li><b>' + num(Math.round(t.d)) + ' km</b> from ' + esc(D.venues[t.from].split(',').pop().trim()) + ' to ' + A.mlink(g, t.s.m, esc(D.venues[t.to].split(',').pop().trim())) + ', ' + date(t.s.m.date, 'short') + '</li>'; }).join('');
    }
    var svg = el('msvg'), shown = -1, R = Math.sqrt(visits[grounds[0]] || 1);
    function arc(a, b) {
      if (Math.abs(a[0] - b[0]) > W.w / 2) { var left = a[0] < b[0] ? a : b, right = a[0] < b[0] ? b : a, my = (left[1] + right[1]) / 2; return 'M' + left[0].toFixed(1) + ' ' + left[1].toFixed(1) + 'L0 ' + my.toFixed(1) + 'M' + W.w + ' ' + my.toFixed(1) + 'L' + right[0].toFixed(1) + ' ' + right[1].toFixed(1); }
      var mx = (a[0] + b[0]) / 2, my2 = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), k = Math.min(.25, 30 / (len + 1)) * len * (dx > 0 ? -1 : 1);
      return 'M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + 'Q' + (mx + dy / len * k || mx).toFixed(1) + ' ' + (my2 - dx / len * k || my2).toFixed(1) + ' ' + b[0].toFixed(1) + ' ' + b[1].toFixed(1);
    }
    function draw(i) {
      if (i === shown) return; shown = i; var s = steps[i], seen = {}, trail = [], j, fb = frame(view, i), scale = fb[2] / W.w; aim(fb);
      for (j = 0; j <= i; j++) if (at[j]) seen[at[j].v] = (seen[at[j].v] || 0) + 1;
      el('mdots').innerHTML = Object.keys(seen).map(function (v) { var w = D.where[v], p = A.project(w[1], w[0]); return '<circle class="dot" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + ((1.2 + 3.2 * Math.sqrt(seen[v]) / R) * Math.max(scale, .25)).toFixed(2) + '" data-tip="' + esc(D.venues[v]) + ': ' + plural(seen[v], 'shield match', 'shield matches') + '" data-v="' + v + '"/>'; }).join('');
      var pts = []; for (j = i; j >= 0 && pts.length < 13; j--) if (at[j]) pts.push({ p: at[j].p, s: steps[j] });
      for (j = pts.length - 1; j > 0; j--) trail.push('<path class="hop" d="' + arc(pts[j].p, pts[j - 1].p) + '" style="stroke:' + A.kit(pts[j - 1].s.after)[0] + ';opacity:' + (1 - (j - 1) / 13).toFixed(2) + ';stroke-width:' + (2.2 * Math.max(scale, .3)).toFixed(2) + '"/>');
      el('mtrail').innerHTML = trail.join('');
      var here = at[i] || (pts[0] && { p: pts[0].p }), kit = A.kit(s.after);
      el('mnow').innerHTML = here ? '<circle class="ring" cx="' + here.p[0].toFixed(1) + '" cy="' + here.p[1].toFixed(1) + '" r="' + (9 * Math.max(scale, .3)).toFixed(1) + '" style="stroke:' + kit[0] + '"/><circle class="pin" cx="' + here.p[0].toFixed(1) + '" cy="' + here.p[1].toFixed(1) + '" r="' + (3.6 * Math.max(scale, .3)).toFixed(1) + '" style="fill:' + kit[0] + ';stroke:' + kit[1] + '"/>' : '';
      var m = s.m; el('mcap').innerHTML = '<div class="holder" style="' + A.vars(s.after) + '"><span class="soft">' + date(m.date, 'full') + '</span><b>' + esc(nm(s.after)) + '</b></div><p>' + A.mlink(g, m, esc(nm(m.home)) + ' ' + (m.hs == null ? 'v' : m.hs + '–' + m.as) + ' ' + esc(nm(m.away))) + (m.venue ? ' at ' + esc(m.venue) : '') + '. ' + A.outcome(s, g) + '.' + (at[i] ? '' : ' <span class="soft">This ground isn’t on the map.</span>') + '</p>';
      A.dress(m.date); var ps = A.periodSwitch(m.date); if (el('mpswitch').innerHTML !== ps) el('mpswitch').innerHTML = ps;
      el('mrange').value = i; el('mrange').setAttribute('aria-valuetext', date(m.date) + ', ' + nm(m.home) + ' v ' + nm(m.away));
    }
    function stop() { clearTimeout(timer); cancelAnimationFrame(anim); timer = null; if (el('mplay')) el('mplay').textContent = 'Play'; }
    function tick() { if (!el('msvg')) return stop(); if (shown >= steps.length - 1) return stop(); draw(shown + 1); timer = setTimeout(tick, SPEED[speed][1]); }
    el('mplay').onclick = function () { if (timer) return stop(); if (shown >= steps.length - 1) { shown = -1; draw(0); } this.textContent = 'Pause'; timer = setTimeout(tick, SPEED[speed][1]); };
    el('mrange').oninput = function () { stop(); draw(+this.value); };
    el('mspeed').onchange = function () { speed = this.value; };
    el('mview').onchange = function () { view = this.value; var i = shown; shown = -1; draw(i); };
    svg.onclick = function (e) { var v = e.target.dataset && e.target.dataset.v; if (v && A.on('grounds')) location.hash = '#/' + g + '/ground/' + v; };
    A.cur.redress = function () { var i = shown; shown = -1; draw(i); };
    A.cur.dial = { stop: stop }; // so leaving the page stops the playback
    draw(idx);
    return 'The shield’s travels';
  }, 'map');
})();
