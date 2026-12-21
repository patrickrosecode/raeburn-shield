/* The shield as a date dial. Laid out like the real one: a wide outer band, an oak ridge, an inner band,
   another ridge and a centre. Outer band = years, inner band = months, centre = days.
   Twist a band, scroll over it, tap a label, or focus its window and use the arrow keys. */
(function (root) {
  'use strict';
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var EDGE = { ym: 339, md: 211 }; // where one band's touch area ends and the next begins
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dim(y, m) { return new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); }
  function pt(r, a) { a = (a - 90) * Math.PI / 180; return (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a)).toFixed(2); }
  function seg(r1, r2, a, b) { var big = b - a > 180 ? 1 : 0; return 'M' + pt(r2, a) + 'A' + r2 + ' ' + r2 + ' 0 ' + big + ' 1 ' + pt(r2, b) + 'L' + pt(r1, b) + 'A' + r1 + ' ' + r1 + ' 0 ' + big + ' 0 ' + pt(r1, a) + 'Z'; }
  function svg(cls, inner, more) { return '<svg class="l ' + cls + '" viewBox="-500 -500 1000 1000" ' + (more || 'aria-hidden="true"') + '>' + inner + '</svg>'; }

  /* o: {women, title, first, last, reigns, kit(code), ink(code), name(code), holder(date), change(date, settled)} */
  root.ShieldDial = function (box, o) {
    var y0 = +o.first.slice(0, 4), y1 = +o.last.slice(0, 4), N = y1 - y0 + 1, SY = 360 / (N + (o.women ? 1 : 4)), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var Y = y1, Mo = 0, Dy = 1, want = 1, date = '', cur = { y: 0, m: 0, d: 0 }, goal = { y: 0, m: 0, d: 0 }, off = { y: 0, m: 0, d: 0 }, raf = 0, drag = null, spin = null, roll = { y: 0, m: 0, d: 0 }, settle = 0, dead = false;
    function frac(m, d, n) { return (m + (d - 1) / n) / 12; }
    function yearAngle(iso) { var y = +iso.slice(0, 4), m = iso.slice(5, 7) - 1; return (y - y0 + frac(m, +iso.slice(8), dim(y, m))) * SY; }
    function fill(c) { var k = o.kit(c); return 'style="--a:' + k[0] + ';--b:' + k[1] + '"'; }

    // ---- drawing
    var strip = o.reigns.map(function (r) { var a = yearAngle(r.from), b = yearAngle(r.to || o.last); return '<path class="hold" ' + fill(r.team) + ' d="' + seg(458, 476, a, Math.max(b, a + .3)) + '"/>'; }).join('');
    var years = '';
    for (var i = 0; i < N; i++) {
      var yy = y0 + i, a = (i + .5) * SY, dec = yy % 10 === 0;
      years += o.women ? '<g transform="rotate(' + a.toFixed(3) + ')"><circle class="plaque" cy="-408" r="27"/><text class="yl w" y="-402">' + yy + '</text></g>'
        : '<g transform="rotate(' + a.toFixed(3) + ')">' + '<text class="yl' + (dec ? ' bold' : '') + '" transform="translate(0,-450) rotate(90)" dy=".35em">' + yy + '</text>' + (dec ? '<text class="dec" y="-366">' + yy + '</text><text class="dec big" y="-390">' + yy + '</text>' : '') + '</g>';
    }
    var months = MON.map(function (n, i) {
      return '<g transform="rotate(' + (i * 30 + 15) + ')">' + (o.women ? '<circle class="plaque" cy="-262" r="43"/><text class="ml" y="-252">' + n.slice(0, 3) + '</text>' : '<text class="ml long" y="-252">' + n + '</text><text class="ml brief" y="-250">' + n.slice(0, 3) + '</text>') + '</g>' + '<path class="tick" d="M' + pt(226, i * 30) + 'L' + pt(300, i * 30) + '"/>';
    }).join('');
    var wood = function (r, w) { return '<circle class="wood" r="' + r + '" stroke-width="' + w + '"/>'; }, bevel = function (r, w) { return '<circle class="hi" r="' + (r + w / 2 - 1.5) + '"/><circle class="lo" r="' + (r - w / 2 + 1.5) + '"/>'; };
    box.classList.add('dial'); box.classList.toggle('utrecht', !!o.women);
    box.innerHTML =
      svg('base', '<circle class="face" r="488"/>') +
      svg('ry', strip + years) + svg('rm', '<g class="ms"></g>' + months) + svg('rd', '') +
      svg('over', '<defs><filter id="oak" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".006 .16" numOctaves="3" seed="7" result="n"/><feColorMatrix in="n" values="0 0 0 0 .13  0 0 0 0 .06  0 0 0 0 .02  2.6 0 0 0 -.92"/><feComposite in2="SourceAlpha" operator="in" result="g"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="g"/></feMerge></filter>' +
        '<pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="5" height="5" style="fill:var(--face)"/><rect width="2.6" height="5" style="fill:var(--rim)"/></pattern><path id="rim-text" d="M' + pt(-344, 88) + 'A344 344 0 0 0 ' + pt(-344, -88) + '"/></defs>' +
        '<g class="woods">' + wood(488, 24) + wood(339, 26) + wood(211, 22) + '</g>' + bevel(488, 24) + bevel(339, 26) + bevel(211, 22) +
        '<text class="carve" dy="0"><textPath href="#rim-text" startOffset="50%">' + o.title + '</textPath></text>' +
        '<circle class="core" r="128"/><circle class="core2" r="121"/><g class="crest" style="display:none"><circle r="57" cy="-44"/><image width="92" height="92" x="-46" y="-90"/></g><text class="cn"></text><text class="cs" y="78"></text>' +
        '<g class="lens" data-ring="y" role="spinbutton" tabindex="0" aria-label="Year"><rect x="-64" y="-452" width="128" height="88" rx="10"/><path class="pin" d="M-15 -500h30l-15 46z"/><text y="-389">' + y1 + '</text></g>' +
        '<g class="lens" data-ring="m" role="spinbutton" tabindex="0" aria-label="Month"><rect x="-88" y="-301" width="176" height="66" rx="9"/><text y="-255"></text></g>' +
        '<g class="lens" data-ring="d" role="spinbutton" tabindex="0" aria-label="Day"><rect x="-36" y="-198" width="72" height="62" rx="9"/><text y="-151"></text></g>', 'role="group" aria-label="Date dial"');
    var q = function (s) { return box.querySelector(s); }, R = { y: q('.ry'), m: q('.rm'), d: q('.rd') }, lens = { y: q('[data-ring=y]'), m: q('[data-ring=m]'), d: q('[data-ring=d]') }, core = q('.core'), core2 = q('.core2'), cn = q('.cn'), cs = q('.cs'), crest = q('.crest'), ms = q('.ms'), drawnYear = 0, drawnDays = 0, drawnTeam = '', look = '';

    function drawYear(y) { // who held it on each day of this year, round the edge of the month band
      if (drawnYear === y) return; drawnYear = y;
      var s = y + '-01-01', e = y + '-12-31';
      function at(iso) { return iso < s ? 0 : iso > e ? 360 : frac(iso.slice(5, 7) - 1, +iso.slice(8), dim(y, iso.slice(5, 7) - 1)) * 360; }
      ms.innerHTML = o.reigns.filter(function (r) { return r.from <= e && (r.to || o.last) >= s; }).map(function (r) { var a = at(r.from), b = at(r.to || o.last); return '<path class="hold" ' + fill(r.team) + ' d="' + (b - a >= 359.9 ? seg(309, 325, 0, 180) + seg(309, 325, 180, 359.99) : seg(309, 325, a, Math.max(b, a + 1))) + '"/>'; }).join('');
    }
    function drawDays(n) {
      if (drawnDays === n) return; drawnDays = n; var h = '';
      for (var i = 0; i < n; i++) h += '<text class="dl" transform="rotate(' + (i * 360 / n).toFixed(3) + ')" y="-160">' + (i + 1) + '</text>';
      R.d.innerHTML = h;
    }
    function label() {
      [['y', Y, '' + Y, y0, y1], ['m', Mo + 1, MON[Mo], 1, 12], ['d', Dy, '' + Dy, 1, dim(Y, Mo)]].forEach(function (z) {
        var g = lens[z[0]]; g.lastChild.textContent = z[2]; g.setAttribute('aria-valuenow', z[1]); g.setAttribute('aria-valuetext', z[2]); g.setAttribute('aria-valuemin', z[3]); g.setAttribute('aria-valuemax', z[4]);
      });
      var h = o.holder(date);
      if (h.team !== drawnTeam) {
        drawnTeam = h.team; var k = o.kit(h.team), w = o.name(h.team).split(' '); core.style.fill = k[0]; core2.style.stroke = k[1]; cn.style.fill = cs.style.fill = o.ink(h.team);
        var logo = o.logo ? o.logo(h.team) : ''; crest.style.display = logo ? '' : 'none'; if (logo) crest.lastChild.setAttribute('href', logo); else crest.lastChild.removeAttribute('href');
        if (logo) w = [w.join(' ')]; // with a logo, the name sits on one line under it
        var ys = logo ? [52] : (w.length > 1 ? [-16, 34] : [18]);
        cn.innerHTML = w.map(function (x, i) { return '<tspan x="0" y="' + ys[i] + '">' + x + '</tspan>'; }).join(''); cs.setAttribute('y', logo ? 88 : 78); cs.style.fontSize = logo ? '20px' : ''; fit();
      }
      cs.textContent = h.day; if (look !== document.documentElement.dataset.era || lens.m.lastChild.textContent.length > 8) { look = document.documentElement.dataset.era; fit(); }
    }

    function fit() { // the name fills the centre whatever the typeface
      var n = cn.children.length, logo = crest.style.display !== 'none', size = logo ? 40 : (n > 1 ? 54 : 68), room = logo ? 200 : 212; cn.style.fontSize = size + 'px';
      var w = Math.max.apply(null, [].map.call(cn.children, function (t) { return t.getComputedTextLength(); }));
      if (w > room) cn.style.fontSize = (size * room / w).toFixed(1) + 'px';
      Object.keys(lens).forEach(function (k) { var t = lens[k].lastChild, room = { y: 112, m: 156, d: 58 }[k]; t.style.fontSize = ''; var l = t.getComputedTextLength(); if (l > room) t.style.fontSize = (parseFloat(getComputedStyle(t).fontSize) * room / l).toFixed(1) + 'px'; });
    }

    // ---- the date
    function iso() { return Y + '-' + pad(Mo + 1) + '-' + pad(Dy); }
    function put(d, keep) { // clamps, redraws, reports; returns false when nothing moved
      if (d < o.first) d = o.first; if (d > o.last) d = o.last; if (d === date) return false;
      date = d; Y = +d.slice(0, 4); Mo = d.slice(5, 7) - 1; Dy = +d.slice(8); if (!keep) want = Dy;
      var n = dim(Y, Mo); drawYear(Y); drawDays(n); label();
      goal.y = -yearAngle(d); goal.m = -(Mo + (Dy - 1) / n) * 30; goal.d = -(Dy - 1) * 360 / n;
      clearTimeout(settle); settle = setTimeout(function () { settle = 0; if (!dead) { o.change(date, true); fit(); calmed(); } }, 350); o.change(date, false); wake(); return true;
    }
    function step(ring, n) {
      if (ring === 'd') { var t = new Date(Date.UTC(Y, Mo, Dy + n)); return put(t.toISOString().slice(0, 10)); }
      var k = ring === 'y' ? Y * 12 + Mo + n * 12 : Y * 12 + Mo + n, y = Math.floor(k / 12), m = k - y * 12;
      if (y < y0) return put(o.first); if (y > y1) return put(o.last);
      return put(y + '-' + pad(m + 1) + '-' + pad(Math.min(want, dim(y, m))), true);
    }
    function size(ring) { return ring === 'y' ? SY : ring === 'm' ? 30 : 360 / dim(Y, Mo); }

    // ---- movement: every band eases towards where the date says it should be
    function wake() { if (!raf && !dead) { box.dataset.busy = ''; raf = requestAnimationFrame(frame); } }
    function calmed() { if (!raf && !settle && !spin) delete box.dataset.busy; }
    function frame() {
      raf = 0; if (!box.isConnected) { dead = true; return; }
      var busy = false;
      if (spin) { turn(spin.ring, spin.v); spin.v *= .955; if (Math.abs(spin.v) < .06 || spin.stop) { off[spin.ring] = 0; spin = null; } busy = true; }
      ['y', 'm', 'd'].forEach(function (k) {
        var t = goal[k] + off[k], held = (drag && drag.ring === k) || (spin && spin.ring === k);
        if (k !== 'y') t = cur[k] + ((t - cur[k]) % 360 + 540) % 360 - 180; // take the short way round
        var d = t - cur[k]; cur[k] = held || calm || Math.abs(d) < .02 ? t : cur[k] + d * .24; if (cur[k] !== t) busy = true;
        R[k].style.transform = 'rotate(' + cur[k].toFixed(3) + 'deg)';
      });
      if (busy) wake(); else calmed();
    }
    function turn(ring, deg) { // clockwise goes back in time
      var s = size(ring), total = off[ring] + deg, n = Math.round(total / s);
      if (n && !step(ring, -n)) { off[ring] = Math.max(-s * .4, Math.min(s * .4, total)); if (spin) spin.stop = true; return; }
      off[ring] = total - n * s; wake();
    }
    function polar(e) { var b = box.getBoundingClientRect(), x = (e.clientX - b.left - b.width / 2) / b.width * 1000, y = (e.clientY - b.top - b.height / 2) / b.height * 1000; return { r: Math.hypot(x, y), a: Math.atan2(x, -y) * 180 / Math.PI }; }
    function ringAt(r) { return r > 505 ? null : r > EDGE.ym ? 'y' : r > EDGE.md ? 'm' : 'd'; }
    function user() { box.dispatchEvent(new CustomEvent('grab')); }

    box.addEventListener('pointerdown', function (e) {
      var p = polar(e), ring = ringAt(p.r); if (!ring || e.button) return;
      user(); spin = null; off = { y: 0, m: 0, d: 0 }; drag = { ring: ring, a: p.a, moved: 0, trail: [] }; box.setPointerCapture(e.pointerId); box.dataset.held = ring;
    });
    box.addEventListener('touchstart', function (e) { if (e.touches.length === 1 && ringAt(polar(e.touches[0]).r)) e.preventDefault(); }, { passive: false }); // a twist must never scroll the page
    box.addEventListener('pointermove', function (e) {
      var p = polar(e);
      if (!drag) { var h = ringAt(p.r); if (h) box.dataset.over = h; else delete box.dataset.over; return; }
      var d = ((p.a - drag.a) % 360 + 540) % 360 - 180; drag.a = p.a; if (p.r < 90) d *= p.r / 90; // near the middle a tiny move is a big angle
      drag.moved += Math.abs(d); drag.trail.push([e.timeStamp, d]); if (drag.trail.length > 8) drag.trail.shift();
      if (drag.moved > 1) { var was = date; turn(drag.ring, d); if (was !== date && e.pointerType === 'touch' && navigator.vibrate) navigator.vibrate(3); wake(); }
    });
    function drop(e) {
      if (!drag) return; var g = drag; drag = null; delete box.dataset.held;
      if (e.type === 'pointerup' && g.moved <= 1) { // a tap goes to the label under it
        var p = polar(e), pos = (((p.a - cur[g.ring]) % 360) + 360) % 360;
        if (g.ring === 'y') { var i = Math.floor(pos / SY); if (i < N) step('y', y0 + i - Y); } else if (g.ring === 'm') step('m', Math.floor(pos / 30) - Mo); else if (p.r > 135) step('d', Math.round(pos / size('d')) % dim(Y, Mo) + 1 - Dy);
      } else {
        var recent = g.trail.filter(function (t) { return e.timeStamp - t[0] < 90; }), v = recent.length > 1 ? recent.reduce(function (s, t) { return s + t[1]; }, 0) / Math.max(16, e.timeStamp - recent[0][0]) * 16 : 0;
        if (!calm && Math.abs(v) > .5) spin = { ring: g.ring, v: Math.max(-14, Math.min(14, v)) }; else off[g.ring] = 0;
      }
      wake();
    }
    box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop);
    box.addEventListener('pointerleave', function () { if (!drag) delete box.dataset.over; });
    box.addEventListener('wheel', function (e) { // scrolling down digs back into the past
      var ring = ringAt(polar(e).r); if (!ring || e.ctrlKey || !e.deltaY) return;
      if ((e.deltaY < 0 && date === o.last) || (e.deltaY > 0 && date === o.first)) return; // nothing further that way, so let the page scroll
      e.preventDefault(); user(); spin = null; var px = e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? 300 : 1), per = ring === 'y' ? 34 : 60;
      if (roll[ring] * px < 0) roll[ring] = 0; roll[ring] += px; var n = Math.trunc(roll[ring] / per); if (n) { roll[ring] -= n * per; step(ring, -n); }
    }, { passive: false });
    box.addEventListener('keydown', function (e) {
      var g = e.target.closest && e.target.closest('[data-ring]'); if (!g) return; var ring = g.dataset.ring, big = ring === 'y' ? 10 : ring === 'm' ? 3 : 7;
      var n = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: big, PageDown: -big }[e.key];
      if (e.key === 'Home') { e.preventDefault(); user(); put(o.first); } else if (e.key === 'End') { e.preventDefault(); user(); put(o.last); } else if (n) { e.preventDefault(); user(); step(ring, n); }
    });
    if (document.fonts) { document.fonts.addEventListener('loadingdone', function () { if (!dead && box.isConnected) fit(); }); }
    var watch = new ResizeObserver(function () { box.classList.toggle('tiny', box.clientWidth < 460); }); watch.observe(box);
    return { set: function (d, jump) { spin = null; off = { y: 0, m: 0, d: 0 }; put(d); if (jump) { cur.y = goal.y; cur.m = goal.m; cur.d = goal.d; wake(); } }, get: function () { return date; }, fit: fit, stop: function () { dead = true; clearTimeout(settle); watch.disconnect(); } };
  };
})(window);
