"""Small cached Wikipedia reader. Pages are fetched in batches and kept in tools/.cache."""
import json, os, re, time, hashlib, gzip, urllib.parse, urllib.request, urllib.error
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, '.cache')
API = 'https://en.wikipedia.org/w/api.php'
def use(lang):
    """Switch Wikipedia edition for the calls that follow."""
    global API
    API = 'https://%s.wikipedia.org/w/api.php' % lang

PAUSE = 1.5
UA = 'rugby-history-research/0.1 (python-urllib)'
FRESH = bool(os.environ.get('WIKI_FRESH'))  # ask again for lists of pages instead of reusing the last answer
REVS = os.path.join(CACHE, 'revisions.json')
os.makedirs(CACHE, exist_ok=True)

def call(**params):
    params.update(format='json', formatversion='2', maxlag='5')
    body = urllib.parse.urlencode(params).encode()
    memo = os.path.join(CACHE, 'call_' + hashlib.md5(body).hexdigest() + '.json')
    if params.get('list') and os.path.exists(memo) and not FRESH: return json.load(open(memo, encoding='utf8'))
    err = None
    for attempt in range(8):
        time.sleep(PAUSE)
        try:
            req = urllib.request.Request(API, data=body, headers={'User-Agent': UA, 'Accept-Encoding': 'gzip'})
            with urllib.request.urlopen(req, timeout=90) as r:
                raw = r.read()
                out = json.loads(gzip.decompress(raw) if r.headers.get('Content-Encoding') == 'gzip' else raw)
            if out.get('error'):  # never mistake an error for an empty page
                err = RuntimeError('Wikipedia said: ' + str(out['error'].get('info') or out['error']))
                time.sleep(5 if out['error'].get('code') == 'maxlag' else 10 * (attempt + 1)); continue
            if params.get('list'): json.dump(out, open(memo, 'w', encoding='utf8'))
            return out
        except urllib.error.HTTPError as e:
            err = e
            wait = e.headers.get('Retry-After') or ''
            time.sleep(int(wait) + 1 if wait.isdigit() else 15 * (attempt + 1))
        except Exception as e:
            err = e; time.sleep(2 * (attempt + 1))
    raise err

def path(title):
    safe = re.sub(r'[^A-Za-z0-9]+', '_', title)[:80]
    return os.path.join(CACHE, safe + '_' + hashlib.md5(title.encode()).hexdigest()[:6] + '.txt')

def revisions(): return json.load(open(REVS, encoding='utf8')) if os.path.exists(REVS) else {}

def follow(alias, t):
    for _ in range(4): t = alias.get(t, t)
    return t

def changed(titles):
    """The titles edited since they were downloaded. Costs one small request per 50 pages."""
    titles, known, out = list(dict.fromkeys(titles)), revisions(), []
    for i in range(0, len(titles), 50):
        q = call(action='query', prop='revisions', rvprop='ids', redirects='1', titles='|'.join(titles[i:i + 50])).get('query', {})
        alias = {m['from']: m['to'] for k in ('normalized', 'redirects') for m in q.get(k, [])}
        now = {p['title']: p['revisions'][0]['revid'] for p in q.get('pages', []) if p.get('revisions')}
        for t in titles[i:i + 50]:
            r = now.get(follow(alias, t))
            if r and (known.get(path(t)[len(CACHE) + 1:]) != r or not os.path.exists(path(t))): out.append(t)
    return out

def pages(titles, refresh=False):
    """{title: wikitext or None}. Missing pages are remembered as empty files."""
    titles = list(dict.fromkeys(titles))
    # on the daily look for new pages, ask again for the ones that didn't exist last time
    todo = [t for t in titles if refresh or not os.path.exists(path(t)) or (FRESH and not os.path.getsize(path(t)))]
    i, size, known = 0, 20, revisions()
    while i < len(todo):
        chunk = todo[i:i + size]
        params = dict(action='query', prop='revisions', rvprop='ids|content', rvslots='main',
                      redirects='1', titles='|'.join(chunk))
        got, rev, alias, cont = {}, {}, {}, {}
        while True:
            out = call(**params, **cont)
            q = out.get('query', {})
            for k in ('normalized', 'redirects'):
                for m in q.get(k, []): alias[m['from']] = m['to']
            for p in q.get('pages', []):
                if p.get('revisions'): got[p['title']] = p['revisions'][0]['slots']['main']['content']; rev[p['title']] = p['revisions'][0]['revid']
            if 'continue' not in out: break
            cont = out['continue']
        for t in chunk:
            x = follow(alias, t)
            if x not in got and os.path.exists(path(t)) and os.path.getsize(path(t)): print('  kept the old copy, page is gone:', t); continue
            with open(path(t), 'w', encoding='utf8') as f: f.write(got.get(x, ''))
            if x in rev: known[path(t)[len(CACHE) + 1:]] = rev[x]
        i += size
        json.dump(known, open(REVS, 'w', encoding='utf8'))
    return {t: (open(path(t), encoding='utf8').read() or None) for t in titles}

def prefix(p):
    out, cont = [], {}
    while True:
        r = call(action='query', list='allpages', apprefix=p, aplimit='500', apfilterredir='nonredirects', **cont)
        out += [x['title'] for x in r['query']['allpages']]
        if 'continue' not in r: return out
        cont = r['continue']

def search(q, limit=5000):
    out, cont = [], {}
    while len(out) < limit:
        r = call(action='query', list='search', srsearch=q, srlimit='50', srnamespace='0', srsort='create_timestamp_asc', **cont)  # the usual order shuffles between requests and loses pages
        out += [x['title'] for x in r['query']['search']]
        if 'continue' not in r: break
        cont = r['continue']
    return out
