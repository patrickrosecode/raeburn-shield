"""Merges every source into one list of Tests, then walks it to find who held each shield."""
import collections, datetime as dt, glob, json, multiprocessing, os, pickle, re, sys
import wiki, parse
from nations import NAMES
TODAY = os.environ.get('TODAY') or dt.date.today().isoformat()
START = {'m': ('1871-03-27', 'SCO'), 'w': ('1982-06-13', 'FRA')}

def titles():
    f = os.path.join(wiki.CACHE, 'titles.json')
    if os.path.exists(f): return json.load(open(f))
    out = []
    for c in glob.glob(os.path.join(wiki.CACHE, 'call_*.json')):
        q = json.load(open(c)).get('query', {})
        out += [x['title'] for k in ('allpages', 'search') for x in q.get(k, [])]
    src = open(os.path.join(wiki.HERE, 'titles.py')).read()
    for y in range(1871, 2028):
        out += ['%d %s' % (y, n) for n in ('Home Nations Championship','Five Nations Championship','Six Nations Championship','Tri Nations Series','Rugby Championship','Nations Championship')] + ['%d–%02d Home Nations International' % (y, (y+1) % 100)]
    out += re.findall(r"'((?:\d{4}|[A-Z])[^'\n]{8,}?)'", src) + ['List of ' + x for x in re.findall(r"'([^'\n]+)'", src)] + ["List of women's international rugby union test matches"] + ['List of England national rugby union team results ' + x for x in re.findall(r"'(\d{4}–\d{4})'", src)]
    return [t for t in dict.fromkeys(out) if os.path.exists(wiki.path(t))]

SKIP = re.compile(r'sevens|under-|U20|league|cricket|football|hockey|basket|handball|netball|\bT20\b|One Day|Barbarians|Lions and other|Munster|Leinster|Ulster|Connacht|without test status|non test|^Germany at|^Belgium at|^Netherlands at', re.I)
def read(t):
    x = open(wiki.path(t), encoding='utf8').read()
    if not x: return []
    x = parse.norm(x)
    return list(parse.boxes(x, t)) + list(parse.rows(x, t))

def collect():
    # parsed records are kept until the parser or the downloaded pages change
    stamp = max(os.path.getmtime(p) for p in [parse.__file__, os.path.join(wiki.HERE, 'extra.json'), os.path.join(wiki.HERE, 'nations.py'), wiki.CACHE])
    memo = os.path.join(wiki.HERE, '.parsed.pickle')
    if os.path.exists(memo) and os.path.getmtime(memo) > stamp: return pickle.load(open(memo, 'rb'))
    with multiprocessing.get_context('fork').Pool(3) as pool:
        recs = [r for part in pool.imap(read, [t for t in titles() if not SKIP.search(t)], chunksize=16) for r in part]
    for x in json.load(open(os.path.join(wiki.HERE, 'extra.json'))):  # matches Wikipedia's English pages don't list, each with its source
        recs.append(dict(x, raw='', win=None, att='', ref='', page='List of cited additions', kind='box', w=False, teams=[], head='', cite=x['source'], ev={s: {k: [] for k in ('try', 'con', 'pen', 'drop')} for s in '12'}))
    pickle.dump(recs, open(memo, 'wb'))
    return recs

def weight(r):
    if r['page'].startswith('History'): return 4
    if r['kind'] == 'box': return 3
    return 2

