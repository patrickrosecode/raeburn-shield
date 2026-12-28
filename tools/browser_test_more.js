// Drives the second round of features in headless Chrome: every new page, the Features switches, the quiz, cards, the Shield Machine, the finder and the map.
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const out = process.argv[2], only = process.argv[3], url = process.env.SITE_URL || 'file://' + encodeURI(path.resolve(__dirname, '../site/index.html'));  // SITE_URL tests the live site
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + path.join(out, '../chrome'), '--no-first-run', '--hide-scrollbars', '--allow-file-access-from-files', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=IntensiveWakeUpThrottling', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = new Promise((ok, no) => { let b = ''; chrome.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); chrome.on('exit', () => no(new Error('chrome exited ' + b.slice(0, 300)))); });
const kill = setTimeout(() => { console.log('timeout'); chrome.kill(); process.exit(2); }, 280000);
(async () => {
  const sock = new WebSocket(await ws); await new Promise(r => sock.onopen = r);
  let n = 0, sid; const wait = {}, errors = [];
  sock.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.error ? Promise.reject(new Error(JSON.stringify(m.error))) : m.result); delete wait[m.id]; } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text); };
  const send = (method, params = {}) => new Promise(r => { wait[++n] = r; sock.send(JSON.stringify({ id: n, method, params, sessionId: sid })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); sid = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  for (const d of ['Page', 'Runtime', 'Log']) await send(d + '.enable');
  const js = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const until = async (x, t = 4000) => { const a = Date.now(); while (Date.now() - a < t) { if (await js(x)) return true; } return false; };
  let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
  const size = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 });
  const go = async h => { await js(`new Promise(r=>{setTimeout(r,3000); const f=()=>{requestAnimationFrame(()=>requestAnimationFrame(r)); setTimeout(r,500)}; if(location.hash===${JSON.stringify(h)}) f(); else { addEventListener('hashchange',f,{once:true}); location.hash=${JSON.stringify(h)}; }})`); };
  const shot = async (name, h = 1200) => { if (only !== 'shots') return; const m = await send('Page.getLayoutMetrics'), w = m.cssLayoutViewport.clientWidth; const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: Math.min(h, Math.ceil(m.cssContentSize.height)), scale: 1 } }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.data, 'base64')); };
  const contrast = require('./contrast.js');
  fs.mkdirSync(out, { recursive: true });
  await size(1280, 860); await send('Page.navigate', { url: url + '#/m' }); await until("document.querySelector('#who')", 8000);
  await js("['shield-features', 'shield-period'].forEach(k=>localStorage.removeItem(k)); Object.keys(localStorage).filter(k=>k.startsWith('shield-quiz')).forEach(k=>localStorage.removeItem(k))");
  await send('Page.reload'); await new Promise(r => setTimeout(r, 500)); await until("document.querySelector('#who')", 8000);  // start as a new visitor would
  // every new page, on a laptop and a phone: a heading, nothing wider than the screen, no broken text, easy to read
  const pages = ['nations', 'rules', 'reigns', 'more', 'records', 'table', 'table/rate', 'challengers', 'streaks', 'streaks/winless', 'decades', 'handovers', 'handovers/NZL/RSA', 'both', 'day/03-17', 'day/02-29', 'map', 'map/1905-12-16', 'quiz', 'quiz/practice', 'beaten', 'lions', 'lions/RSA', 'barbarians', 'clubs', 'clubs/NZL', 'invitation', 'side/munster', 'side/nothing', 'holders', 'machine', 'chances', 'best', 'finder', 'compare', 'calendar', 'alerts', 'embed', 'features', 'ground/0', 'nation/NZL', 'h2h/ENG/SCO'];
  for (const [w, h, n] of [[1280, 860, 'laptop'], [390, 844, 'phone']]) {
    await size(w, h);
    for (const g of ['m', 'w']) for (const p of pages) {
      if (g === 'w' && /NZL\/RSA|ENG\/SCO|ground\/0|1905|02-29/.test(p)) continue;
      await go('#/' + g + '/' + p);
      const r = await js("({h:(document.querySelector('#app h1')||{textContent:''}).textContent.slice(0,50),over:document.documentElement.scrollWidth-innerWidth,bad:/undefined|NaN|\\[object|Infinity/.test(document.querySelector('#app').textContent)})"), c = await js(contrast);
      ok(r.h && r.over <= 0 && !r.bad && !Object.keys(c).length, n + ' ' + g + '/' + p + ': ' + r.h + (r.over > 0 ? ' OVERFLOWS ' + r.over : '') + (r.bad ? ' BAD TEXT' : '') + (Object.keys(c).length ? ' HARD TO READ ' + JSON.stringify(c) : ''));
      if (g === 'm' && !/\//.test(p)) await shot(n + '-' + p, 1400);
    }
  }
  await size(1280, 860);
  // Wikipedia: players, matches, grounds and nations link to their articles
  const wiki = async h => { await go(h); return js("[...document.querySelectorAll('#app a[href*=\"wikipedia.org/wiki/\"]')].map(a=>decodeURIComponent(a.href.split('/wiki/')[1]))"); };
  let w = await wiki('#/m/match/m-2019-11-02-ENG-RSA'); const grounds = await js("!!(ShieldApp.D.vwiki||[]).filter(Boolean).length"); ok(w.some(t => /World_Cup_final/i.test(t)) && (!grounds || w.some(t => /Yokohama/.test(t))), 'a match links to its report' + (grounds ? ' and its ground' : '') + ': ' + w.join(', '));
  w = await wiki('#/m/player/0'); ok(w.length >= 1, 'a player links to their article: ' + w.join(', '));
  w = await wiki('#/m/nation/IRE'); ok(w.some(t => t === 'Ireland_national_rugby_union_team'), 'a nation links to its team article');
  w = await wiki('#/w/nation/ENG'); ok(w.some(t => /women/.test(t)), 'a women\'s nation links to the women\'s team: ' + w.join(', '));
  if (grounds) { w = await wiki('#/m/ground/0'); ok(w.some(t => /Raeburn_Place/.test(t)), 'the first ground links to Raeburn Place: ' + w.join(', ')); }
  // switching features off and on
  await go('#/m/features'); const nf = await js("document.querySelectorAll('#app input[data-f]').length"); ok(nf >= 25, nf + ' features can be switched');
  await js("(()=>{const b=document.querySelector('input[data-f=\"map\"]');b.checked=false;b.dispatchEvent(new Event('change'))})()");
  await js("(()=>{const b=document.querySelector('input[data-f=\"records\"]');b.checked=false;b.dispatchEvent(new Event('change'))})()");
  ok(!await js("[...document.querySelectorAll('nav.main a')].some(a=>a.textContent==='Records')"), 'switching the record book off takes Records out of the menu');
  await go('#/m/map'); ok(await js("!!document.querySelector('#who')"), 'and its address goes to the home page');
  await go('#/m/more'); ok(!await js("[...document.querySelectorAll('.tiles b')].some(b=>/^Map/.test(b.textContent))"), 'and to the More page');
  await go('#/m/features'); await js("document.querySelector('#fall').click()"); ok(await js("[...document.querySelectorAll('nav.main a')].some(a=>a.textContent==='Records')"), '"Show everything" brings Records back to the menu');
  await go('#/m/more'); ok(await js("[...document.querySelectorAll('.tiles b')].some(b=>/^Map/.test(b.textContent))"), 'and the map back to More');
  await go('#/m/records'); await js("(()=>{location.hash='#/m/features'})()"); await until("document.querySelector('input[data-f=\"csv\"]')"); await js("(()=>{const b=document.querySelector('input[data-f=\"csv\"]');b.checked=false;b.dispatchEvent(new Event('change'))})()"); await go('#/m/records'); await new Promise(r => setTimeout(r, 200));
  ok(!await js("document.querySelectorAll('button.csv').length"), 'spreadsheet buttons go when switched off'); await js("ShieldApp.tryFeature('csv', true); localStorage.removeItem('shield-features')"); await go('#/m'); await go('#/m/records'); await new Promise(r => setTimeout(r, 200));
  ok(await js("document.querySelectorAll('button.csv').length===document.querySelectorAll('#app table').length"), 'and every table gets one when on');
  // the holder's logo in the middle of the shield: every file listed exists, it shows for the holder, goes when switched off, and a team with no logo keeps its name alone
  const logos = await js('window.ShieldLogos'), files = [...new Set(Object.values(logos.m).concat(Object.values(logos.w)))];
  ok(files.every(f => fs.existsSync(path.resolve(__dirname, '../site', f))), files.length + ' logo files, all there');
  const crest = () => js("(()=>{const c=document.querySelector('#dial .crest');return c.style.display==='none'?'':c.lastChild.getAttribute('href')})()");
  await go('#/m/more'); await go('#/m'); await new Promise(r => setTimeout(r, 300)); const now = await js("document.querySelector('#who').textContent"), code = await js(`Object.keys(ShieldApp.D.teams).find(k=>ShieldApp.D.teams[k]===${JSON.stringify(now)})`);
  ok(await crest() === logos.m[code], 'the shield shows the holder\'s logo: ' + now + ', ' + await crest());
  await go('#/w/date/1989-03-04'); await new Promise(r => setTimeout(r, 300)); ok(await crest() === '' && /Great ?Britain/.test(await js("document.querySelector('#dial .cn').textContent")), 'Great Britain, with no logo, keeps its name alone');
  await js("ShieldApp.tryFeature('logos', false)"); await go('#/m/more'); await go('#/m'); await new Promise(r => setTimeout(r, 300)); ok(await crest() === '', 'no logo when logos are switched off');
  await js("localStorage.removeItem('shield-features')"); await send('Page.reload'); await new Promise(r => setTimeout(r, 500)); await until("document.querySelector('#who')", 8000);
  // union emblems on player and nation pages and in the players table
  const mccaw = await js("ShieldApp.D.players.findIndex(p => p[0] === 'Richie McCaw')");
  await go('#/m/player/' + mccaw); ok(await js("document.querySelector('.card-top .emblem img').getAttribute('src')") === logos.m.NZL, 'a player page shows the union emblem');
  await go('#/m/nation/NZL'); ok(await js("!!document.querySelector('.titled .emblem img') && /New Zealand/.test(document.querySelector('h1').textContent)"), 'a nation page shows the union emblem beside its name');
  await go('#/m/players'); ok(await js("document.querySelectorAll('#plist .emblem img').length >= 20"), 'the players table shows each player\'s union emblem');
  // beaten, but kept the shield: only matches while that nation held it, on the page, nation pages and player pages
  ok(await js("(()=>{const l=ShieldApp.beaten('m');return l.length>20&&l.every(x=>x.reign.team===x.t&&x.reign.from<=x.d&&(!x.reign.to||x.d<x.reign.to)&&/^[LD]$/.test(x.r))})()"), 'every listed match came while that nation held the shield: ' + await js("ShieldApp.beaten('m').length"));
  ok(await js("ShieldApp.beaten('m').some(x=>x.d==='1973-01-27'&&x.t==='NZL'&&x.o==='Barbarians'&&x.s[0]===11&&x.s[1]===23)"), 'the Barbarians\' 23–11 win over New Zealand in 1973 is there');
  await go('#/m/beaten'); ok(await js("document.querySelectorAll('table.beaten tbody tr').length") === await js("ShieldApp.beaten('m').length"), 'the page lists them all');
  await js("[...document.querySelectorAll('.chips .chip')].find(b=>b.dataset.k==='lions').click()"); ok(await js("[...document.querySelectorAll('table.beaten tbody tr')].every(r=>/Lions/.test(r.textContent))&&document.querySelectorAll('table.beaten tbody tr').length>3"), 'the Lions filter shows only the Lions');
  await go('#/m/nation/NZL'); ok(await js("/Barbarians/.test(document.querySelector('.beatensec').textContent)"), 'New Zealand\'s page lists its defeats by the Barbarians');
  const jenkins = await js("ShieldApp.D.players.findIndex(p => p[0] === 'Neil Jenkins' && p[1] === 'WAL')");
  await go('#/m/player/' + jenkins); ok(await js("/For the Lions against South Africa, the holders: won 18–15/.test(document.querySelector('.lionssec').textContent) && !document.querySelector('.beatensec')"), 'a Lion\'s page shows the holders they beat, under the Lions');
  // the Lions: every match against a nation, in the menu, by nation, on nation pages, in search
  const lions = await js("ShieldApp.special('m').filter(x => x.k === 'lions')");
  ok(lions.length > 120 && lions.every(x => /^(British|Lions|Anglo)/.test(x.o)) && !lions.some(x => /Golden|Gauteng/.test(x.o)), lions.length + ' Lions matches, none against South Africa\'s Golden Lions');
  ok(lions.filter(x => x.t === 'NZL' && x.d.startsWith('1971')).map(x => x.r).join('') === 'LWLD' && lions.some(x => x.d === '1971-08-14'), 'the 1971 series in New Zealand, with the fourth Test on 14 August');
  await go('#/m'); ok(await js("[...document.querySelectorAll('#nav a')].some(a => a.getAttribute('href') === '#/m/lions')"), 'Lions is in the menu');
  await go('#/m/lions'); ok(await js("document.querySelectorAll('.lionst tbody tr').length") === lions.length && await js("/Won the series against South Africa 2–1/.test(document.getElementById('llist').textContent)"), 'the Lions page lists every match, with the 1997 series won');
  ok(await js("document.querySelector('.titled .emblem img').getAttribute('src')") === 'logos/BIL.png', 'with the Lions\' emblem');
  await go('#/m/lions/NZL'); ok(await js("[...document.querySelectorAll('.lionst tbody tr')].every(r => /New Zealand/.test(r.children[1].textContent)) && document.querySelector('.chip[data-f=NZL]').getAttribute('aria-pressed') === 'true'"), 'one nation\'s matches from its address');
  await js("document.querySelector('.chip[data-f=holders]').click()"); ok(await js("[...document.querySelectorAll('.lionst tbody tr')].every(r => r.classList.contains('held'))"), 'the holders filter shows only matches against the holders');
  await go('#/m/nation/RSA'); ok(await js("(()=>{const r=[...document.querySelectorAll('.otherssec tbody tr')].map(t=>[...t.children].map(c=>c.textContent));const l=r.find(x=>x[0]==='The Lions');return !!l&&l[1]==='49'&&+l[2]+ +l[3]+ +l[4]===49&&r.some(x=>x[0]==='Clubs and provinces'&&+x[1]>100)})()"), 'South Africa\'s page has its record against the Lions and the clubs');
  await go('#/m/search/lions'); ok(await js("!!document.querySelector('#app a[href=\"#/m/lions\"]')"), 'searching for lions leads to the page');
  await go('#/w/lions'); ok(await js("/haven’t played a women’s Test/.test(document.getElementById('app').textContent)"), 'the women\'s Lions page says there are none');
  await js("ShieldApp.tryFeature('lions', false)"); await go('#/m/more'); await go('#/m/player/' + jenkins); ok(await js("!document.querySelector('.lionssec') && /beat South Africa 18–15, the holders/.test(document.querySelector('.beatensec').textContent)"), 'with the Lions switched off, their wins go back under Beaten');
  ok(!await js("[...document.querySelectorAll('#nav a')].some(a => a.getAttribute('href') === '#/m/lions')"), 'and Lions leaves the menu');
  await js("localStorage.removeItem('shield-features')"); await send('Page.reload'); await new Promise(r => setTimeout(r, 500)); await until("document.querySelector('#who')", 8000);
  // the Barbarians, clubs and invitation sides: a page each, a list of sides, a page per side, on nation and player pages, in search
  const others = await js("ShieldApp.special('m').filter(x => x.k !== 'lions')");
  ok(others.length > 1500 && others.every(x => /^[WLD]$/.test(x.r)) && others.some(x => x.r === 'W') && !others.some(x => /Golden Lions|French Barbarians/.test(x.o) && x.k !== 'club' && x.k !== 'invitation'), others.length + ' matches against the Barbarians, clubs and invitation sides, won and lost');
  ok(!others.some(x => x.t === 'RSA' && x.d === '1906-01-01') && others.some(x => x.t === 'RSA' && x.d === '1907-01-01' && /Cardiff/.test(x.o) && x.r === 'L'), 'Cardiff\'s win over South Africa is on New Year\'s Day 1907, not 1906');
  ok(others.filter(x => x.t === 'NZL' && x.d >= '1924-09' && x.d <= '1925-02').every(x => x.r === 'W') && others.filter(x => x.t === 'NZL' && x.d >= '1924-09' && x.d <= '1925-02').length >= 25, 'the 1924–25 Invincibles won every match outside the Tests');
  await go('#/m/barbarians'); ok(await js("document.querySelectorAll('.lionst tbody tr').length") === others.filter(x => x.k === 'barbarians').length && await js("document.querySelector('.titled .emblem img').getAttribute('src')") === 'logos/BAR.png', 'the Barbarians page lists their matches, with their emblem');
  ok(await js("[...document.querySelectorAll('.sidetabs a')].map(a=>a.textContent).join()") === 'The holders,The Lions,The Barbarians,Clubs and provinces,Invitation sides', 'tabs lead between the holders and the four kinds of side');
  // the frame: a short menu, the next defence, trails, Nations, the rules, the footer
  await size(1280, 860); await go('#/m');
  ok(await js("[...document.querySelectorAll('#nav a')].map(a=>a.textContent).join()") === 'The shield,Matches,Nations,Players,Records,Lions & clubs,More,Support the shield', 'the menu has eight entries: ' + await js("[...document.querySelectorAll('#nav a')].map(a=>a.textContent).join()"));
  ok(!await js("[...document.querySelectorAll('#nav a')].some(a=>/admin/.test(a.href))") && !await js("[...document.querySelectorAll('.tiles a')].some(a=>/admin/.test(a.href))"), 'Add a result is in neither the menu nor More');
  const nx = await js("(()=>{const h=ShieldApp.H.m.holder, f=ShieldApp.F.m.filter(f=>f.home===h||f.away===h)[0]; return f ? ShieldApp.nm(f.home)+' v '+ShieldApp.nm(f.away) : 'Not arranged yet'})()");
  ok(await js("document.querySelector('.nextup .nm').textContent") === nx, 'the next defence sits above the dial: ' + nx);
  await js("(()=>{const h=ShieldApp.H.m.holder, f=ShieldApp.F.m.filter(f=>f.home===h||f.away===h)[0]; if (f) f.kick='20:10+00:00'})()"); await go('#/m/nations'); await go('#/m');
  ok(nx === 'Not arranged yet' || /, \d\d:\d\d/.test(await js("document.querySelector('.nextup .nw').textContent")), 'with its kick-off at the visitor’s own time: ' + await js("document.querySelector('.nextup .nw').textContent"));
  ok(await js("document.querySelector('#nextr').hidden && document.querySelector('#today').hidden && !document.querySelector('#prev').hidden"), 'today, only Previous holder sits by the dial');
  await go('#/m/date/1999-10-15'); ok(await js("!document.querySelector('#nextr').hidden && !document.querySelector('#today').hidden"), 'on another date, Next holder and Back to today come back');
  ok(await js("document.querySelector('#stamp').textContent") === 'Results last updated ' + await js("ShieldApp.date(ShieldApp.D.built)") + '.', 'the footer says when the results were last updated');
  ok(await js("!!document.querySelector('meta[property=\"og:image\"]') && !!document.querySelector('link[rel=icon][href=\"favicon.svg\"]')"), 'links shared elsewhere get a picture, and the tab an icon');
  await go('#/m/nations'); const heldBy = await js("ShieldApp.stats('m').filter(x=>x.reigns).length"), played = await js("ShieldApp.stats('m').filter(x=>x.played).length");
  ok(await js("document.querySelectorAll('.nationgrid a').length") === played && await js("document.querySelectorAll('.nationgrid')[0].children.length") === heldBy, 'Nations lists all ' + played + ' nations, the ' + heldBy + ' holders first');
  ok(await js("document.querySelector('.nationgrid .tag') && document.querySelector('.nationgrid .tag').closest('a').getAttribute('href')") === '#/m/nation/' + await js("ShieldApp.H.m.holder"), 'and marks today’s holders');
  await js("(()=>{document.querySelector('#ha').value='SCO'; document.querySelector('#hb').value='ENG'; document.querySelector('#h2hf').requestSubmit()})()"); await until("location.hash==='#/m/h2h/SCO/ENG'", 3000);
  ok(await js("location.hash") === '#/m/h2h/SCO/ENG', 'its head-to-head picker opens Scotland v England');
  ok(await js("[...document.querySelectorAll('.crumbs li')].map(l=>l.textContent).join(' > ')") === 'Nations > Scotland v England', 'which shows its place: ' + await js("[...document.querySelectorAll('.crumbs li')].map(l=>l.textContent).join(' > ')"));
  await go('#/m/nation/IRE'); ok(await js("document.querySelector('.crumbs a').getAttribute('href')") === '#/m/nations' && await js("document.querySelector('#nav [aria-current]').textContent") === 'Nations', 'a nation’s page sits under Nations');
  await go('#/m/side/munster'); ok(await js("[...document.querySelectorAll('.crumbs li')].map(l=>l.textContent).join(' > ')") === 'Lions & clubs > Clubs and provinces > Munster', 'a club’s page shows the way back to every club');
  await go('#/m/player/599'); ok(await js("[...document.querySelectorAll('.crumbs li')].map(l=>l.textContent).join(' > ')") === 'Players > Neil Jenkins', 'and a player’s page to Players');
  await go('#/m/players'); ok(!await js("document.querySelector('.crumbs')"), 'menu pages need no trail');
  await go('#/m/table'); ok(await js("[...document.querySelectorAll('.sidetabs a')].map(a=>a.textContent).join()") === 'Record book,All-time table,Challenge record,Streaks,All reigns' && await js("document.querySelector('.sidetabs [aria-current]').textContent") === 'All-time table' && await js("document.querySelector('#nav [aria-current]').textContent") === 'Records', 'Records has tabs, and the all-time table is one of them');
  await go('#/m/rules'); ok(await js("document.querySelectorAll('.rulelist li').length") >= 4 && await js("document.querySelector('a[href=\"#/m/match/m-1871-03-27-SCO-ENG\"]') !== null"), 'the rules page sets out the rules and links the first match');
  for (const w of [870, 900, 1000]) { await size(w, 860);
    for (const [g, name] of [['m', 'Argentina'], ['w', 'Netherlands']]) {
      const d = await js(`ShieldApp.H.${g}.reigns.filter(r=>ShieldApp.nm(r.team)==='${name}')[0].from`); await go('#/' + g + '/date/' + d); await js("document.fonts.ready.then(()=>new Promise(r=>setTimeout(r,200)))");
      const gap = await js("(()=>{const r=document.createRange(); r.selectNodeContents(document.querySelector('.hero .who')); const who=document.querySelector('.hero .who').getBoundingClientRect(); return Math.round(Math.min(who.right, document.querySelector('#dial').getBoundingClientRect().left) - r.getBoundingClientRect().right)})()");
      ok(gap >= 0, w + 'px: ' + name + ' stays inside its column, clear of the dial (' + gap + 'px)'); } }
  await size(1280, 860); await go('#/m/support');
  ok(await js("document.querySelector('#nav a[aria-current]').textContent") === 'Support the shield' && /Dave Algie/.test(await js("document.querySelector('.lede').textContent")), 'Support the shield has its own menu entry, and names Dave Algie');
  ok(await js("(()=>{const h=[...document.querySelectorAll('.offsite a')].map(a=>a.href); return h.length===10 && h.every(x=>new URL(x).protocol==='https:' && ['raeburnandutrechtshields.com','x.com','www.instagram.com','www.tiktok.com'].includes(new URL(x).hostname)) && h.some(x=>x.includes('support-us-merchandise')) && h.some(x=>x.includes('our-shield-bearers')) && h.some(x=>x.includes('x.com/RaeburnShield'))})()"), 'its ten links all go to Dave’s own site and accounts, shop and Shield Bearers included');
  ok(/#\/m\/support$/.test(await js("document.querySelector('footer a[data-to=support]').href")), 'the footer links to it too');
  await go('#/w/support'); ok(await js("document.querySelectorAll('.offsite a').length") === 10, 'and it is there for the Utrecht Shield');
  // the handover: due on the day the shield changed hands and the day after, once per browser
  await js("localStorage.removeItem('shield-handover'); 1");
  const due = await js("(()=>{const H=ShieldHandover, r=ShieldApp.H.m.reigns.at(-1), d=n=>new Date(Date.parse(r.from+'T12:00:00Z')+n*864e5).toISOString().slice(0,10); return [H.due('m',d(-1)),H.due('m',r.from),H.due('m',d(1)),H.due('m',d(2))].join()})()");
  ok(due === 'false,true,true,false', 'the handover is due on the day the shield changed hands and the day after, and not before or later: ' + due);
  ok(await js("localStorage.setItem('shield-handover', JSON.stringify({m: ShieldApp.H.m.reigns.length})); !ShieldHandover.due('m', ShieldApp.H.m.reigns.at(-1).from)"), 'and not once this browser has seen it');
  await size(1280, 860); await go('#/m');
  const holder = await js("ShieldApp.nm(ShieldApp.H.m.holder)"), was = await js("ShieldApp.nm(ShieldApp.H.m.reigns.at(-2).team)");
  await js("ShieldHandover.play('both','m'); 1"); await new Promise(r => setTimeout(r, 1700));
  ok(await js("ShieldHandover.playing() && document.querySelector('#hero').classList.contains('handing') && !!document.querySelector('.ho .hcoin') && !!document.querySelector('.ho .hplate')"), 'it plays the coin toss and the engraving together');
  ok(await js("document.querySelector('.ho .hname[style*=z-index]').textContent") === was && await js("document.querySelector('#who').textContent") === holder, 'it opens on ' + was + ', and the heading underneath still names ' + holder);
  await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'x'})); 1"); await new Promise(r => setTimeout(r, 100));
  ok(await js("!ShieldHandover.playing() && !document.querySelector('.ho') && !document.querySelector('#hero.handing') && getComputedStyle(document.querySelector('#who')).visibility==='visible'"), 'a key ends it at once, on the finished page');
  ok(await js("getComputedStyle(document.querySelector('#hero')).getPropertyValue('--jersey').trim()") === await js("ShieldApp.kit(ShieldApp.H.m.holder)[0]"), 'in the holder’s colour');
  await js("ShieldHandover.play('both','m'); 1"); await new Promise(r => setTimeout(r, 5200));
  ok(await js("!ShieldHandover.playing() && !document.querySelector('.ho') && document.querySelector('#who').textContent===ShieldApp.nm(ShieldApp.H.m.holder)"), 'played through, it leaves the page as it was');
  await go('#/w'); await js("ShieldHandover.play('toss','w'); 1"); await new Promise(r => setTimeout(r, 400)); await go('#/w/records');
  ok(await js("!ShieldHandover.playing() && !document.querySelector('.ho')"), 'and leaving the page ends it');
  await go('#/w/rules'); ok(/Great Britain/.test(await js("document.querySelector('.rulelist').textContent")) && /Utrecht/.test(await js("document.querySelector('#app').textContent")), 'and for the women explains Great Britain and Utrecht');
  await size(390, 844); await go('#/m/nations');
  ok(await js("getComputedStyle(document.querySelector('#nav')).display") === 'none' && await js("getComputedStyle(document.querySelector('#menu')).display") !== 'none', 'on a phone the menu folds behind a button');
  await js("document.querySelector('#menu').click()"); ok(await js("getComputedStyle(document.querySelector('#nav')).display") === 'flex' && await js("document.querySelector('#menu').getAttribute('aria-expanded')") === 'true', 'which opens it');
  await js("document.querySelector('#nav a[href=\"#/m/records\"]').click()"); await until("location.hash==='#/m/records'", 3000); ok(await js("getComputedStyle(document.querySelector('#nav')).display") === 'none', 'and picking a page closes it');
  await size(1200, 630); await go('#/m/preview'); ok(await js("!!document.querySelector('.preview') && /^m:\\d+[A-Z]+ w:\\d+[A-Z]+$/.test(ShieldApp.preview) && document.documentElement.scrollWidth <= 1200"), 'the link-preview picture is drawn: ' + await js('ShieldApp.preview'));
  await go('#/m'); ok(!await js("document.documentElement.classList.contains('shot')"), 'and leaving it brings the site back');
  await size(1280, 860);
  // the holders against other teams: every match, won or lost, with filters
  const held = others.filter(x => x.holders).length + lions.filter(x => x.holders).length;
  await go('#/m/holders'); ok(await js("document.querySelectorAll('.holderst tbody tr').length") === held && held > 300, 'the holders page lists every match the holders played against another team: ' + held);
  await js("document.querySelector('.chip[data-r=LD]').click()"); ok(await js("[...document.querySelectorAll('.holderst tbody tr')].every(r => /Lost|Drew/.test(r.children[4].textContent))") && await js("document.querySelectorAll('.holderst tbody tr').length") === await js("ShieldApp.beaten('m').length"), 'its lost-or-drew filter matches the Beaten page');
  await js("document.querySelector('.chip[data-k=club]').click()"); ok(await js("[...document.querySelectorAll('.holderst tbody tr')].some(r => /Swansea|Newport|Cardiff/.test(r.textContent)) && ![...document.querySelectorAll('.holderst tbody tr')].some(r => /British & Irish Lions/.test(r.textContent))"), 'and the clubs filter shows only clubs');
  await go('#/m'); await js("(()=>{const e=document.querySelector('#q'); e.value='holders v clubs'; e.dispatchEvent(new Event('input'))})()"); ok(await js("document.querySelector('#suggest a').getAttribute('href')") === '#/m/holders', 'searching "holders v clubs" leads there first');
  await js("document.querySelector('#q').value=''; document.querySelector('#q').dispatchEvent(new Event('input'))");
  await go('#/m/clubs'); ok(await js("document.querySelectorAll('.clublist tbody tr').length > 300 && [...document.querySelectorAll('.clublist tbody tr')].filter(r => /^Cardiff$/.test(r.children[0].textContent)).length === 1"), 'the clubs list has one row a side, Cardiff and Cardiff RFC together');
  await js("(()=>{const q=document.getElementById('sq'); q.value='munst'; q.oninput.call(q)})()"); ok(await js("[...document.querySelectorAll('.clublist tbody tr')].map(r=>r.children[0].textContent).join()") === 'Munster', 'finding a side by name');
  await go('#/m/clubs/RSA'); ok(await js("/against South Africa/.test(document.querySelector('h1').textContent) && document.getElementById('sn').value === 'RSA'"), 'the clubs that played one nation');
  await go('#/m/side/munster'); ok(await js("[...document.querySelectorAll('.lionst tbody tr')].some(r => /31 Oct 1978/.test(r.textContent) && /New Zealand/.test(r.textContent) && /12–0/.test(r.textContent) && /Won/.test(r.textContent))"), 'Munster\'s page has their 12–0 win over New Zealand in 1978');
  const duck = await js("ShieldApp.D.players.findIndex(p => p[0] === 'David Duckham')");
  await go('#/m/player/' + duck); ok(await js("/For the Barbarians against New Zealand, the holders: won 23–11/.test(document.querySelector('.otherssec').textContent)"), 'a Barbarian\'s page shows the 1973 match');
  await go('#/m'); await js("(()=>{const e=document.querySelector('#q'); e.value='munster'; e.dispatchEvent(new Event('input'))})()"); ok(await js("[...document.querySelectorAll('#suggest a')].some(a => a.getAttribute('href') === '#/m/side/munster')"), 'typing munster suggests Munster\'s page');
  await js("document.querySelector('#q').value=''; document.querySelector('#q').dispatchEvent(new Event('input'))");
  await js("ShieldApp.tryFeature('others', false)"); await go('#/m/more'); await go('#/m/nation/NZL'); ok(await js("![...document.querySelectorAll('.otherssec tbody tr')].some(r => /Clubs/.test(r.textContent)) && !!document.querySelector('.beatensec')"), 'with other teams switched off, nation pages keep only the Lions and Beaten');
  await js("localStorage.removeItem('shield-features')"); await send('Page.reload'); await new Promise(r => setTimeout(r, 500)); await until("document.querySelector('#who')", 8000);
  await go('#/w/beaten'); ok(await js("/haven’t found any/.test(document.querySelector('.page').textContent)"), 'the women\'s page says when there are none');
  await js("ShieldApp.tryFeature('beaten', false)"); await go('#/m/more'); await go('#/m/nation/NZL'); ok(!await js("document.querySelector('.beatensec')"), 'the section goes when switched off');
  await js("localStorage.removeItem('shield-features')"); await send('Page.reload'); await new Promise(r => setTimeout(r, 500)); await until("document.querySelector('#who')", 8000);
  // the daily quiz: the same five questions all day, answers are marked, the score is kept
  await go('#/m/quiz'); const q1 = await js("document.querySelector('h1.q').textContent"); await go('#/m'); await go('#/m/quiz'); ok(await js("document.querySelector('h1.q').textContent") === q1, 'the same first question on a second visit: ' + q1);
  ok(await js("(()=>{const a=ShieldApp.quiz.round('2026-12-21','2026-12-21'),b=ShieldApp.quiz.round('2026-12-21','2026-12-21'),c=ShieldApp.quiz.round('2026-12-22','2026-12-22');return JSON.stringify(a)===JSON.stringify(b)&&JSON.stringify(a)!==JSON.stringify(c)&&a.length===5&&a.every(q=>q.o.length>=3&&q.a>=0&&q.a<q.o.length&&new Set(q.o).size===q.o.length)})()"), 'each day has its own five questions, every one with distinct options and one right answer');
  ok(await js("(()=>{const k={};for(let d=1;d<=28;d++){const r=ShieldApp.quiz.round('2027-02-'+String(d).padStart(2,'0'),'x'+d);r.forEach(q=>k[q.kind]=(k[q.kind]||0)+1)}return Object.keys(k).length>=6})()"), 'a month of quizzes uses every kind of question');
  for (let i = 0; i < 5; i++) { await js("document.querySelector('.opt').click()"); ok(await js("document.querySelectorAll('.opt.right').length===1&&[...document.querySelectorAll('.opt')].every(b=>b.disabled)"), 'question ' + (i + 1) + ' shows the right answer and locks'); await js("(document.querySelector('#qnext')||document.querySelector('.quiz .btn')).click()"); }
  ok(await js("/out of 5/.test(document.querySelector('h1').textContent)"), 'the results: ' + await js("document.querySelector('h1').textContent")); await shot('quiz-done', 1400);
  await go('#/m'); await go('#/m/quiz'); ok(await js("/out of 5/.test(document.querySelector('h1').textContent)"), 'coming back shows the score, not the questions again');
  ok(await js("(()=>{let hid=0,bad=0;for(let d=1;d<=28;d++){ShieldApp.quiz.round('2027-03-'+String(d).padStart(2,'0'),'y'+d).forEach(q=>{if(/class=\"[^\"]*blank/.test(q.card)){hid++;if(/class=\"[^\"]*blank/.test(q.done))bad++}})}return hid>10&&!bad})()"), 'questions hide one piece of the scoreboard and fill it in once answered');
  await go('#/m/quiz/practice'); await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'2',bubbles:true}))");
  ok(await js("(()=>{const b=document.querySelectorAll('.opt')[1];return b.disabled&&/right|wrong/.test(b.className)})()"), 'pressing 2 answers with the second option');
  // shareable cards
  await go('#/m'); await js("[...document.querySelectorAll('.cardbtn')][0].click()"); ok(await until("document.querySelector('#cardbox:not([hidden]) img')&&document.querySelector('#cardbox img').naturalWidth===1080", 6000), 'the home card opens as a 1080 by 1080 picture'); await shot('card', 1100);
  await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); ok(await js("document.querySelector('#cardbox').hidden"), 'Escape closes it');
  for (const h of ['#/m/match/m-1905-12-16-WAL-NZL', '#/m/player/0', '#/m/date/1958-09-20', '#/m/date/1980-01-01']) { await go(h); await new Promise(r => setTimeout(r, 300)); await js("[...document.querySelectorAll('.cardbtn')][0].click()"); ok(await until("document.querySelector('#cardbox:not([hidden]) img')&&document.querySelector('#cardbox img').naturalWidth===1080", 6000), 'card for ' + h.split('/').slice(2).join('/')); await shot('card-' + h.split('/').pop(), 1100); await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); }
  // the Shield Machine: picking the other side moves the shield
  await go('#/m/machine'); const before = await js("document.querySelector('#mout').textContent");
  await js("(()=>{const row=document.querySelector('tr.atstake'),b=[...row.querySelectorAll('.pick')].filter(x=>!x.classList.contains('fav')&&!/Draw/.test(x.textContent));b[0].click()})()");
  const after = await js("document.querySelector('#mout').textContent"); ok(before !== after && /England/.test(after) && await js("document.querySelectorAll('.pick.on').length===1"), 'the Shield Machine: picking England in the first shield match changes the path: ' + after.slice(0, 160));
  // finder, compare, chances
  await go('#/m/finder'); const all = await js("parseInt(document.querySelector('#fcount').textContent.replace(/,/g,''))");
  await js("(()=>{const s=document.querySelector('#fa');s.value='IRE';s.dispatchEvent(new Event('change',{bubbles:true}))})()"); const ire = await js("parseInt(document.querySelector('#fcount').textContent.replace(/,/g,''))");
  await js("(()=>{const s=document.querySelector('#fu');s.checked=true;s.dispatchEvent(new Event('change',{bubbles:true}))})()"); const up = await js("parseInt(document.querySelector('#fcount').textContent.replace(/,/g,''))");
  ok(all > 8000 && ire > 600 && ire < all && up > 5 && up < ire, 'finder: ' + all + ' Tests, ' + ire + ' with Ireland, ' + up + ' Irish upsets');
  await go('#/m/compare/' + await js("String(ShieldApp.D.players.findIndex(p=>p[0]==='Dan Carter'))") + '/' + await js("String(ShieldApp.D.players.findIndex(p=>p[0]==='Jonny Wilkinson'))")); ok(await js("/Dan Carter/.test(document.title)&&/Wilkinson/.test(document.title)&&document.querySelectorAll('table.cmp-table tr').length>5"), 'compare: ' + await js("document.title"));
  await go('#/m/chances'); ok(await js("(()=>{const v=[...document.querySelectorAll('.bars b')].map(b=>parseFloat(b.textContent)||0);const s=v.reduce((a,b)=>a+b,0);return s>95&&s<105})()"), 'the chances add up to about 100%');
  // the map
  const placed = await js("(ShieldApp.D.where||[]).filter(Boolean).length");
  if (placed) {
    await go('#/m/map'); ok(await js("document.querySelectorAll('#mdots circle').length>100"), 'the map shows ' + await js("document.querySelectorAll('#mdots circle').length") + ' grounds');
    const at = await js("+document.querySelector('#mrange').value"); await js("document.querySelector('#mplay').click()"); await new Promise(r => setTimeout(r, 1500)); await js("document.querySelector('#mplay').click()");
    ok(await js("+document.querySelector('#mrange').value") !== at, 'Play moves the shield on the map');
    await go('#/m/map/1905-12-16'); ok(await js("document.documentElement.dataset.era==='n'&&/Wales/.test(document.querySelector('#mcap').textContent)"), 'the map opens on a date, in the standard look');
    await js("document.querySelector('#mpswitch .period').click()"); ok(await js("document.documentElement.dataset.era==='s'"), 'its switch dresses it for its time'); await shot('map-1905', 1200);
    await js("document.querySelector('#mpswitch .period').click()"); ok(await js("document.documentElement.dataset.era==='n'"), 'and back');
  } else console.log('skip the map: no grounds placed yet');
  // the widgets other sites can show: the same history as the site, each fitting a phone-sized frame
  await go('#/m'); const site = JSON.parse(await js("JSON.stringify({m: ShieldApp.H.m.reigns.length, w: ShieldApp.H.w.reigns.length, holder: ShieldApp.nm(ShieldApp.H.m.holder), wfirst: ShieldApp.nm(ShieldApp.H.w.reigns[0].team), y1905: ShieldApp.nm(ShieldApp.S.at(ShieldApp.H.m, '1905-12-16').team)})"));
  const wurl = new URL('widgets/', url).href, open = async (p, w = 360, h = 640) => { await size(w, h); await send('Page.navigate', { url: wurl + p }); await until("document.readyState==='complete' && window.ShieldWidget", 8000); await new Promise(r => setTimeout(r, 300)); };
  const fits = () => js("document.documentElement.scrollWidth <= innerWidth");
  await open('dial.html'); ok(await js("ShieldWidgetData.m.reigns.length") === site.m && await js("ShieldWidgetData.w.reigns.length") === site.w, 'the widgets have the same ' + site.m + ' and ' + site.w + ' reigns as the site');
  ok(await js("document.querySelector('#who').textContent") === site.holder && await js("!!document.querySelector('#dial.dial svg') && document.querySelector('#today').hidden") && await fits(), 'the dial widget opens on today’s holder, ' + site.holder);
  await open('dial.html?date=1905-12-16'); ok(await js("document.querySelector('#who').textContent") === site.y1905 && await js("!document.querySelector('#today').hidden"), 'and on any date it is given: ' + site.y1905 + ' on 16 December 1905, with a way back to today');
  await open('dial.html', 1000, 520); ok(await js("document.body.classList.contains('wide') && document.querySelector('#dial').getBoundingClientRect().bottom <= innerHeight"), 'in a wide frame the dial sits beside the words and fits the height');
  await open('holder.html'); ok(await js("document.querySelector('#who').textContent") === site.holder && /Next defence|No defence/.test(await js("document.querySelector('#next').textContent")) && await fits(), 'the holder widget names ' + site.holder + ' and their next defence');
  await open('next.html'); ok(/take the shield|No match/.test(await js("document.body.textContent")) && await fits(), 'the next-defence widget says what a win would do');
  await open('results.html'); ok(await js("document.querySelectorAll('#list li').length") === 5 && await fits(), 'the results widget lists five matches');
  await open('results.html?n=10'); ok(await js("document.querySelectorAll('#list li').length") === 10, 'or ten');
  await open('onthisday.html'); ok(/On this day/.test(await js("document.querySelector('h1').textContent")) && await js("document.querySelectorAll('.rows li').length") >= 3 && await fits(), 'on this day lists who held it years ago');
  await open('birthday.html'); await js("(()=>{const i=document.querySelector('#d'); i.value='1905-12-16'; i.dispatchEvent(new Event('change'))})()");
  ok(await js("document.querySelector('#who').textContent") === site.y1905 && await fits(), 'the birthday widget finds the holder on any date');
  await open('roll.html'); ok(await js("document.querySelectorAll('#list li').length") === site.m && await js("document.querySelector('#list li .t').textContent") === site.holder, 'the roll lists all ' + site.m + ' reigns, newest first');
  await open('roll.html?g=w&order=old'); ok(await js("document.querySelectorAll('#list li').length") === site.w && await js("document.querySelector('#list li .t').textContent") === site.wfirst, 'and the Utrecht Shield’s, oldest first');
  await open('holder.html?bg=0e1e51&ink=ffffff&accent=ec9d53'); ok(await js("getComputedStyle(document.body).backgroundColor") === 'rgb(14, 30, 81)' && await js("getComputedStyle(document.body).color") === 'rgb(255, 255, 255)', 'a widget takes its colours from its address');
  await open('index.html', 1280, 860); ok(await js("document.querySelectorAll('.w iframe').length") === 7 && /widgets\/dial\.html"/.test(await js("document.querySelector('#code-dial').textContent")), 'the widget page shows all seven, each with its code');
  await js("document.querySelector('[data-s=navy]').click(); document.querySelector('[data-g=w]').click()");
  ok(/dial\.html\?g=w&bg=0e1e51&ink=ffffff&accent=ec9d53&head=Manrope&font=Poppins"/.test(await js("document.querySelector('#code-dial').textContent")), 'picking a shield and a style changes the code');
  ok(!errors.length, 'no console errors ' + errors.slice(0, 5).join(' | ')); clearTimeout(kill); chrome.kill(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERROR', e.message); chrome.kill(); process.exit(1); });
