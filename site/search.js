/* Plain-English search: turns "Ireland v England in the 1990s" into filters. */
(function (root) {
  'use strict';
  function fold(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, "'"); }
  var MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  var NICK = {
    'all blacks': 'NZL', 'black ferns': 'NZL', 'new zealand': 'NZL', 'nz': 'NZL', 'springboks': 'RSA', 'boks': 'RSA', 'wallabies': 'AUS', 'wallaroos': 'AUS', 'pumas': 'ARG', 'los pumas': 'ARG',
    'les bleus': 'FRA', 'azzurri': 'ITA', 'brave blossoms': 'JPN', 'red roses': 'ENG', 'western samoa': 'SAM', 'manu samoa': 'SAM', 'flying fijians': 'FIJ', 'eagles': 'USA', 'usa': 'USA', 'america': 'USA', 'holland': 'NED',
    'english': 'ENG', 'irish': 'IRE', 'scottish': 'SCO', 'scots': 'SCO', 'welsh': 'WAL', 'french': 'FRA', 'italian': 'ITA', 'australian': 'AUS', 'south african': 'RSA', 'argentinian': 'ARG', 'japanese': 'JPN', 'samoan': 'SAM', 'canadian': 'CAN'
  };
  var COMPS = [
    [/\b(women'?s )?(rugby )?world cup warm ?-?ups?\b/, /warm-up/], [/\b(women'?s )?(rugby )?world cups?\b|\brwc\b/, /Rugby World Cup$/], [/\bautumn nations cup\b/, /Autumn Nations Cup/],
    [/\b(women'?s )?(six|6) ?nations\b/, /(Six|Five|Home) Nations/]  /* same championship, earlier names */, [/\b(women'?s )?(five|5) ?nations\b/, /Five Nations/], [/\bhome nations\b/, /Home Nations/], [/\btri ?-?nations\b/, /Tri Nations/],
    [/\b(the )?rugby championship\b/, /The Rugby Championship/], [/\bnations championship\b/, /^Nations Championship/], [/\bwxv\b/, /WXV/], [/\bpacific four\b/, /Pacific Four/],
    [/\bautumn( internationals?| tests?)?\b/, /Autumn/], [/\bsummer( internationals?| tests?| tours?)?\b/, /Summer/], [/\btours?\b/, /Tour/], [/\bnations cup\b/, /Nations Cup/]
  ];
  var STOP = new RegExp("\\b(" + ("v|vs|versus|and|against|the|in|at|on|of|shield|raeburn|utrecht|match|matches|game|games|rugby|every|all|show|me|find|when|did|do|does|play|played|playing|between|during|from|to|for|with|a|an|test|tests|fixture|fixtures|result|results|" +
    "who|held|had|has|holds|hold|holding|holder|holders|it|was|were|what|which|year|where|there|is|any|by|season|decade|title|men'?s|women'?s|player|stats|their|my|born").split('|').join('|') + ")\\b", 'g');
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function lastDay(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }

  function parse(text, names, today) {
    var s = ' ' + fold(text).replace(/[?!"]/g, ' ').replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/\s+/g, ' ') + ' ';
    var q = { nations: [], from: null, to: null, day: null, comp: null, compName: null, only: null, winner: null, ask: null, rest: '' }, m;
    function cut(rx, f) { var hit = s.match(rx); if (!hit) return false; if (f(hit) === false) return false; s = s.replace(hit[0], ' '); return true; }
    function range(a, b) { q.from = a; q.to = b; }
    if (/\b(who|which (nation|team|country))\b.*\b(held|had|holds|hold|holder|holders|holding|was|were)\b/.test(s)) q.ask = 'holder';
    if (/\blongest\b/.test(s)) { q.ask = 'longest'; s = s.replace(/\blongest( reigns?| run| spell)?\b/, ' '); }
    if (/\bshortest\b/.test(s)) { q.ask = 'shortest'; s = s.replace(/\bshortest( reigns?| run| spell)?\b/, ' '); }
    if (/\bmost (successful )?defen[cs]es\b/.test(s)) { q.ask = 'defences'; s = s.replace(/\bmost (successful )?defen[cs]es\b/, ' '); }
    cut(/\b(draws?|drawn|ties?|tied)\b/, function () { q.only = 'draw'; });
    cut(/\b(changed hands|changes|took it|taken|upsets?)\b/, function () { q.only = 'change'; });
    cut(/\b(defen[cs]es?|defended|kept)\b/, function () { q.only = 'defence'; });

    // dates, most specific first
    var mon = '(' + MONTHS.map(function (x) { return x.slice(0, 3) + '(?:' + x.slice(3) + ')?'; }).join('|') + '|sept)';
    function mi(x) { return MONTHS.findIndex(function (y) { return y.slice(0, 3) === x.slice(0, 3); }) + 1; }
    function day(y, mo, d) { if (mo < 1 || mo > 12 || d < 1 || d > lastDay(y, mo)) return false; q.day = y + '-' + pad(mo) + '-' + pad(d); range(q.day, q.day); }
    cut(/\b(\d{4})-(\d\d?)-(\d\d?)\b/, function (h) { return day(+h[1], +h[2], +h[3]); }) ||
      cut(/\b(\d\d?)[\/.](\d\d?)[\/.](\d{4})\b/, function (h) { return day(+h[3], +h[2], +h[1]); }) ||
      cut(new RegExp('\\b(\\d\\d?) (?:of )?' + mon + ',? (\\d{4})\\b'), function (h) { return day(+h[3], mi(h[2]), +h[1]); }) ||
      cut(new RegExp('\\b' + mon + ' (\\d\\d?),? (\\d{4})\\b'), function (h) { return day(+h[3], mi(h[1]), +h[2]); }) ||
      cut(new RegExp('\\b' + mon + ' (\\d{4})\\b'), function (h) { var k = mi(h[1]); range(h[2] + '-' + pad(k) + '-01', h[2] + '-' + pad(k) + '-' + pad(lastDay(+h[2], k))); }) ||
      cut(/\b(?:between |from )?(1[89]\d\d|20\d\d) ?(?:and|to|-|–) ?(1[89]\d\d|20\d\d)\b/, function (h) { range(h[1] + '-01-01', h[2] + '-12-31'); }) ||
      cut(/\b(?:since|after) (1[89]\d\d|20\d\d)\b/, function (h) { range(h[1] + '-01-01', '9999-12-31'); }) ||
      cut(/\bbefore (1[89]\d\d|20\d\d)\b/, function (h) { range('0000-01-01', (h[1] - 1) + '-12-31'); }) ||
      cut(/\b(1[89]\d|20\d)0'?s\b/, function (h) { range(h[1] + '0-01-01', h[1] + '9-12-31'); }) ||
      cut(/\b([2-9])0'?s\b/, function (h) { range('19' + h[1] + '0-01-01', '19' + h[1] + '9-12-31'); }) ||
      cut(/\b(1[89]\d\d|20\d\d)\b/, function (h) { range(h[1] + '-01-01', h[1] + '-12-31'); });
    if (!q.from && /\btoday|right now|\bnow\b|\bcurrent(ly)?\b/.test(s) && today) { s = s.replace(/\btoday|right now|\bnow\b|\bcurrent(ly)?\b/, ' '); q.ask = 'holder'; q.day = today; }

    for (var i = 0; i < COMPS.length; i++) if (cut(COMPS[i][0], function () { q.comp = COMPS[i][1]; })) break;

    // nations, in the order they were typed
    var found = [];
    Object.keys(NICK).map(function (k) { return [k, NICK[k]]; }).concat(Object.keys(names).map(function (c) { return [fold(names[c]), c]; }))
      .sort(function (a, b) { return b[0].length - a[0].length; }).forEach(function (p) {
        if (!names[p[1]]) return;
        var at = s.search(new RegExp('\\b' + p[0] + "(?:'s)?\\b"));
        if (at < 0) return;
        found.push([at, p[1], p[0].length]);
        s = s.slice(0, at) + s.slice(at).replace(p[0], function (x) { return '#'.repeat(x.length); });
      });
    found.sort(function (a, b) { return a[0] - b[0]; });
    found.forEach(function (f) { if (q.nations.indexOf(f[1]) < 0) q.nations.push(f[1]); });
    if (q.nations.length === 2 && (m = s.match(/#\s+(beat|beats|beating|defeated|won against)\s+#/))) q.winner = q.nations[0];
    if (q.nations.length === 2 && /#\s+(lost to|losing to|losses to)\s+#/.test(s)) q.winner = q.nations[1];
    q.nations = q.nations.slice(0, 2);
    s = s.replace(/#+('s)?/g, ' ').replace(/\b(beats?|beating|defeated|won|wins?|lost|lose|losses|losing)\b/g, ' ').replace(STOP, ' ');
    q.rest = s.replace(/[^a-z0-9' -]/g, ' ').replace(/\s+/g, ' ').trim();
    return q;
  }

  // Every typed word must start a word of the name
  function nameHit(words, name) {
    var parts = fold(name).split(/[\s-]+/);
    return words.every(function (w) { return parts.some(function (p) { return p.indexOf(w) === 0 || p.replace(/'/g, '').indexOf(w.replace(/'/g, '')) === 0; }); });
  }
  function venueHit(words, venue) { var v = fold(venue); return words.every(function (w) { return v.indexOf(w) > -1; }); }

  root.ShieldSearch = { parse: parse, fold: fold, nameHit: nameHit, venueHit: venueHit };
  if (typeof module !== 'undefined') module.exports = root.ShieldSearch;
})(typeof window !== 'undefined' ? window : globalThis);
