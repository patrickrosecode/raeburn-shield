"""Matches against sides that aren't nations: every one against the British & Irish Lions, and the times a nation lost or drew
against the Barbarians, an invitation side, a club or a province.
They never move the shield, but when the holder lost one it is worth knowing. Writes site/special.js; the site works out who held the shield that day.
Reads pages already in tools/.cache, plus the Lions' tour pages (fetched once, for their Test line-ups).
New finds are added to what site/special.js already holds, so a page missing from one copy of the cache never removes a match; --fresh starts again."""
import json, os, re, sys, unicodedata
import wiki, parse, build
from nations import code, NAMES

KEY = {'date': 'date', 'dates': 'date', 'venue': 'venue', 'stadium': 'venue', 'ground': 'venue', 'city': 'city', 'location': 'city', 'score': 'score', 'result': 'res',
       'winner': 'win', 'victor': 'win', 'winners': 'win', 'opponent': 'opp', 'opposition': 'opp', 'opposing teams': 'opp', 'opposing team': 'opp', 'opponents': 'opp',
       'team': 'opp', 'f': 'f', 'for': 'f', 'pf': 'f', 'a': 'a', 'against': 'a', 'pa': 'a', 'home team': 'home', 'away team': 'away', 'status': 'comp', 'comments': 'note'}
KINDS = [('lions', r'^(?:the )?(?:british (?:(?:&|and) irish )?lions|british isles|anglo-welsh|lions)\b|\bbritish (?:&|and) irish\b|^british isles'), ('barbarians', r'barbarian'),
         ('invitation', r'jaguars|world xv|world invitation|pacific island|cavaliers|president|invitation|select|combined|māori|maori|natives|gazelles|oxford.?cambridge|emerging|wolfhounds|saxons|\bxv\b|\ba\b|\bb\b|development|\bxv$')]
# where a page's date is wrong, with the source for the right one
FIX = {('NZL', '1971-08-17'): '1971-08-14'}  # fourth Test at Eden Park: 14 August 1971 (1971 British Lions tour to New Zealand)
OUT = os.path.join(wiki.HERE, '..', 'site', 'special.js')

def kind(name):
    for k, rx in KINDS:
        if re.search(rx, name, re.I): return k
    return 'club'

def side(s):
    """A nation's code, or (name, Wikipedia title) for any other side, or None for an empty cell."""
    if not s or not s.strip(): return None
    c = code(s)
    if c: return c
    link = re.search(r'\[\[([^\]|#]+)', s)
    name = re.sub(r'\s+', ' ', re.sub(r'\(.*?\)|\{\{[^}]*\}\}', '', parse.plain(s))).strip(' *†‡')
    if not name or re.fullmatch(r'[\d\W]+', name) or len(name) > 60: return None
    return code(name) or (name, link.group(1).strip() if link else '')  # a plain "Ireland" is the nation

def outcome(t):
    t = parse.plain(t or '').strip().lower()
    if re.match(r'(w|won|win)\b', t): return 'W'
    if re.match(r'(l|lost|loss)\b', t): return 'L'
    if re.match(r'(d|drew|draw|drawn|tied?)\b', t): return 'D'

def rec(d, nation, other, ns, os_, res, venue, page, women, sides=None):
    name, link = other; k = kind(name)
    # every match against the Lions; against anyone else, only the nation's defeats and draws
    if not d or res not in ('W', 'L', 'D') or (res == 'W' and k != 'lions'): return None
    d = FIX.get((nation, d), d)
    return {'d': d, 't': nation, 'o': name, 'k': k, 'w': link, 's': [ns, os_] if ns is not None else None, 'r': res, 'v': venue, 'p': page, 'g': 'w' if women else 'm', 'l': sides or [[], []]}