def merge(recs):
    by = collections.defaultdict(list)
    for r in recs:
        pair = r.get('pair') or (r['home'], r['away'])
        if pair[0] == pair[1]: continue
        r['k'] = tuple(sorted(pair)); r['g'] = 'w' if r['w'] else 'm'
        if r['kind'] == 'box':
            r['hi'] = r['lo'] = None
            if r['hs'] is not None:
                r['hi'], r['lo'] = max(r['hs'], r['as_']), min(r['hs'], r['as_'])
                r['win'] = r['home'] if r['hs'] > r['as_'] else r['away'] if r['as_'] > r['hs'] else 'D'
        by[(r['g'],) + r['k']].append(r)
    out = []
    for (g, a, b), rs in by.items():
        rs.sort(key=lambda r: r['date']); groups = []
        for r in rs:
            for gr in reversed(groups[-3:]):
                gap = abs((dt.date.fromisoformat(r['date']) - dt.date.fromisoformat(gr[-1]['date'])).days)
                same = r['hi'] is not None and any(q['hi'] == r['hi'] and q['lo'] == r['lo'] for q in gr)
                twice = any(q['page'] == r['page'] and q['date'] != r['date'] for q in gr)  # one page listing both means two matches
                if gap == 0 or (gap <= 3 and not twice) or (gap <= 35 and same and not any(q['page'] == r['page'] for q in gr)): gr.append(r); break
            else: groups.append([r])
        for gr in groups:
            def vote(f, ok=lambda v: v is not None and v != ''):
                c = collections.Counter()
                for pg in sorted({r['page'] for r in gr}):  # sorted, so a tie is settled the same way on every run
                    r = next((q for q in gr if q['page'] == pg and ok(f(q))), None)
                    if r: c[f(r)] += weight(r)
                return c
            def top(f, **k): c = vote(f, **k); return c.most_common(1)[0][0] if c else None
            def day():
                c = vote(lambda r: r['date'])
                for d in c:  # when sources disagree on an old date, Tests were played on Saturdays
                    if d < '1960' and dt.date.fromisoformat(d).weekday() == 5: c[d] += 5
                return c.most_common(1)[0][0]
            box = [r for r in gr if r['kind'] == 'box']
            lu = next((r for r in box if len(r['teams']) == 2), None)
            m = dict(g=g, a=a, b=b, date=day(), win=top(lambda r: r['win']), hilo=top(lambda r: (r['hi'], r['lo']) if r['hi'] is not None else None),
                     raw=top(lambda r: r['raw'] if r['hi'] is None and re.search(r'\d', r['raw'] or '') else None), home=top(lambda r: r['home'] if r['kind'] == 'box' or r.get('home') else None),
                     venue=max((re.sub(r'\s*\{\{.*$', '', r['venue']) for r in gr), key=lambda v: (0 < len(v) < 70, len(v)) if v else (False, 0)), comp=top(lambda r: r.get('comp') or (r['page'] if not r['page'].startswith(('List', 'History')) else None)),
                     pages=sorted({r['page'] for r in gr}), lineup=lu, box=next((r for r in box if any(r['ev'][s][k] for s in '12' for k in r['ev'][s])), None),
                     boxes=box, wins=dict(vote(lambda r: r['win'])), dates=dict(vote(lambda r: r['date'])), scores={str(k): v for k, v in vote(lambda r: (r['hi'], r['lo']) if r['hi'] is not None else None).items()})
            out.append(m)
    return official_only(out, recs)

CORR = json.load(open(os.path.join(wiki.HERE, 'corrections.json')))
FULL = {'NZL': 'List of New Zealand rugby', 'RSA': 'List of South Africa rugby', 'AUS': 'List of Australia national', 'WAL': 'List of Wales national', 'ENG': 'List of England national'}
def official_only(ms, recs):
    """Drops games that aren't in the fixture history or a nation's own complete list: uncapped, XV and Maori games, and typos."""
    hist, full, ladies = {}, {}, {}
    for r in recs:
        if r['w'] and r.get('win') and r['page'].startswith('List of') and r.get('pair') and "women's national" in r['page']: ladies.setdefault(r['pair'][0], []).append(r['date'])
        if r['w'] or not r.get('win'): continue
        if r['page'].startswith('History'): hist.setdefault(r['k'], []).append(r['date'])
        for n, p in FULL.items():
            if r['page'].startswith(p): full.setdefault(n, []).append(r['date'])
    keep = []
    for m in ms:
        if m['g'] == 'm' and m['date'] <= TODAY and 'List of cited additions' not in m['pages']:
            h = hist.get((m['a'], m['b']))
            if h and len(h) > 4 and m['date'] <= max(h):
                if not any(p.startswith('History') for p in m['pages']): continue
            elif any(n in full and min(full[n]) <= m['date'] <= max(full[n]) and not any(p.startswith(FULL[n]) for p in m['pages']) for n in (m['a'], m['b']) if n in FULL): continue
        if m['g'] == 'w' and m['date'] <= TODAY and len(m['pages']) == 1 and all(n in ladies and min(ladies[n]) <= m['date'] <= max(ladies[n]) for n in (m['a'], m['b'])): continue
        key = (m['date'], [m['a'], m['b']])
        if m['g'] == 'm' and any((x['date'], x['pair']) == key for x in CORR['exclude']): continue
        for x in CORR['fix']:
            if x['g'] == m['g'] and (x['date'], x['pair']) == key:
                if 'hilo' in x: m['hilo'] = tuple(x['hilo'])
                if 'newdate' in x: m['date'] = x['newdate']
        keep.append(m)
    return sorted(keep, key=lambda m: (m['date'], m['a']))

