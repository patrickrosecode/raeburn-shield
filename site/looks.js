/* Which look the page wears on which date, and the drawings each look needs.
   Every look copies a real object of its time, and changes on a date when something really changed. */
(function (root) {
  'use strict';
  var LOOKS = [ // [up to this date, key, name]
    ['1900-01-01', 'v', 'a Victorian handbill'],
    ['1927-10-06', 's', 'a silent film'],                 // the first talkie, The Jazz Singer
    ['1939-09-03', 'f', 'a pink sports paper'],           // war is declared
    ['1960-01-01', 'm', 'black-and-white television'],    // the sixties begin
    ['1974-01-01', 'k', 'the swinging sixties'],
    ['1995-01-01', 't', 'teletext'],
    ['2009-01-01', 'w', 'the early web'],
    ['9999', 'n', 'today']
  ];
  function pt(r, a) { a = (a - 90) * Math.PI / 180; return (r * Math.cos(a)).toFixed(1) + ' ' + (r * Math.sin(a)).toFixed(1); }
  function wedge(r1, r2, a, b) { return 'M' + pt(r1, a) + 'L' + pt(r2, a) + 'L' + pt(r2, b) + 'L' + pt(r1, b) + 'Z'; }
  function rays(n, r1, r2, share) { var d = ''; for (var i = 0; i < n; i++) d += wedge(r1, r2, i * 360 / n, (i + share) * 360 / n); return d; }

  // ---- drawn round the dial, in the dial's own units (500 = its edge), so they line up at every screen size
  function grating(x, y, w) { var s = ''; for (var i = 0; i < 120 / w; i += 2) s += '<rect x="' + (x + i * w) + '" y="' + y + '" width="' + w + '" height="120"/>'; return '<rect class="back" x="' + x + '" y="' + y + '" width="120" height="120"/>' + s; }
  var AROUND = '<svg class="around" viewBox="-500 -500 1000 1000" aria-hidden="true"><defs>' +
    '<pattern id="grid" x="-62.5" y="-62.5" width="125" height="125" patternUnits="userSpaceOnUse"><path d="M0 0H125M0 0V125"/></pattern><pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="6.5" cy="6.5" r="4.1"/></pattern></defs>' +
    '<g class="for-s"><circle class="film" r="528"/><circle class="holes" r="528"/><circle class="line" r="552"/></g>' + // film wound round the dial
    '<g class="for-f"><rect x="-506" y="-506" width="1012" height="1012" fill="url(#dots)"/></g>' + // a newspaper photograph
    '<g class="for-m"><rect x="-6000" y="-6000" width="12000" height="12000" fill="url(#grid)"/>' + grating(-497, -497, 12) + grating(377, -497, 6) + grating(-497, 377, 5) + grating(377, 377, 8) + '<circle class="ring" r="506"/></g>' +
    '<g class="for-k"><path class="rays" d="' + rays(22, 0, 5000, .5) + '"/>' + ['#6a2a8c', '#12a5a0', '#ffc61a', '#ff7a1a', '#e0236e'].map(function (c, i) { return '<circle r="' + (596 - i * 18) + '" fill="' + c + '"/>'; }).join('') + '</g></svg>';

  root.ShieldLooks = { list: LOOKS, at: function (d) { return LOOKS.filter(function (l) { return d < l[0]; })[0]; }, around: AROUND };
})(window);