def boxes(t, page):
    ym = re.search(r'\b(1[89]\d\d|20\d\d)\b', page)
    spans = list(parse.box_spans(t))
    for i, (a, b) in enumerate(spans):
        f = parse.fields(t[a:b])
        h, w = side(f.get('home') or f.get('team1')), side(f.get('away') or f.get('team2'))
        if not h or not w or isinstance(h, str) == isinstance(w, str): continue
        hs, as_, raw = parse.score(f.get('score', ''))
        if hs is None: continue
        n, o, ns, os_ = (h, w, hs, as_) if isinstance(h, str) else (w, h, as_, hs)
        women = bool(re.search(r'\{\{\s*ruw', (f.get('home') or '') + (f.get('away') or ''), re.I)) or 'women' in page.lower()
        # the line-ups below the box, home side first: [name, Wikipedia title] for everyone who played
        end = spans[i+1][0] if i+1 < len(spans) else len(t)
        chunk = t[b:end]; cut = re.search(r'^==', chunk, re.M); chunk = chunk[:cut.start()] if cut else chunk
        teams = parse.lineups(chunk) or [x for x in (parse.lineup_field(f.get('lineup1')), parse.lineup_field(f.get('lineup2'))) if x]
        sides = [[[p['p'], p['p'] if p['linked'] else ''] for p in team if p['n'] <= 15 or p.get('on')] for team in teams[:2]] if len(teams) >= 2 else [[], []]
        if not isinstance(h, str): sides = sides[::-1]
        r = rec(parse.iso(f.get('date', ''), ym and ym.group(1)), n, o, ns, os_, 'W' if ns > os_ else 'L' if ns < os_ else 'D', parse.plain(f.get('stadium', '')), page, women, sides)
        if r: yield r

def tables(t, page, nation=None, other=None, own=None):
    """nation and other: a page about one pairing. own: the side whose tour it is (a nation's code, or a (name, link) pair)."""
    women = 'women' in page.lower()
    for at, tb in parse.tables(t):
        ym = re.findall(r'^==+[^=\n]*?\b(1[89]\d\d|20\d\d)\b(?!s|–|-|\s*to)[^=\n]*==+', t[:at], re.M) or re.findall(r'\b(1[89]\d\d|20\d\d)\b', page)[:1]
        year = ym[-1] if ym else None
        heads = re.findall(r'^(=+)\s*(.*?)\s*=+\s*$', t[:at], re.M)
        # a second squad on the same tour ("The South Africa 'A' Tour", a development side) isn't the nation
        top = [h for lv, h in heads if len(lv) == 2]
        if (top and SECOND.search(top[-1])) or any(SECOND.search(h) for _, h in heads[-2:]): continue
        cols = None
        for row in parse.grid(tb):
            txt = [parse.plain(c[0]).lower() for c in row]
            if any(x in ('date', 'dates') for x in txt) and sum(c[1] for c in row) >= 3:
                cols = {}
                for i, x in enumerate(txt):
                    k = KEY.get(re.sub(r'[^a-z ]', '', x).strip())
                    if k and k not in cols: cols[k] = i
                continue
            if not cols: continue
            get = lambda k: row[cols[k]][0] if k in cols and cols[k] < len(row) else ''
            d = parse.iso(get('date'), year)
            if not d: continue
            two = re.match(r'(\d{4})[–-]\d{2,4} ', page)  # a tour over the new year: January to June dates without a year are in the second
            if two and d[:4] == two.group(1) and d[5:7] <= '06' and not re.search(r'\b1[89]\d\d\b|\b20\d\d\b', get('date')): d = str(int(d[:4]) + 1) + d[4:]
            venue = parse.plain(get('venue'))
            if get('city'): c = parse.plain(get('city')); venue = venue + ', ' + c if venue and c not in venue else venue or c
            if nation:  # one pairing: the score's order is unknown, so the victor column decides
                v = get('win'); vc = side(v); hs, as_, raw = parse.score(get('score'))
                res = 'D' if re.search(r'draw|drawn|tied', parse.plain(v), re.I) or (hs is not None and hs == as_ and not vc) else 'W' if vc == nation else 'L' if vc else None
                hi, lo = (max(hs, as_), min(hs, as_)) if hs is not None else (None, None)
                r = rec(d, nation, other, (hi if res == 'W' else lo) if hi is not None else None, (lo if res == 'W' else hi) if hi is not None else None, res, venue, page, women)
            else:
                o = side(get('opp')) if 'opp' in cols else None
                if not o: continue
                if isinstance(own, str):  # a nation on tour: keep the sides that aren't nations
                    if isinstance(o, str): continue
                    n, other_ = own, o
                else:  # the Lions or another side on tour: keep the nations
                    if not isinstance(o, str): continue
                    n, other_ = o, own
                us, them = None, None  # the touring side's points, then its opponent's
                if 'f' in cols and 'a' in cols:
                    f_, a_ = parse.plain(get('f')), parse.plain(get('a'))
                    if f_.isdigit() and a_.isdigit(): us, them = int(f_), int(a_)
                elif 'score' in cols:
                    hs, as_, raw = parse.score(get('score'))
                    if hs is not None: us, them = hs, as_
                said = outcome(get('res')) or {'W': 'W', 'L': 'L', 'D': 'D'}.get(parse.shade(row.style))
                vc = side(get('win')) if 'win' in cols else None
                if not said and vc: said = 'W' if vc == own else 'L'
                if us is not None and said in ('W', 'L') and (us > them) != (said == 'W') and us != them: us, them = them, us  # the score was written home side first
                tour_res = said or (None if us is None else 'W' if us > them else 'L' if us < them else 'D')
                if not tour_res: continue
                res = tour_res if n == own else {'W': 'L', 'L': 'W', 'D': 'D'}[tour_res]
                ns, os_ = (us, them) if n == own else (them, us)
                r = rec(d, n, other_, ns, os_, res, venue, page, women)
            if r: yield r

