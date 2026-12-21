/* The shield engine: turns a list of Tests into a history of holders.
   Everything on the site (the date wheel, what-if, admin) runs through run(). */
(function (root) {
  'use strict';
  var DAY = 86400000;
  function days(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY); }

  // Data rows -> objects, oldest first
  function unpack(D) {
    return D.matches.map(function (r, i) {
      return {
        id: r[1] + '-' + r[0] + '-' + r[2] + '-' + r[3], date: r[0], g: r[1], home: r[2], away: r[3], hs: r[4], as: r[5],
        win: r[6] === 'H' ? r[2] : r[6] === 'A' ? r[3] : 'D', venue: D.venues[r[7]] || '', comp: D.comps[r[8]] || '', v: r[7], src: D.src ? D.src[i] : null
      };
    });
  }
  function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }

  /* matches: oldest first, one shield's Tests only.
     flips: {matchId: 'ENG' | 'D'} replaces a result. */
  function run(matches, start, flips) {
    var holder = null, steps = [], reigns = [];
    for (var i = 0; i < matches.length; i++) {
      var m = matches[i], win = flips && flips[m.id] ? flips[m.id] : m.win;
      if (holder === null) {
        if (m.date !== start[0] || (m.home !== start[1] && m.away !== start[1])) continue;
        holder = win === 'D' ? start[1] : win;
        steps.push({ m: m, before: null, after: holder, win: win, reign: 0 });
        reigns.push({ n: 1, team: holder, from: m.date, won: m, beat: holder === m.home ? m.away : m.home, matches: [m], defences: 0 });
        continue;
      }
      // Great Britain's women disbanded in 1990 as holders; the shield passed to England.
      if (m.g === 'w' && holder === 'GBR' && m.date >= '1990-05-01') {
        if ((m.home !== 'ENG' && m.away !== 'ENG') || m.home === 'GBR' || m.away === 'GBR') continue;
        close(m.date);
        holder = 'ENG';
        reigns.push({ n: reigns.length + 1, team: 'ENG', from: m.date, won: null, inherited: 'GBR', beat: null, matches: [], defences: 0 });
      }
      if (m.home !== holder && m.away !== holder) continue;
      var after = win === 'D' ? holder : win, r = reigns[reigns.length - 1];
      if (after === holder) { r.matches.push(m); r.defences++; }
      else {
        close(m.date, m);
        reigns.push({ n: reigns.length + 1, team: after, from: m.date, won: m, beat: holder, matches: [m], defences: 0 });
      }
      steps.push({ m: m, before: holder, after: after, win: win, reign: reigns.length - 1 });
      holder = after;
    }
    function close(date, lost) { var r = reigns[reigns.length - 1]; r.to = date; r.lost = lost || null; }
    return { steps: steps, reigns: reigns, holder: holder };
  }

  // The reign in progress at the end of a given day, or null before the first match
  function at(history, date) {
    var a = history.reigns, lo = 0, hi = a.length - 1, hit = -1;
    while (lo <= hi) { var mid = (lo + hi) >> 1; if (a[mid].from <= date) { hit = mid; lo = mid + 1; } else hi = mid - 1; }
    return hit < 0 ? null : a[hit];
  }
  function length(reign, today) { return days(reign.from, reign.to || today); }

  /* Earliest way each nation could hold the shield.
     A nation that could hold it can keep winning, so the set of possible holders only grows. */
  function routes(holder, fixtures) {
    var best = {}; best[holder] = [];
    fixtures.slice().sort(byDate).forEach(function (f) {
      var h = best[f.home], a = best[f.away];
      if (h && !a) best[f.away] = h.concat([{ f: f, from: f.home, to: f.away }]);
      else if (a && !h) best[f.home] = a.concat([{ f: f, from: f.away, to: f.home }]);
    });
    return best;
  }
  // Coming fixtures that are, or could become, shield matches: 'sure' (the holder's next match), 'if' (the holder's later
  // matches, if they still hold it), or 'could' (a side that could have won it by then is playing)
  function upcoming(holder, fixtures) {
    var best = routes(holder, fixtures), first = true;
    function can(t, d) { var r = best[t]; return !!r && (!r.length || r[r.length - 1].f.date < d); }
    return fixtures.slice().sort(byDate).map(function (f) {
      var mine = f.home === holder || f.away === holder, kind = mine ? (first ? 'sure' : 'if') : can(f.home, f.date) || can(f.away, f.date) ? 'could' : null;
      if (mine) first = false; return kind ? { f: f, kind: kind } : null;
    }).filter(Boolean);
  }
  // Games the in-between holders must not lose for a route to stay alive
  function mustHold(route, holder, fixtures) {
    var out = [], cur = holder, since = '';
    route.forEach(function (s) {
      fixtures.forEach(function (f) {
        if (f.date > since && f.date < s.f.date && (f.home === cur || f.away === cur)) out.push({ team: cur, f: f });
      });
      cur = s.to; since = s.f.date;
    });
    return out;
  }

  // When do two histories part, and when (if ever) do they meet again? Once two timelines share a holder they stay together.
  function compare(a, b) {
    var dates = {}, all = [], i, differs = [], first = null, rejoin = null;
    a.reigns.concat(b.reigns).forEach(function (r) { if (!dates[r.from]) { dates[r.from] = 1; all.push(r.from); } });
    all.sort();
    for (i = 0; i < all.length; i++) {
      var x = at(a, all[i]), y = at(b, all[i]);
      differs.push(!x || !y || x.team !== y.team);
      if (differs[i] && first === null) first = i;
    }
    if (first !== null && !differs[differs.length - 1]) { for (i = differs.length - 1; i >= 0 && !differs[i]; i--) rejoin = all[i]; }
    return { from: first === null ? null : all[first], rejoin: rejoin, same: first === null };
  }

  // Change one result and compare with real life
  function whatIf(matches, start, real, flips) {
    var alt = run(matches, start, flips), c = compare(real, alt);
    return { alt: alt, from: c.from, rejoin: c.rejoin, same: c.same };
  }

  /* A chain of changed results, each made inside the timeline before it: [{id, win}, ...].
     Lane 0 is real life. Lane k keeps every change before it, adds change k, and is compared with lane k-1.
     A change has to be a shield match in that timeline, after the timeline split off and before it rejoined.
     The chain stops at the first change that doesn't fit, or that changes nothing (only the first such is kept, to say so). */
  function tree(matches, start, real, chain) {
    var lanes = [{ h: real, flips: {}, parent: -1 }], used = {};
    for (var k = 0; k < chain.length; k++) {
      var c = chain[k], p = lanes[k], st = null, i, f;
      for (i = 0; i < p.h.steps.length; i++) if (p.h.steps[i].m.id === c.id) { st = p.h.steps[i]; break; }
      if (!st || !st.before || used[c.id] || (c.win !== 'D' && c.win !== st.m.home && c.win !== st.m.away) || c.win === st.win) break;
      if (k && (st.m.date <= p.change.date || (p.rejoin && st.m.date >= p.rejoin))) break;
      var flips = {}; for (f in p.flips) flips[f] = p.flips[f]; flips[c.id] = c.win;
      var h = run(matches, start, flips), cmp = compare(p.h, h);
      if (cmp.same && k) break;
      used[c.id] = 1;
      lanes.push({ h: h, flips: flips, parent: k, change: { id: c.id, win: c.win, date: st.m.date }, step: st, from: cmp.from, rejoin: cmp.rejoin, same: cmp.same });
      if (cmp.same) break;
    }
    return lanes;
  }

  /* For every shield match: if the other side had won, when would history have rejoined the real one?
     Walks only the two holders' own fixtures, so the whole list takes milliseconds. */
  function ripples(matches, start, real) {
    var idx = {}, pos = {}, out = [];
    matches.forEach(function (m, i) { pos[m.id] = i; (idx[m.home] = idx[m.home] || []).push(i); (idx[m.away] = idx[m.away] || []).push(i); });
    function after(t, p) { var a = idx[t] || [], lo = 0, hi = a.length; while (lo < hi) { var mid = (lo + hi) >> 1; if (a[mid] > p) hi = mid; else lo = mid + 1; } return lo < a.length ? a[lo] : Infinity; }
    function next(s) { // moves s.p to the holder's next match
      var n = after(s.t, s.p);
      if (matches[0] && matches[0].g === 'w' && s.t === 'GBR' && (n === Infinity || matches[n].date >= '1990-05-01')) {
        n = s.p; do { n = after('ENG', n); } while (n !== Infinity && (matches[n].date < '1990-05-01' || matches[n].home === 'GBR' || matches[n].away === 'GBR'));
        return { n: n, t: 'ENG' };
      }
      return { n: n, t: s.t };
    }
    real.steps.forEach(function (st, k) {
      if (!k) return;
      var other = st.win === st.m.home ? st.m.away : st.win === 'D' ? (st.before === st.m.home ? st.m.away : st.m.home) : st.m.home, p = pos[st.m.id];
      var a = { t: other, p: p }, r = k, rt = st.after, rejoin = null;
      while (a.t !== rt) {
        var x = next(a), rn = r + 1 < real.steps.length ? pos[real.steps[r + 1].m.id] : Infinity, q = Math.min(x.n, rn);
        if (q === Infinity) { rejoin = null; break; }
        if (rn === q) { r++; rt = real.steps[r].after; }
        if (x.n === q) { var m = matches[q]; a = { t: m.win === 'D' ? x.t : m.win, p: q }; }
        rejoin = matches[q].date;
      }
      out.push({ m: st.m, alt: other, rejoin: rejoin, holder: a.t });
    });
    return out;
  }

  root.Shield = { upcoming: upcoming, compare: compare, tree: tree, ripples: ripples, days: days, unpack: unpack, byDate: byDate, run: run, at: at, length: length, routes: routes, mustHold: mustHold, whatIf: whatIf };
  if (typeof module !== 'undefined') module.exports = root.Shield;
})(typeof window !== 'undefined' ? window : globalThis);
