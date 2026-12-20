// Checks the browser engine against the Python build, then exercises what-if and routes.
global.window = global; require('../site/data.js'); const S = require('../site/engine.js'), D = window.SHIELD_DATA, X = require('./expected.json');
const all = S.unpack(D); let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const H = {}, M = {};
for (const g of ['m', 'w']) {
  M[g] = all.filter(m => m.g === g).sort(S.byDate); H[g] = S.run(M[g], D.start[g]);
  const path = H[g].steps.map(s => [s.m.date, s.after]);
  ok(JSON.stringify(path) === JSON.stringify(X[g].path), g + ': same ' + path.length + ' steps as the Python build');
  ok(H[g].holder === X[g].holder && H[g].reigns.length === X[g].reigns + (g === 'w' ? 1 : 0), g + ': holder ' + H[g].holder + ', ' + H[g].reigns.length + ' reigns');
}
const who = (g, d) => { const r = S.at(H[g], d); return r && r.team; };
ok(who('m', '1870-01-01') === null, 'nobody before 1871'); ok(who('m', '1999-10-15') === 'SAM', 'Samoa held it on 15 Oct 1999');
ok(who('m', '2019-10-01') === 'JPN', 'Japan held it on 1 Oct 2019'); ok(who('m', '2026-12-20') === 'IRE', 'Ireland hold it now'); ok(who('w', '1990-12-01') === 'ENG', 'England inherited from Great Britain');
for (const g of ['m', 'w']) { // the fast version must agree with replaying every match
  const t = Date.now(), fast = S.ripples(M[g], D.start[g], H[g]), ms = Date.now() - t; let wrong = 0;
  for (const r of fast) { const w = S.whatIf(M[g], D.start[g], H[g], { [r.m.id]: r.alt }); if ((w.rejoin || null) !== r.rejoin || w.alt.holder !== (r.rejoin ? H[g].holder : r.holder)) { wrong++; if (wrong < 4) console.log(r.m.id, r.alt, 'fast', r.rejoin, r.holder, 'slow', w.rejoin, w.alt.holder); } }
  ok(!wrong, g + ': ripples agree with a full replay for ' + fast.length + ' matches (' + ms + ' ms), ' + fast.filter(r => !r.rejoin).length + ' still matter today: ' + fast.filter(r => !r.rejoin).map(r => r.m.id + '>' + r.alt + '=' + r.holder).join(' '));
}
const Q = require('../site/search.js'), T = D.teams;
const P = (q, f) => { const r = Q.parse(q, T, '2026-12-20'); ok(f(r), 'search "' + q + '" -> ' + JSON.stringify({ n: r.nations, from: r.from, to: r.to, day: r.day, comp: r.comp && String(r.comp), only: r.only, win: r.winner, ask: r.ask, rest: r.rest })); };
P('Ireland v England', r => r.nations.join() === 'IRE,ENG' && !r.rest); P('Six Nations 1990s', r => r.comp && r.from === '1990-01-01' && r.to === '1999-12-31' && !r.rest);
P('14 November 2026', r => r.day === '2026-11-14'); P('Who held it on 14 October 1999?', r => r.ask === 'holder' && r.day === '1999-10-14' && !r.rest); P('World Cup 2019 Japan', r => r.comp && r.nations[0] === 'JPN' && r.from === '2019-01-01');
P('Draws in Dublin', r => r.only === 'draw' && r.rest === 'dublin'); P('Wales beat England', r => r.winner === 'WAL'); P('England lost to Scotland', r => r.winner === 'SCO'); P('All Blacks vs Springboks since 2015', r => r.nations.join() === 'NZL,RSA' && r.from === '2015-01-01' && !r.rest);
P('Dan Carter', r => r.rest === 'dan carter' && !r.nations.length); P('longest reign', r => r.ask === 'longest' && !r.rest); P('ireland england twickenham', r => r.rest === 'twickenham'); P('31 February 2001', r => r.day === null); P('november 2026', r => r.from === '2026-11-01' && r.to === '2026-11-30'); P('who holds it now', r => r.ask === 'holder' && !r.rest); P('', r => !r.rest); P("Peter O'Mahony", r => r.rest === "peter o'mahony"); P('Johnny May', r => r.rest === 'johnny may');
const fx = g => D.fixtures.filter(f => f[1] === g).map(f => ({ date: f[0], home: f[2], away: f[3], id: f[0] + f[2] + f[3] }));
const R = S.routes(H.m.holder, fx('m')); ok(Object.keys(R).every(k => R[k].every((x, i, l) => !i || x.f.date > l[i - 1].f.date)), 'routes to the shield run forwards in time');
if (D.built < '2027-02-05') ok(R.ENG.length === 1 && R.ENG[0].f.date === '2027-02-05', 'England could take it on 5 Feb 2027'); if (process.argv[2]) console.log(Object.keys(R).map(k => k + ' ' + (R[k].length ? R[k][R[k].length - 1].f.date + ' via ' + R[k].map(x => x.from + '>' + x.to).join(',') : 'holds')).join('\n'));
process.exit(bad ? 1 : 0);