def lions_tours():
    """The Lions' tour pages that the Lions' head-to-head pages link to; fetches any not yet in the cache."""
    t = set()
    for f in os.listdir(wiki.CACHE):
        if f.startswith('History_of_rugby_union_matches_between') and 'Lions' in f:
            t |= {x.split('#')[0].strip() for x in re.findall(r'\[\[(\d{4}[^\]|]*?(?:Lions|British Isles)[^\]|]*? tour[^\]|]*)', open(os.path.join(wiki.CACHE, f), encoding='utf8').read())}
    t = sorted(t)
    try: wiki.pages(t)
    except Exception as e: print('Lions tour pages not fetched:', e, file=sys.stderr)
    return t

def pages():
    for t in dict.fromkeys(build.titles() + lions_tours()):
        if not os.path.exists(wiki.path(t)): continue
        m = re.match(r'History of rugby union matches between (?:the )?(.+?) and (?:the )?(.+)$', t)
        if m:
            a, b = code(m.group(1)), code(m.group(2))
            if bool(a) != bool(b):
                n, o = (a, m.group(2)) if a else (b, m.group(1))
                yield t, dict(nation=n, other=(o, {'Barbarians': 'Barbarian F.C.', 'British & Irish Lions': 'British & Irish Lions', 'Munster': 'Munster Rugby'}.get(o, o)))
            elif 'Lions and other countries' in t:
                yield t, dict(own=('British & Irish Lions', 'British & Irish Lions'))
            continue
        m = re.match(r"\d{4}(?:[–-]\d+)? (.+?)(?: national)?(?: women's)?(?: rugby union)? tour", t)
        if not m or re.search(r'sevens|league|under-|U20|cricket', t, re.I): continue
        c = code(m.group(1))
        if c: yield t, dict(own=c)
        else:
            name = re.sub(r'^(British & Irish|British) Lions$', 'British & Irish Lions', m.group(1))
            yield t, dict(own=(name, name))

def fold(s): return re.sub(r'[^a-z ]', '', unicodedata.normalize('NFKD', s.lower().replace('-', ' ').replace('’', "'")).encode('ascii', 'ignore').decode()).strip()

def ids(data):
    """Finds the site's player for a line-up name: by Wikipedia page (after redirects), else by a name only one player of those nations has."""
    f = os.path.join(wiki.CACHE, 'redirects.json'); memo = json.load(open(f)) if os.path.exists(f) else {}
    by_key, by_name = {}, {}
    for i, p in enumerate(data['players']):
        if p[3]: by_key[(p[2], p[3])] = i
        by_name.setdefault((p[2], fold(p[0])), []).append(i)
    def find(g, sides, name, link):
        i = None
        if link:
            i = by_key.get((g, memo.get(link, link)))
            if i is not None and sides and data['players'][i][1] not in sides: i = None
        if i is None:
            c = [i for i in by_name.get((g, fold(name)), []) if not sides or data['players'][i][1] in sides]
            i = c[0] if len(c) == 1 else None
        # a player's ids shift when the data is rebuilt, so keep their Wikipedia page, or name|nation for a player without one
        return None if i is None else data['players'][i][3] or data['players'][i][0] + '|' + data['players'][i][1]
    return find