def fill_gaps(ms, say=False):
    """Adds men's Tests found only in the German per-nation lists, and compares the rest with them."""
    import german
    rows, until, _ = german.rows()
    by, hist, big = collections.defaultdict(list), {}, {}
    for m in ms:
        if m['g'] != 'm': continue
        by[(m['a'], m['b'])].append(m)
        if any(p.startswith('History') for p in m['pages']): hist.setdefault((m['a'], m['b']), []).append(m['date'])
        for n in FULL:
            if any(p.startswith(FULL[n]) for p in m['pages']): big.setdefault(n, []).append(m['date'])
    gap = lambda x, y: abs((dt.date.fromisoformat(x) - dt.date.fromisoformat(y)).days)
    found = {}
    for r in rows:  # the same match usually sits in both nations' lists, sometimes a day apart
        k = tuple(sorted((r['own'], r['opp']))); hl = (max(r['f'], r['a']), min(r['f'], r['a'])) if r['f'] is not None else None
        for q in found.setdefault(k, []):
            if q['date'] == r['date'] or (gap(q['date'], r['date']) <= 31 and q['hl'] == hl and q['own'] != r['own']):
                q['n'] += 1; q['home'] = q['home'] or r['home']; q['comp'] = q['comp'] if len(q['comp']) > len(r['comp']) else r['comp']; q['wins'].append(r['win']); break
        else: found[k].append(dict(r, hl=hl, n=1, wins=[r['win']]))
    added, differ, skipped = [], [], []
    for k, l in found.items():
        have = by.get(k, [])
        for r in l:
            near = [m for m in have if m['date'] == r['date']] or [m for m in have if gap(m['date'], r['date']) <= 3] or [m for m in have if gap(m['date'], r['date']) <= 35 and m['hilo'] == r['hl'] and r['hl']]
            if near:
                m = near[0]; m['de'] = r
                if m['win'] and (m['win'] != r['win'] or (m['hilo'] and r['hl'] and tuple(m['hilo']) != r['hl'])): differ.append((m, r))
                continue
            # English pages already settle these: a fixture history, or a nation's own complete list
            if (k in hist and len(hist[k]) > 4 and r['date'] <= max(hist[k])) or any(n in big and min(big[n]) <= r['date'] <= max(big[n]) for n in k): skipped.append(r); continue
            if r['date'] > TODAY: continue
            # 1906 'Great Britain' games, and French friendlies and tour games no other source calls Tests
            if 'GBR' in k or ('FRA' in k and re.match(r'Tour Match|Freundschaft', r['comp'])): continue
            added.append(dict(g='m', a=k[0], b=k[1], date=r['date'], win=r['win'], hilo=r['hl'], raw=None if r['hl'] else r['raw'], home=r['home'], venue=r['venue'][:69], comp=None, de_comp=r['comp'], pages=[r['page']], lineup=None, box=None, boxes=[], wins={}, dates={}, scores={}))
    for n in list(FULL): until[n] = TODAY
    if say: return added, differ, skipped, until
    return sorted(ms + added, key=lambda m: (m['date'], m['a'])), until

def lineage(ms, g):
    start, first = START[g]; holder = None; path = []
    for m in ms:
        if m['g'] != g or m['date'] < start or m['date'] > TODAY: continue
        if holder is None:
            if m['date'] == start and first in (m['a'], m['b']): holder = first; path.append((m, None, holder))
            continue
        # Great Britain's women disbanded in 1990 as holders; the shield's published rule passes it to England
        if g == 'w' and holder == 'GBR' and m['date'] >= '1990-05-01':
            if 'ENG' not in (m['a'], m['b']) or 'GBR' in (m['a'], m['b']): continue
            holder = 'ENG'; inherited = True
        if holder not in (m['a'], m['b']): continue
        if m['win'] is None: print('  ! no result', g, m['date'], m['a'], m['b'], m['raw'], m['pages'][:3]); continue
        new = holder if m['win'] == 'D' else m['win']
        path.append((m, holder, new)); holder = new
    return path

if __name__ == '__main__':
    recs = collect(); ms, until = fill_gaps(merge(recs))
    print(len(recs), 'records ->', len(ms), 'matches', collections.Counter(m['g'] for m in ms), 'with line-ups', sum(bool(m['lineup']) for m in ms))
    for g in 'mw':
        p = lineage(ms, g); ch = [x for x in p if x[1] != x[2]]
        print(g, 'shield matches', len(p), 'reigns', len(ch), 'holder', p and p[-1][2], p and p[-1][0]['date'], 'lineups', sum(bool(x[0]['lineup']) for x in p), 'scorers', sum(bool(x[0]['box']) for x in p))
