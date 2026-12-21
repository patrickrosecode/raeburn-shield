"""Finds where each shield ground is, so the map can follow the shield around the world.

python3 tools/places.py     looks up grounds it hasn't placed yet, then writes their coordinates
                            and Wikipedia articles into site/data.js (as `where` and `vwiki`, one
                            entry per venue). Shield grounds first; every other Test ground after.

Coordinates come from the ground's Wikipedia page, or else its town's. Every answer must lie
inside the home nation's rough borders (or, at a neutral ground, the other side's or the
competition host's); anything else is left off the map rather than put in the wrong place.
Fixes made by hand go in places.json with "manual" and are never looked up again.
"""
import json, os, re, subprocess, sys
import wiki

PLACES = os.path.join(wiki.HERE, 'places.json')
DATA = os.path.join(wiki.HERE, '..', 'site', 'data.js')
# rough borders: south, north, west, east
BOX = {
    'ENG': (49.8, 55.9, -6.5, 1.9), 'SCO': (54.6, 61, -8, -0.7), 'WAL': (51.3, 53.5, -5.5, -2.6), 'IRE': (51.3, 55.5, -10.7, -5.3),
    'GBR': (49.8, 61, -8.7, 1.9), 'FRA': (41.3, 51.2, -5.2, 9.6), 'ITA': (36.6, 47.1, 6.6, 18.6), 'NZL': (-47.4, -34.3, 166.3, 178.7),
    'AUS': (-43.7, -10.6, 112.9, 153.7), 'RSA': (-35, -22, 16.4, 33), 'ARG': (-55, -21.7, -73.6, -53.6), 'JPN': (24, 45.6, 122.9, 146),
    'SAM': (-14.1, -13.4, -172.9, -171.3), 'TGA': (-22.4, -15.5, -176.3, -173.7), 'FIJ': (-21, -12.4, 176.8, 180), 'CAN': (41.6, 70, -141, -52.6),
    'USA': (18.9, 49.4, -160, -66.9), 'ROU': (43.6, 48.3, 20.2, 29.8), 'GEO': (41, 43.6, 40, 46.8), 'URU': (-35, -30, -58.5, -53),
    'NAM': (-29, -17, 11.7, 25.3), 'POR': (32.6, 42.2, -17.3, -6.2), 'ESP': (27.6, 43.8, -18.2, 4.4), 'NED': (50.7, 53.6, 3.3, 7.3),
    'GER': (47.2, 55.1, 5.8, 15.1), 'RUS': (41, 70, 19, 180), 'KOR': (33, 38.7, 124.5, 131), 'SWE': (55.3, 69.1, 11, 24.2),
    'KAZ': (40.5, 55.5, 46.4, 87.4), 'CHI': (-56, -17.5, -75.7, -66.4), 'ZIM': (-22.5, -15.6, 25.2, 33.1), 'HKG': (22.1, 22.6, 113.8, 114.5),
    'BEL': (49.5, 51.5, 2.5, 6.4),
}
HOSTS = ['ENG', 'WAL', 'SCO', 'IRE', 'FRA', 'NZL', 'AUS', 'RSA', 'JPN', 'ITA', 'USA', 'CAN', 'ESP', 'NED', 'SWE', 'KAZ']  # neutral grounds: tournament hosts
LIST = r"""
global.window = global; require(process.argv[1] + '/site/data.js'); const S = require(process.argv[1] + '/site/engine.js'), D = window.SHIELD_DATA, all = S.unpack(D), out = {};
const add = (v, a, b, shield) => { if (!v) return; const x = out[v] = out[v] || { t: [], shield: false }; x.t.push(a, b); x.shield = x.shield || shield; };
for (const g of ['m', 'w']) S.run(all.filter(m => m.g === g).sort(S.byDate), D.start[g]).steps.forEach(s => add(s.m.venue, s.m.home, s.m.away, true));
D.fixtures.forEach(f => add(D.venues[f[4]], f[2], f[3], true));
all.forEach(m => add(m.venue, m.home, m.away, false));
console.log(JSON.stringify(out));
"""


def inside(c, teams):
    if not c or c[0] is None: return None  # a page with no coordinates
    for t in teams:
        b = BOX.get(t)
        if b and b[0] <= c[0] <= b[1] and b[2] <= c[1] <= b[3]: return t
    return None


