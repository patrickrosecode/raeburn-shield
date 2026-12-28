/* The handover. On the day the shield changes hands, and the day after, the home page opens with the old holder
   in place: the centre of the dial is tossed like the referee's coin and lands on the new holder, whose colour
   spreads out from it, and the new name is engraved on a silver plate under the old one. It plays once for each
   change in each browser. Any tap, key or wheel ends it at once on the finished page; with reduced motion it doesn't play.
   STYLES keeps the toss and the engraving on their own too. */
(function () {
  'use strict';
  var A = window.ShieldApp, el = A.el, live = null, KEY = 'shield-handover', SKIP = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
  function calm() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function side(g, t) { var k = A.kit(t); return { t: t, name: A.nm(t), bg: k[0], two: k[1], ink: A.ink(t), logo: A.on('logos') && window.ShieldLogos && ShieldLogos[g][t] || '' }; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // ---- the scene: who had it, who has it, and a layer over the hero to draw in
  function scene(g) {
    var H = A.H[g], r = H.reigns[H.reigns.length - 1], p = H.reigns[H.reigns.length - 2], hero = el('hero');
    if (!hero || !r || !p || !r.won) return null;
    var o = { g: g, r: r, hero: hero, who: el('who'), dial: el('dial'), was: side(g, p.team), now: side(g, r.team), anims: [], timers: [], done: false };
    o.keep = ['--jersey', '--jersey-ink', '--jersey-2'].map(function (k) { return [k, hero.style.getPropertyValue(k)]; });
    o.layer = document.createElement('div'); o.layer.className = 'ho'; o.layer.setAttribute('aria-hidden', 'true'); hero.appendChild(o.layer);
    return o;
  }
  function box(o, x) { var h = o.hero.getBoundingClientRect(), b = x.getBoundingClientRect(); return { x: b.left - h.left, y: b.top - h.top, w: b.width, h: b.height }; }
  function centre(o) { var d = box(o, o.dial); return { x: d.x + d.w / 2, y: d.y + d.h / 2, u: d.w / 1000 }; } // the dial's centre, and one unit of its 1000-wide drawing in pixels
  function an(o, x, k, t) { var a = x.animate(k, t); o.anims.push(a); return a; }
  function at(o, ms, f) { o.timers.push(setTimeout(function () { if (!o.done && el('hero') === o.hero) f(); else end(o); }, ms)); }
  function put(o, html, css) { var d = document.createElement('div'); d.innerHTML = html; var x = d.firstChild; if (css) for (var k in css) x.style[k] = css[k]; o.layer.appendChild(x); return x; }
  function wear(o, s) { var st = o.hero.style; st.setProperty('--jersey', s.bg); st.setProperty('--jersey-ink', s.ink); st.setProperty('--jersey-2', s.two); }
  function flood(o, s, from, ms) { // the new holder's colour spreads out from a point, as it does when the dial reaches a new holder
    var f = el('flood'), h = o.hero.getBoundingClientRect();
    o.hero.style.setProperty('--jersey-ink', s.ink); o.hero.style.setProperty('--jersey-2', s.two);
    if (!f || getComputedStyle(f).display === 'none') return wear(o, s);
    f.getAnimations().forEach(function (a) { a.cancel(); }); f.style.background = s.bg; f.style.opacity = 1;
    var p = from.x + 'px ' + from.y + 'px', a = an(o, f, [{ clipPath: 'circle(0px at ' + p + ')' }, { clipPath: 'circle(' + Math.hypot(h.width, h.height) + 'px at ' + p + ')' }], { duration: ms || 460, easing: 'cubic-bezier(.3,0,.2,1)' });
    a.onfinish = function () { wear(o, s); f.style.opacity = 0; };
  }
  function words(o) { o.hero.classList.remove('handing'); } // the rest of the hero comes back
  function end(o) {
    if (!o || o.done) return; o.done = true; if (live === o) live = null;
    o.timers.forEach(clearTimeout); o.anims.forEach(function (a) { try { a.cancel(); } catch (e) { /* gone */ } });
    o.layer.remove(); words(o); o.keep.forEach(function (k) { o.hero.style.setProperty(k[0], k[1]); });
    var f = el('flood'); if (f && o.hero.contains(f)) { f.getAnimations().forEach(function (a) { a.cancel(); }); f.style.opacity = 0; }
    o.who.textContent = o.now.name; o.who.style.visibility = ''; o.who.getAnimations().forEach(function (a) { a.cancel(); });
    SKIP.forEach(function (e) { removeEventListener(e, o.skip, true); });
  }

  // ---- the coin: the dial's centre, tossed, landing on the new holder
  function crest(s, cls) { // a disc drawn like the dial's centre: the holder's colour, a fine ring, the logo on white, the name
    return '<div class="hdisc ' + cls + '" style="background:' + s.bg + ';color:' + s.ink + ';--bg:' + s.bg + ';--ring:' + s.two + '">' + (s.logo ? '<i><img src="' + s.logo + '" alt=""></i>' : '') + '<b' + (s.logo ? '' : ' class="bare"') + '>' + A.esc(s.name) + '</b></div>';
  }
  function sized(o, x) { var c = centre(o); x.style.setProperty('--u', c.u + 'px'); x.style.left = c.x - 128 * c.u + 'px'; x.style.top = c.y - 128 * c.u + 'px'; return c; }
  function coin(o, t, dur, gone) {
    var lift = put(o, '<div class="hcoin"><div class="spin">' + crest(o.was, 'front') + '<div class="edge"></div>' + crest(o.now, 'back') + '</div></div>'), spin = lift.firstChild, shadow = put(o, '<div class="hshadow"></div>'), c = sized(o, lift); sized(o, shadow);
    at(o, t, function () {
      an(o, lift, [{ transform: 'translateY(0) scale(1)', easing: 'cubic-bezier(.15,.7,.35,1)' }, { transform: 'translateY(' + c.u * -70 + 'px) scale(1.55)', offset: .5, easing: 'cubic-bezier(.65,0,.85,.35)' }, { transform: 'translateY(0) scale(1)' }], { duration: dur, fill: 'forwards' });
      an(o, shadow, [{ transform: 'none', opacity: .5 }, { transform: 'translate(' + c.u * 40 + 'px,' + c.u * 60 + 'px) scale(1.3)', opacity: .12, offset: .5 }, { transform: 'none', opacity: .5 }], { duration: dur, fill: 'forwards' });
      an(o, spin, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(1980deg)' }], { duration: dur, easing: 'cubic-bezier(.3,.1,.45,1)', fill: 'forwards' }); // five and a half turns: it lands on the back, the new holder
    });
    at(o, t + dur, function () { an(o, lift, [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 260 }); flood(o, o.now, centre(o)); });
    at(o, gone, function () { [lift, shadow].forEach(function (x) { an(o, x, [{ opacity: getComputedStyle(x).opacity }, { opacity: 0 }], { duration: 300, fill: 'forwards' }); }); });
  }
  function flip(o, x) { // the big name turns over, like a card, to the new holder
    var a = an(o, x, [{ transform: 'perspective(900px) rotateX(0)' }, { transform: 'perspective(900px) rotateX(90deg)' }], { duration: 170, easing: 'ease-in' });
    a.onfinish = function () { x.textContent = o.now.name; an(o, x, [{ transform: 'perspective(900px) rotateX(-90deg)' }, { transform: 'perspective(900px) rotateX(0)' }], { duration: 300, easing: 'cubic-bezier(.2,1.5,.4,1)' }); };
  }

  // ---- the engraving: the old name moves up a line, as on a roll of honour, and the new one is cut into a silver plate below it
  function ghost(o, text) { // a copy of the holder's name, laid exactly over it
    var w = box(o, o.who), cs = getComputedStyle(o.who), g = put(o, '<div class="hname"></div>');
    g.textContent = text; g.style.cssText = 'left:' + w.x + 'px;top:' + w.y + 'px;width:' + w.w + 'px;font-size:' + cs.fontSize + ';line-height:' + cs.lineHeight + ';letter-spacing:' + cs.letterSpacing;
    return g;
  }
  function engrave(o, up, plateAt, cutAt, dur, done) {
    var w = box(o, o.who), size = parseFloat(getComputedStyle(o.who).fontSize), plate = ghost(o, ''), old = ghost(o, o.was.name);
    o.who.style.visibility = 'hidden'; old.style.zIndex = 1;
    plate.innerHTML = '<span class="hplate"><span class="cut"></span><span class="sheen"></span></span>';
    var pl = plate.firstChild, cut = pl.firstChild; cut.textContent = o.now.name; pl.style.visibility = 'hidden';
    at(o, up, function () { an(o, old, [{ transform: 'none' }, { transform: 'translateY(' + -(w.h + 10) + 'px) scale(' + Math.min(.36, 34 / size) + ')' }], { duration: 650, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }); });
    at(o, plateAt, function () { pl.style.visibility = ''; an(o, pl, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 320, easing: 'cubic-bezier(.3,0,.2,1)' }); an(o, cut, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 100% 0 0)' }], { duration: 10, fill: 'forwards' }); });
    at(o, cutAt, function () { // the engraver's point runs along the name, cutting it in, and throws off shavings
      var b = box(o, cut), y = b.y + b.h * .52, spark = put(o, '<div class="hspark"></div>', { left: b.x + 'px', top: y + 'px' }), jig = [];
      an(o, cut, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: dur, easing: 'linear', fill: 'forwards' });
      for (var i = 0; i <= 12; i++) jig.push({ transform: 'translate(' + b.w * i / 12 + 'px,' + (i % 12 ? rnd(-.28, .28) * b.h : 0) + 'px)' });
      an(o, spark, jig, { duration: dur, easing: 'linear', fill: 'forwards' });
      at(o, dur, function () { an(o, spark, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }); });
      for (var k = 0; k < 34; k++) (function (k) {
        at(o, k * dur / 34, function () {
          var s = put(o, '<div class="hbit"></div>', { left: b.x + b.w * k / 34 + 'px', top: y + rnd(-.25, .25) * b.h + 'px' });
          an(o, s, [{ transform: 'none', opacity: 1 }, { transform: 'translate(' + rnd(-30, 50) + 'px,' + rnd(40, 110) + 'px) rotate(' + rnd(-300, 300) + 'deg)', opacity: 0 }], { duration: rnd(500, 900), easing: 'cubic-bezier(.3,0,.9,.6)', fill: 'forwards' });
        });
      })(k);
    });
    at(o, cutAt + dur + 100, function () { an(o, pl.lastChild, [{ transform: 'translateX(-120%) skewX(-18deg)' }, { transform: 'translateX(320%) skewX(-18deg)' }], { duration: 650, easing: 'ease-in-out', fill: 'forwards' }); });
    at(o, done, function () { // the plate fades into the page's own name
      o.who.textContent = o.now.name; o.who.style.visibility = '';
      [plate, old].forEach(function (x) { an(o, x, [{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: 'forwards' }); });
      words(o);
    });
  }

  var STYLES = {
    both: function (o) { coin(o, 600, 1400, 4250); engrave(o, 600, 1250, 2150, 1300, 4250); at(o, 4800, function () { end(o); }); },
    toss: function (o) { var g = ghost(o, o.was.name); o.who.style.visibility = 'hidden'; coin(o, 650, 1500, 3300); at(o, 2150, function () { flip(o, g); }); at(o, 2700, function () { o.who.style.visibility = ''; g.remove(); words(o); }); at(o, 3650, function () { end(o); }); },
    engrave: function (o) { at(o, 700, function () { flood(o, o.now, centre(o), 620); }); engrave(o, 700, 1350, 1750, 1500, 4150); at(o, 4700, function () { end(o); }); }
  };
  function play(style, g) {
    end(live); var o = scene(g || A.cur.g); if (!o) return null;
    live = o; o.skip = function () { end(o); };
    if (calm()) { end(o); return o; }
    o.hero.classList.add('handing', 'snap'); void o.hero.offsetWidth; o.hero.classList.remove('snap'); wear(o, o.was); // open on the old holder, the rest of the hero gone at once
    setTimeout(function () { if (!o.done) SKIP.forEach(function (e) { addEventListener(e, o.skip, true); }); }, 50);
    (STYLES[style] || STYLES.both)(o); return o;
  }
  // due: the newest reign began today or yesterday, and this browser hasn't been shown it
  function seen() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function due(g, today) { var H = A.H[g], r = H.reigns[H.reigns.length - 1], age = r && r.won ? A.S.days(r.from, today || A.local()) : -1; return age >= 0 && age <= 1 && seen()[g] !== r.n; }
  A.hook('', function (g, args) {
    if (args[0] || !due(g)) return;
    var s = seen(), H = A.H[g]; s[g] = H.reigns[H.reigns.length - 1].n; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* plays each visit in a private window */ }
    play('both', g);
  });
  A.hook('*', function () { if (live && el('hero') !== live.hero) end(live); });
  window.ShieldHandover = { play: play, due: due, end: function () { end(live); }, playing: function () { return !!live; } };
})();
