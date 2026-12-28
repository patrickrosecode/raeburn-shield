// Writes the files people can follow from outside the site, from site/data.js:
//   site/shield-m.ics, shield-w.ics   calendars of coming matches that are or could become shield matches
//   site/feed-m.xml, feed-w.xml       news feeds with an entry each time the shield changes hands
//   site/holder.js                    today's holders, for the small box other sites can show (site/box.html)
//   site/widgets/data.js              every reign and shield match, the next defences, colours and logos, for the widgets other sites can show
// Run by tools/update.py after each update: node tools/feeds.js
const fs = require('fs'), path = require('path'), SITE = 'https://patrickrosecode.github.io/raeburn-shield/', OUT = path.join(__dirname, '..', 'site');
global.window = global; require(path.join(OUT, 'data.js')); const S = require(path.join(OUT, 'engine.js')), D = window.SHIELD_DATA;
const NAME = { m: 'Raeburn Shield', w: 'Utrecht Shield' }, nm = c => D.teams[c] || c, all = S.unpack(D), out = { built: D.built };
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const day = d => +d.slice(8) + ' ' + MON[d.slice(5, 7) - 1] + ' ' + d.slice(0, 4);
const ics = s => String(s).replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
const xml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fold = l => { const o = []; while (l.length > 74) { o.push(l.slice(0, 74)); l = ' ' + l.slice(74); } o.push(l); return o.join('\r\n'); };
for (const g of ['m', 'w']) {
  const M = all.filter(m => m.g === g).sort(S.byDate), H = S.run(M, D.start[g]), h = H.holder, r = H.reigns[H.reigns.length - 1];
  const F = D.fixtures.filter(f => f[1] === g).map(f => ({ date: f[0], home: f[2], away: f[3], venue: D.venues[f[4]] || '', comp: D.comps[f[5]] || '', id: g + '-' + f[0] + '-' + f[2] + '-' + f[3] }));
  const up = S.upcoming(h, F), stamp = D.built.replace(/-/g, '') + 'T060000Z';
  const ev = up.map(({ f, kind }) => {
    const end = new Date(f.date + 'T00:00:00Z'); end.setUTCDate(end.getUTCDate() + 1);
    const what = kind === 'sure' ? NAME[g] + ' match' : kind === 'if' ? NAME[g] + ' match if ' + nm(h) + ' still hold it' : 'Could be a ' + NAME[g] + ' match';
    return ['BEGIN:VEVENT', 'UID:' + f.id + '@raeburn-shield', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + f.date.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + end.toISOString().slice(0, 10).replace(/-/g, ''),
      'SUMMARY:' + ics(nm(f.home) + ' v ' + nm(f.away) + ' (' + what + ')'), f.venue ? 'LOCATION:' + ics(f.venue) : '', 'DESCRIPTION:' + ics(f.comp + '. ' + nm(h) + ' hold the ' + NAME[g] + ' as of ' + day(D.built) + '. ' + SITE + '#/' + g + '/next'), 'URL:' + SITE + '#/' + g + '/next', 'END:VEVENT'].filter(Boolean).map(fold).join('\r\n');
  });
  fs.writeFileSync(path.join(OUT, 'shield-' + g + '.ics'), ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Raeburn Shield unofficial//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + ics(NAME[g] + ' matches'), 'X-PUBLISHED-TTL:PT12H', 'REFRESH-INTERVAL;VALUE=DURATION:PT12H'].join('\r\n') + '\r\n' + ev.join('\r\n') + (ev.length ? '\r\n' : '') + 'END:VCALENDAR\r\n');
  const items = H.reigns.slice(-30).reverse().filter(x => x.won).map(x => {
    const m = x.won, sc = m.hs == null ? '' : ' ' + Math.max(m.hs, m.as) + '–' + Math.min(m.hs, m.as);
    return '<item><title>' + xml(nm(x.team) + ' take the ' + NAME[g]) + '</title><link>' + SITE + '#/' + g + '/match/' + m.id + '</link><guid isPermaLink="false">' + m.id + '</guid><pubDate>' + new Date(m.date + 'T18:00:00Z').toUTCString() + '</pubDate><description>' + xml(nm(x.team) + ' beat ' + nm(x.beat) + sc + ' on ' + day(m.date) + (m.venue ? ' at ' + m.venue : '') + ' to take the ' + NAME[g] + '.') + '</description></item>';
  });
  fs.writeFileSync(path.join(OUT, 'feed-' + g + '.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>' + NAME[g] + ': changes of holder</title><link>' + SITE + '#/' + g + '</link><description>A new entry each time the ' + NAME[g] + ' changes hands. Unofficial, compiled from Wikipedia.</description><language>en-gb</language>' + items.join('') + '</channel></rss>\n');
  const nx = up.find(x => x.kind === 'sure');
  out[g] = { name: NAME[g], holder: nm(h), code: h, since: r.from, beat: r.beat ? nm(r.beat) : '', score: r.won && r.won.hs != null ? Math.max(r.won.hs, r.won.as) + '–' + Math.min(r.won.hs, r.won.as) : '', where: r.won ? r.won.venue : '', next: nx ? { date: nx.f.date, home: nm(nx.f.home), away: nm(nx.f.away), venue: nx.f.venue } : null };
}
// the widgets' data: only what they show, so it stays small
const KIT = Function('return ' + fs.readFileSync(path.join(OUT, 'app.js'), 'utf8').match(/var KIT = (\{[\s\S]*?\});/)[1])(); // the jerseys, kept in one place in app.js
require(path.join(OUT, 'logos.js')); const W = { built: D.built, site: SITE, teams: {}, kit: {}, logos: { m: {}, w: {} } }, used = {};
for (const g of ['m', 'w']) {
  const M = all.filter(m => m.g === g).sort(S.byDate), H = S.run(M, D.start[g]), last = H.steps[H.steps.length - 1].m.date;
  const F = D.fixtures.filter(f => f[1] === g).map(f => ({ date: f[0], home: f[2], away: f[3], venue: D.venues[f[4]] || '', time: f[6] || '', id: f[0] + f[2] + f[3] }));
  const sc = m => m && m.hs != null ? Math.max(m.hs, m.as) + '–' + Math.min(m.hs, m.as) : '';
  W[g] = {
    name: NAME[g], first: D.start[g][0], last,
    reigns: H.reigns.map(r => { used[r.team] = 1; if (r.beat) used[r.beat] = 1; return [r.team, r.from, r.to || '', r.beat || r.inherited || '', sc(r.won), r.won ? r.won.venue : '', r.defences, r.inherited ? 1 : 0]; }),
    matches: H.steps.map(st => { const m = st.m; used[m.home] = used[m.away] = 1; return [m.date, m.home, m.away, m.hs == null ? '' : m.hs, m.as == null ? '' : m.as, m.venue, m.comp, st.before || '', st.after]; }),
    next: S.upcoming(H.holder, F).filter(x => x.kind !== 'could').slice(0, 6).map(({ f, kind }) => { used[f.home] = used[f.away] = 1; return [f.date, f.home, f.away, f.venue, f.time, kind]; })
  };
  for (const t in window.ShieldLogos[g]) if (used[t]) W.logos[g][t] = window.ShieldLogos[g][t];
}
for (const t in used) { W.teams[t] = nm(t); if (KIT[t]) W.kit[t] = KIT[t]; }
fs.mkdirSync(path.join(OUT, 'widgets'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'widgets', 'data.js'), '/* The shields for the widgets, written by tools/feeds.js. Results from Wikipedia (CC BY-SA 4.0). */\nwindow.ShieldWidgetData=' + JSON.stringify(W) + ';\n');
fs.writeFileSync(path.join(OUT, 'holder.js'), '/* Today\'s holders, written by tools/feeds.js */\nwindow.ShieldHolder=' + JSON.stringify(out) + ';\n');
console.log('feeds written:', out.m.holder, out.w.holder);