def coords(titles):
    """Title -> (lat, lon, the page's own title, its short description) for every title whose page exists
    (after redirects) and is not a disambiguation page. lat and lon are None when the page has no coordinates."""
    out, titles = {}, sorted(set(t for t in titles if t and '|' not in t))  # a '|' would split one title into two
    for i in range(0, len(titles), 50):
        part = titles[i:i + 50]
        r = wiki.call(action='query', prop='coordinates|pageprops|description', ppprop='disambiguation', titles='|'.join(part), redirects='1', colimit='max')['query']
        to = {}
        for k in ('normalized', 'redirects'):
            for x in r.get(k, []): to[x['from']] = x['to']
        def fine(c): return not (float(c['lat']).is_integer() and float(c['lon']).is_integer())  # whole degrees: the middle of a country or state
        got = {p['title']: ((p['coordinates'][0]['lat'], p['coordinates'][0]['lon']) if p.get('coordinates') and fine(p['coordinates'][0]) else (None, None)) + (p['title'], p.get('description') or '')
               for p in r.get('pages', []) if not p.get('missing') and not p.get('invalid') and 'disambiguation' not in p.get('pageprops', {})}
        for t in part:
            u = t
            for _ in range(3): u = to.get(u, u)
            if u in got: out[t] = got[u]
    return out


COUNTRIES = {'scotland', 'england', 'wales', 'ireland', 'northern ireland', 'republic of ireland', 'uk', 'united kingdom', 'great britain', 'france', 'italy',
             'japan', 'romania', 'georgia', 'spain', 'portugal', 'argentina', 'uruguay', 'chile', 'usa', 'united states', 'canada', 'australia',
             'new zealand', 'south africa', 'fiji', 'samoa', 'tonga', 'namibia', 'germany', 'netherlands', 'belgium', 'russia', 'kazakhstan',
             'sweden', 'zimbabwe', 'kenya', 'brazil', 'paraguay', 'korea', 'south korea'}
COMMON = {'park', 'stadium', 'ground', 'grounds', 'field', 'fields', 'oval', 'the', 'de', 'del', 'di', 'du', 'la', 'le', 'of', 'and', 'national', 'nacional', 'nazionale', 'stade', 'estadio', 'estádio', 'estadi', 'stadio', 'stadion', 'stadionul', 'campo', 'camp', 'comunale', 'arena', 'sports', 'sport', 'sportpark', 'rugby', 'cricket', 'club', 'football', 'rfc', 'rufc', 'afc', 'showgrounds', 'memorial', 'road', 'municipal', 'city', 'centre', 'center', 'complex', 'st', 'saint'}
GROUND = re.compile(r'\b(stadium|stadion|ground|venue|arena|oval|velodrome|showgrounds?|complex|pitch|sports (centre|center|facility|campus))\b', re.I)  # what a ground's own page calls itself
GROUNDNAME = re.compile(r'\b(stadium|stadion|stade|stadio|estadio|ground|oval|arena|rugby park|showgrounds?)\b', re.I)  # or its title says


def named(title, grounds, town=''):
    """Is this page about the ground itself? It must share a distinctive word with the ground's name, not just the town's name."""
    def words(x): return {w for w in re.findall(r"[^\W_]+", x.lower().replace("'", '')) if w not in COMMON and len(w) > 2}
    t, place = words(re.sub(r'\s*\(.*?\)', '', title)), words(town or '')
    return any((words(g) - place) & t for g in grounds)


def names(v):
    """'Crusaders (St George's Park), Port Elizabeth' -> ground names to try, and the places after them, nearest first."""
    parts = [re.sub(r'\s*\(.*?\)', '', p).strip() for p in v.split(',')]  # 'Edinburgh (Scotland)' -> 'Edinburgh'
    parts[0] = v.split(',')[0].strip()
    towns = [p for p in parts[1:] if p and p.lower() not in COUNTRIES]  # 'X, Minato, Tokyo, Japan' -> Minato, then Tokyo
    grounds = []
    for g in re.split(r'/', parts[0]):
        g = g.strip(); grounds.append(re.sub(r'\s*\(.*?\)', '', g).strip())
        grounds += re.findall(r'\((.*?)\)', g)
    return [g for g in grounds if g], towns


def main():
    venues = json.loads(subprocess.run(['node', '-e', LIST, os.path.join(wiki.HERE, '..')], capture_output=True, text=True, check=True).stdout)
    known = json.load(open(PLACES, encoding='utf8')) if os.path.exists(PLACES) else {}
    again = '--again' in sys.argv  # look everything up again, except fixes made by hand
    todo = {v: x for v, x in venues.items() if again and known.get(v, [0, 0, ''])[2] != 'manual' or v not in known or (len(known[v]) < 4 and known[v][2] != 'manual')}
    order = sorted(todo, key=lambda v: not todo[v]['shield'])  # shield grounds first
    for i in range(0, len(order), 200):  # save as it goes, so a stopped run keeps what it found
        look([(v, todo[v]) for v in order[i:i + 200]], known)
        with open(PLACES, 'w', encoding='utf8') as f: json.dump(dict(sorted(known.items())), f, ensure_ascii=False, indent=0)
        print('%d of %d looked up' % (min(i + 200, len(order)), len(order)), flush=True)
    write(known)
    sh = [v for v in venues if venues[v]['shield']]; lost = [v for v in sh if known.get(v, [None])[0] is None]
    print('%d of %d shield grounds placed, %d of %d grounds linked to Wikipedia%s' % (len(sh) - len(lost), len(sh), sum(1 for v in venues if len(known.get(v, [])) > 3 and known[v][3]), len(venues), ('; not placed: ' + '; '.join(lost[:20])) if lost else ''))