SECOND = re.compile(r'["\'“]?\b(?:A|B)\b["\'”]? (?:tour|team|side|squad)|\bA side|development|emerging|junior|under[- ]\d|colts|schools|students|universit|second (?:team|squad|xv)|\bxv tour', re.I)
HOME = ['ENG', 'IRE', 'SCO', 'WAL']  # the Lions' nations

def main():
    found = {}
    for t, how in pages():
        x = open(wiki.path(t), encoding='utf8').read()
        if not x: continue
        x = parse.norm(x)
        for r in list(boxes(x, t)) + list(tables(x, t, **how)):
            k = (r['g'], r['d'], r['t'])
            old = found.get(k)
            # one record a match: prefer one with a score, then one with a ground
            if not old or (old['s'] is None and r['s'] is not None) or (not old['v'] and r['v'] and (old['s'] is None) == (r['s'] is None)): found[k] = dict(r, w=r['w'] or (old or {}).get('w', ''), l=old['l'] if old and sum(map(len, old['l'])) > sum(map(len, r['l'])) else r['l'])
            elif sum(map(len, r['l'])) > sum(map(len, old['l'])): old['l'] = r['l']  # the line-ups can come from another page about the same match
    txt = open(os.path.join(wiki.HERE, '..', 'site', 'data.js'), encoding='utf8').read()
    find = ids(json.loads(txt[txt.index('{'):txt.rindex('}') + 1]))
    out, named = {'m': [], 'w': []}, 0
    if '--fresh' not in sys.argv and os.path.exists(OUT):  # keep what an earlier run found
        old = open(OUT, encoding='utf8').read(); old = json.loads(old[old.index('{', old.index('SHIELD_SPECIAL')):old.rindex('}') + 1])
        for g in old:
            for x in old[g]:
                if (g, x[0], x[1]) not in found: found[(g, x[0], x[1])] = {'g': g, 'kept': x}
    data = json.loads(txt[txt.index('{'):txt.rindex('}') + 1])
    tests = {(m[1], m[0], side) for m in data['matches'] for side in (m[2], m[3])}
    def near(d): import datetime as dt; x = dt.date.fromisoformat(d); return [(x + dt.timedelta(days=k)).isoformat() for k in (-1, 1)]
    for k in sorted(found):
        if 'kept' in found[k]: out[k[0]].append(found[k]['kept']); continue
        if any((k[0], d, k[2]) in tests for d in near(k[1])): continue  # a Test the day before or after: another squad, or a wrong date
        r = found[k]
        mine = [i for i in (find(r['g'], [r['t']], *p) for p in r['l'][0]) if i is not None]
        theirs = [i for i in (find(r['g'], HOME if r['k'] == 'lions' else None, *p) for p in r['l'][1]) if i is not None] if r['k'] in ('lions', 'barbarians', 'invitation') else []
        named += bool(mine or theirs)
        out[r['g']].append([r['d'], r['t'], r['o'], r['k'], r['s'], r['r'], r['v'], r['w'], r['p']] + ([mine, theirs] if mine or theirs else []))
    with open(OUT, 'w', encoding='utf8') as f:
        f.write('/* Generated by tools/special.py from Wikipedia (CC BY-SA 4.0): matches against sides that aren\'t nations (all against the Lions;\n   against others, a nation\'s defeats and draws).\n'
                '   Each: date, nation, other side, kind, [nation\'s points, other side\'s points] or null, W, L or D for the nation, ground, other side\'s Wikipedia page, source page,\n'
                '   and where the line-ups are known, the players for the nation\'s side and for the other side (Wikipedia page, or name|nation). */\n')
        f.write('window.SHIELD_SPECIAL = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('special:', len(out['m']), 'men\'s,', len(out['w']), 'women\'s, from', len(set(r['p'] for r in found.values())), 'pages;', named, 'with line-ups', file=sys.stderr)

if __name__ == '__main__':
    main()
