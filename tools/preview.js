// Takes the picture that WhatsApp, X and others show when someone shares a link to the site (site/preview.png, 1200 by 630),
// from the site's own #/m/preview page, and the home-screen icon (site/apple-touch-icon.png) if it is missing.
// The picture is taken again only when either shield changes hands (site/preview.txt remembers who it shows); --force takes it anyway.
// Needs Google Chrome: the Mac app, google-chrome or chromium on the PATH, or the path in CHROME.
const { spawn, execSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const SITE = path.join(__dirname, '..', 'site'), PNG = path.join(SITE, 'preview.png'), KEY = path.join(SITE, 'preview.txt'), ICON = path.join(SITE, 'apple-touch-icon.png');
function chromePath() {
  if (process.env.CHROME) return process.env.CHROME;
  const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'; if (fs.existsSync(mac)) return mac;
  for (const c of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) { try { return execSync('command -v ' + c, { encoding: 'utf8' }).trim(); } catch (e) { /* next */ } }
  throw new Error('Google Chrome not found');
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shield-preview-'));
const chrome = spawn(chromePath(), ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb'].concat(process.platform === 'linux' ? ['--no-sandbox'] : []).concat(['about:blank']));
const ws = new Promise((ok, no) => { let b = ''; chrome.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); chrome.on('exit', () => no(new Error('Chrome stopped: ' + b.slice(0, 300)))); });
function done(code, msg) { if (msg) console.log(msg); chrome.kill(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* left for the system to clear */ } process.exit(code); }
setTimeout(() => done(2, 'preview: timed out'), 90000);
(async () => {
  const sock = new WebSocket(await ws); await new Promise(r => sock.onopen = r);
  let n = 0, sid; const wait = {};
  sock.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m.result || m); delete wait[m.id]; } };
  const send = (method, params = {}) => new Promise(r => { wait[++n] = r; sock.send(JSON.stringify({ id: n, method, params, sessionId: sid })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); sid = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  await send('Runtime.enable');
  const js = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); return r.result && r.result.value; };
  const until = async (x, ms) => { for (let t = 0; t < ms; t += 100) { if (await js(x)) return true; await new Promise(r => setTimeout(r, 100)); } return false; };
  const shoot = async (w, h) => Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 } })).data, 'base64');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  if (!fs.existsSync(ICON)) {  // the crest, gold on the site's dark ground
    await send('Emulation.setDeviceMetricsOverride', { width: 180, height: 180, deviceScaleFactor: 1, mobile: false });
    const svg = fs.readFileSync(path.join(SITE, 'favicon.svg'), 'utf8').replace('<svg ', '<svg width="112" height="123" ');
    await send('Page.navigate', { url: 'data:text/html,' + encodeURIComponent('<body style="margin:0;width:180px;height:180px;background:#12161a;display:grid;place-items:center">' + svg + '</body>') });
    await new Promise(r => setTimeout(r, 600)); fs.writeFileSync(ICON, await shoot(180, 180)); console.log('preview: drew apple-touch-icon.png');
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'file://' + encodeURI(path.join(SITE, 'index.html')) + '#/m/preview' });
  if (!await until("!!(window.ShieldApp && ShieldApp.preview && document.querySelector('.preview'))", 20000)) return done(1, 'preview: the page did not draw');
  await js("document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }))))");
  await new Promise(r => setTimeout(r, 300));
  const key = await js('ShieldApp.preview'), had = fs.existsSync(KEY) ? fs.readFileSync(KEY, 'utf8').trim() : '';
  if (key === had && fs.existsSync(PNG) && process.argv.indexOf('--force') < 0) return done(0, 'preview: unchanged (' + key + ')');
  fs.writeFileSync(PNG, await shoot(1200, 630)); fs.writeFileSync(KEY, key + '\n');
  done(0, 'preview: drew preview.png (' + key + ')');
})().catch(e => done(1, 'preview: ' + e.message));