def km(a, b):
    import math
    r = math.radians; h = math.sin(r(b[0] - a[0]) / 2) ** 2 + math.cos(r(a[0])) * math.cos(r(b[0])) * math.sin(r(b[1] - a[1]) / 2) ** 2
    return 12742 * math.asin(min(1, math.sqrt(h)))


def look(batch, known):
    guess = {v: names(v) for v, _ in batch}
    found = coords([g for gs, _ in guess.values() for g in gs] + [t for _, ts in guess.values() for t in ts] + [g + ', ' + ts[0] for gs, ts in guess.values() if ts for g in gs])
    def ground(c): return GROUND.search(c[3]) or GROUNDNAME.search(c[2])  # the page is about a ground, not a town, a club or a park
    plan = {}
    for v, x in batch:
        order = list(dict.fromkeys(x['t'])); gs, towns = guess[v]; town = towns[0] if towns else None
        tc = next((found[t] for t in towns if inside(found.get(t), order)), None)  # the first place that is in one of the teams' countries
        far = next((found[t] for t in towns if found.get(t) and found[t][0] is not None), None)  # or anywhere
        near = lambda c, tc=tc: not tc or km(c, tc) < 40  # a ground must be close to its town
        tries = [(found.get(g + ', ' + town) if town else None, 'ground') for g in gs] + [(found.get(g), 'ground') for g in gs]
        hit = next(((c, how) for c, how in tries if inside(c, order) and near(c)), None)
        res = []
        if not hit and town and gs:  # search for the ground's own page; the pages found are placed together below
            res = [r['title'] for r in wiki.call(action='query', list='search', srsearch=gs[0] + ' ' + town, srlimit='5', srnamespace='0').get('query', {}).get('search', [])]
        plan[v] = (order, gs, towns, tc, far, near, tries, hit, res)
    cs = coords([t for p in plan.values() for t in p[8]])
    for v, x in batch:
        order, gs, towns, tc, far, near, tries, hit, res = plan[v]
        if not hit: hit = next(((cs[t], 'search') for t in res if t in cs and inside(cs[t], order) and near(cs[t]) and named(t, gs, ' '.join(towns)) and GROUND.search(cs[t][3])), None)
        if not hit and tc: hit = (tc, 'town')
        if not hit:  # a neutral ground: allow tournament hosts, if the place named is not somewhere else
            hit = next(((c, how) for c, how in tries + [(found.get(t), 'town') for t in towns] if inside(c, HOSTS) and (not far or km(c, far) < 40)), None)
        # a ground found by its own name keeps the page it redirects to, unless that page is about something else (a district, a club)
        page = hit[0][2] if hit and (hit[1] == 'search' or hit[1] == 'ground' and ground(hit[0])) else ''
        if not page:  # the ground's own page can exist without coordinates: link it if it says it is a ground in this place
            where = [p.strip().lower() for p in re.split(r'[,()]', v)[1:] if p.strip()]
            own = next((c for c, _ in tries if c and c[0] is None and ground(c) and any(w in c[3].lower() for w in where)), None)
            page = own[2] if own else ''
        if v in known and known[v][2] == 'manual': known[v] = known[v][:3] + [known[v][3] if len(known[v]) > 3 else page]; continue
        known[v] = [round(hit[0][0], 3), round(hit[0][1], 3), hit[1], page] if hit else [None, None, 'not found', page]


def write(known):
    """Put the coordinates into site/data.js without rebuilding it."""
    text = open(DATA, encoding='utf8').read()
    head, body = text.split('window.SHIELD_DATA=', 1)
    data = json.loads(body.rstrip().rstrip(';'))
    data['where'] = where(data['venues'], known); data['vwiki'] = titles(data['venues'], known)
    with open(DATA, 'w', encoding='utf8') as f: f.write(head + 'window.SHIELD_DATA=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')


def where(venues, known=None):
    """One entry per venue: [lat, lon], or 0 where it isn't known."""
    if known is None: known = json.load(open(PLACES, encoding='utf8')) if os.path.exists(PLACES) else {}
    return [[known[v][0], known[v][1]] if (known.get(v) or [None])[0] is not None else 0 for v in venues]


def titles(venues, known=None):
    """One entry per venue: the ground's Wikipedia article, or 0."""
    if known is None: known = json.load(open(PLACES, encoding='utf8')) if os.path.exists(PLACES) else {}
    return [known[v][3] if len(known.get(v, [])) > 3 and known[v][3] else 0 for v in venues]


if __name__ == '__main__':
    main()
