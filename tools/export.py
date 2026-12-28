"""Writes site/data.js: every Test, upcoming fixtures, and who played and scored in each shield match."""
import collections, json, os, re, unicodedata
import build, wiki, parse, places
from nations import NAMES
OUT = os.environ.get('SHIELD_OUT') or os.path.join(wiki.HERE, '..', 'site', 'data.js')  # SHIELD_OUT writes a test copy elsewhere

DE = [(r'^WM-Qualifikation', 'World Cup qualifying'), (r'Weltmeisterschaft|^WM\b|World Cup \d{4}$', 'Rugby World Cup'), (r'Pacific Tri|Pacific Nations|Pacific Rim|Pacific Championship|Südpazifik', 'Pacific tournaments'), (r'Südamerika|Sudam|South America|Americas', 'South American / Americas Championship'),
      (r'FIRA|Europameister|Europapokal|Europe|European|EM\b', 'FIRA / European Championship'), (r'Asien|Asia', 'Asian championships'), (r'Afrika|Africa', 'African championships'), (r'Nations Cup', 'Nations Cup'), (r'Churchill', 'Churchill Cup'), (r'Mid-year', 'Summer internationals'), (r'End-of-year', 'Autumn internationals'), (r'Tour', 'Tour')]
# kick-off as the match box gives it: local time and, where the box says, its offset from UTC
ZONES = {'GMT': 0, 'UTC': 0, 'WET': 0, 'BST': 60, 'IST': 60, 'WEST': 60, 'CET': 60, 'CEST': 120, 'EET': 120, 'EEST': 180, 'SAST': 120, 'CAT': 120, 'EAT': 180,
         'GET': 240, 'HKT': 480, 'SGT': 480, 'AWST': 480, 'JST': 540, 'KST': 540, 'ACST': 570, 'AEST': 600, 'ACDT': 630, 'AEDT': 660, 'NZST': 720, 'FJT': 720,
         'NZDT': 780, 'FJST': 780, 'TOT': 780, 'WSST': 780, 'ART': -180, 'UYT': -180, 'BRT': -180, 'CLT': -240, 'CLST': -180, 'EDT': -240, 'EST': -300,
         'CDT': -300, 'CST': -360, 'MDT': -360, 'MST': -420, 'PDT': -420, 'PST': -480}
def kickoff(m):
    """'20:10+01:00' when the offset is known, '20:10' when only the local time is, '' when the box gives none."""
    for r in m.get('boxes') or []:
        t = r.get('time') or ''
        hm = re.match(r'\s*(\d{1,2})[:.](\d\d)\b', t)
        if not hm or int(hm.group(1)) > 23: continue
        at = '%02d:%s' % (int(hm.group(1)), hm.group(2))
        u = re.search(r'UTC\s*([+\u2212\u2013-])\s*(\d{1,2})(?::?(\d\d))?', t)
        if u: off = (int(u.group(2)) * 60 + int(u.group(3) or 0)) * (1 if u.group(1) == '+' else -1)
        else:
            z = [w for w in re.findall(r'\b([A-Z]{3,4})\b', t) if w in ZONES]
            if not z: return at
            off = ZONES[z[0]]
        return at + '%s%02d:%02d' % ('+' if off >= 0 else '-', abs(off) // 60, abs(off) % 60)
    return ''

def competition(m):
    if m.get('de_comp') is not None: return next((n for rx, n in DE if re.search(rx, m['de_comp'])), 'Test match')
    t = ' | '.join([m['comp'] or ''] + m['pages'])
    w = m['g'] == 'w'; y = int(m['date'][:4])
    for rx, name in [(r'world cup warm|warm-up', 'World Cup warm-up'), (r"World Cup", "Women's Rugby World Cup" if w else 'Rugby World Cup'), (r'Autumn Nations Cup', 'Autumn Nations Cup'),
                     (r'Nations Championship Finals|\d{4} Nations Championship', 'Nations Championship'), (r'Six Nations', "Women's Six Nations" if w else 'Six Nations'), (r'Five Nations', "Women's Five Nations" if w else 'Five Nations'),
                     (r'Home Nations|Home International', "Women's Home Nations" if w else 'Home Nations'), (r'Tri.?Nations', 'Tri Nations'), (r'WXV', 'WXV'), (r'Pacific Four', 'Pacific Four Series'),
                     (r'Canada Cup', 'Canada Cup'), (r'Nations Cup', 'Nations Cup'), (r'Rugby Championship', 'The Rugby Championship'), (r'FIRA|European Championship|European Cup', 'FIRA / European Championship')]:
        if re.search(rx, t, re.I):
            if name in ('Six Nations', 'Five Nations', 'Home Nations'):  # older lists link every era to one article
                if w: return name
                name = 'Home Nations' if y < 1910 or 1932 <= y <= 1939 else 'Five Nations' if y < 2000 else 'Six Nations'
            if name.endswith('Rugby World Cup') and not re.search(r'\d{4}(?: Men\'s| Women\'s)? Rugby World Cup', t): continue
            return name
    if re.search(r'greatest rivalry', t, re.I): return "Rugby's Greatest Rivalry"
    if re.search(r'end-of-year|autumn', t, re.I): return 'Autumn internationals'
    if re.search(r'June|July|mid-year|summer', t): return 'Summer internationals'
    if re.search(r'tour', t, re.I): return 'Tour'
    if re.search(r'Bledisloe', t): return 'Bledisloe Cup'
    return 'Test match'

def stage(m):
    for r in m['boxes']:
        h = r['head']
        x = re.search(r'bronze final|third[- ]place|quarter-?finals?[ \d]*|semi-?finals?[ \d]*|\bfinal\b|pool [A-F1-6]\b|round \d+|week \d+', h, re.I)
        if x: return x.group(0)[:1].upper() + x.group(0)[1:].lower().replace('pool a', 'pool A')
        x = re.search(r'World Cup (Pool \w|final)$', r['page'], re.I)
        if x: return x.group(1)[:1].upper() + x.group(1)[1:]
    return ''

def resolve(titles):
    """Follows Wikipedia redirects so one player isn't counted as two people."""
    f = os.path.join(wiki.CACHE, 'redirects.json'); memo = json.load(open(f)) if os.path.exists(f) else {}
    todo = [t for t in sorted(set(titles)) if t not in memo or memo[t].startswith('List of')]
    for i in range(0, len(todo), 50):
        q = wiki.call(action='query', titles='|'.join(todo[i:i+50]), redirects='1').get('query', {})
        step = {x['from']: x['to'] for k in ('normalized', 'redirects') for x in q.get(k, [])}
        for t in todo[i:i+50]:
            x = t
            for _ in range(4): x = step.get(x, x)
            memo[t] = x if not x.startswith('List of') else t
        json.dump(memo, open(f, 'w'), ensure_ascii=False)
    return memo

def fold(s): return re.sub(r'[^a-z ]', '', unicodedata.normalize('NFKD', s.lower().replace('-', ' ').replace('’', "'")).encode('ascii', 'ignore').decode()).strip()
def show(key): return re.sub(r'\s*\([^)]*\)$', '', key)
def tryvalue(d): return 3 if d < '1971-09-01' else 4 if d < '1992-07-01' else 5

def main():
    ms, until = build.fill_gaps(build.merge(build.collect()))
    # learn which nation each ground belongs to, to place home sides on pages that don't say
    ground = collections.defaultdict(collections.Counter)
    for m in ms:
        if m['home'] and m['venue']:
            for k in {m['venue'].lower(), m['venue'].split(',')[-1].strip().lower(), m['venue'].split(',')[0].strip().lower()}: ground[k][m['home']] += 1
    def host(m):
        v = m['venue'].lower()
        for k in (v, v.split(',')[-1].strip(), v.split(',')[0].strip()):
            for n, c in ground.get(k, collections.Counter()).most_common(2):
                if n in (m['a'], m['b']) and c >= 2: return n
    paths = {g: build.lineage(ms, g) for g in 'mw'}
    shield = {id(m) for g in 'mw' for m, _, _ in paths[g]}
    venues, comps, pages, src = [], [], [], []
    def ix(lst, v, memo={}):
        d = memo.setdefault(id(lst), {})
        if v not in d: d[v] = len(lst); lst.append(v)
        return d[v]
    links = set()
    for m in ms:
        if id(m) in shield:
            for r in m['boxes']:
                links |= {p['p'] for t in r['teams'] for p in t if p['linked']} | {n for s in r['ev'].values() for k in s.values() for n, l, c in k if l}
    redir = resolve(links)

    rows, fixtures, squads, seen = [], [], {}, collections.defaultdict(collections.Counter)
    chosen = {}
    for m in ms:
        if id(m) not in shield: continue
        home = m['home'] or host(m) or m['a']; away = m['b'] if home == m['a'] else m['a']
        hi, lo = m['hilo'] or (None, None); sc = {m['win']: hi, (away if m['win'] == home else home): lo} if m['win'] != 'D' else {home: hi, away: hi}
        # line-up: prefer the page that marks who came off the bench
        lus = [r for r in m['boxes'] if len(r['teams']) == 2]
        lu = max(lus, key=lambda r: sum(p['on'] for t in r['teams'] for p in t), default=None)
        sides = {}
        if lu:
            for side, t in zip((lu['home'], lu['away']), lu['teams']): sides[side] = t
        # scorers: prefer the page whose points add up to the final score
        best, bestfit = None, -1
        for r in m['boxes']:
            if not any(r['ev'][s][k] for s in '12' for k in r['ev'][s]): continue
            fit = 0; tv = tryvalue(m['date'])
            for s, side in (('1', r['home']), ('2', r['away'])):
                e = {k: sum(c for _, _, c in r['ev'][s][k]) for k in r['ev'][s]}
                for dv in (3, 4):
                    if e['try'] * tv + e['con'] * 2 + e['pen'] * 3 + e['drop'] * dv == sc.get(side): fit += 1; break
            if fit > bestfit: best, bestfit = r, fit
        ev = {}
        if best:
            for s, side in (('1', best['home']), ('2', best['away'])): ev[side] = best['ev'][s]
        chosen[id(m)] = (sides, ev, bestfit)
        for side in (m['a'], m['b']):
            for p in sides.get(side, []):
                if p['linked']: seen[redir.get(p['p'], p['p'])][(m['g'], side)] += 1
            for k in ev.get(side, {}).values():
                for n, l, c in k:
                    if l: seen[redir.get(n, n)][(m['g'], side)] += 1
    main_side = {k: c.most_common(1)[0][0] for k, c in seen.items()}
    full = collections.defaultdict(set); last = collections.defaultdict(set)
    for k, side in main_side.items():
        full[(side, fold(show(k)))].add(k); last[(side, fold(show(k)).split(' ')[-1])].add(k)
    # 'Duncan Jones' and 'Duncan Jones (rugby union)' playing for one side are the same person
    same = {}
    for k, side in main_side.items():
        if '(' not in k:
            twins = [q for q in full[(side, fold(k))] if re.search(r'\(rugby(?: union)?\)$', q)]
            if len(twins) == 1: same[k] = twins[0]
    for k, q in same.items(): full[(main_side[k], fold(k))].discard(k); last[(main_side[k], fold(k).split(' ')[-1])].discard(k)
    for k in list(redir): redir[k] = same.get(redir[k], redir[k])
    pid, players = {}, []
    def player(key, g, side, linked):
        if key not in pid: pid[key] = len(players); players.append([show(key), side, g, key if linked else '', 0])
        return pid[key]
    swapped = 0; loose = collections.Counter(); mid = {}
    for m in ms:
        home = m['home'] or host(m) or m['a']; away = m['b'] if home == m['a'] else m['a']
        g = m['g']; uid = '%s-%s-%s-%s' % (g, m['date'], home, away)
        if m['win'] is None:
            if m['date'] > build.TODAY: fixtures.append([m['date'], g, home, away, ix(venues, m['venue']), ix(comps, competition(m)), kickoff(m)])
            continue
        if m['date'] > build.TODAY: continue
        hi, lo = m['hilo'] or (None, None)
        hs, as_ = (hi, lo) if m['win'] in (home, 'D') else (lo, hi)
        row = [m['date'], g, home, away, hs, as_, 'H' if m['win'] == home else 'A' if m['win'] == away else 'D', ix(venues, m['venue']), ix(comps, competition(m))]
        rows.append(row)
        src.append(sorted([ix(pages, p) for p in m['pages'] if p != 'List of cited additions'], key=lambda i: (pages[i].split(' ')[0] in ('List', 'History'), i))[:3])  # the match's own pages first, then lists
        if id(m) not in shield: continue
        sides, ev, fit = chosen[id(m)]
        if sides:  # guard against pages listing the away side first
            fits = lambda a, b: sum(main_side.get(redir.get(p['p'], p['p'])) == (g, s) for s, q in ((a, b), (b, a)) for p in sides.get(q, []))
            if fits(home, away) > fits(home, home) and fits(home, away) > 16: sides = {home: sides[away], away: sides[home]}; swapped += 1
        extra = {'s': stage(m), 'p': [ix(pages, p) for p in m['pages'] if p.split(' ')[0] != 'List' or len(m['pages']) < 3][:4] or [ix(pages, p) for p in m['pages'][:3]]}
        if not m['hilo']: extra['raw'] = m['raw'] or ''
        for k in ('att', 'ref'):
            v = next((r[k] for r in m['boxes'] if r.get(k) and len(r[k]) < 60), '')
            if v: extra[k] = v
        cite = next((r['cite'] for r in m['boxes'] if r.get('cite')), None)
        if cite: extra['cite'] = cite
        team_rows = {}
        for i, side in enumerate((home, away)):
            out = []; team = sides.get(side, []); marked = any(p['on'] for p in team if p['n'] > 15)
            for p in team:
                key = redir.get(p['p'], p['p']) if p['linked'] else next(iter(full[((g, side), fold(p['p']))]), None) if len(full[((g, side), fold(p['p']))]) == 1 else None
                linked = key is not None
                if key is None: key = '%s|%s%s' % (p['p'], g, side)
                k = player(key, g, side, linked); 
                if not linked: players[k][0] = p['p']
                start = p['n'] <= 15
                # 1 captain, 2 replacement, 4 played, 8 taken off, 16 bench usage not recorded
                f = (1 if p['c'] else 0) | (0 if start else 2) | (4 if start or p['on'] else 0) | (8 if p['off'] and start else 0) | (16 if not start and not marked else 0)
                out.append([k, p['n'], f])
            score_rows = []
            for j, kind in enumerate(('try', 'con', 'pen', 'drop')):
                for n, l, c in ev.get(side, {}).get(kind, []):
                    key = redir.get(n, n) if l else None
                    if key is None:
                        sn = fold(n).split(' ')[-1]; here = [q for q in out if fold(players[q[0]][0]).split(' ')[-1] == sn]
                        if len(here) == 1: k = here[0][0]; key = True
                        elif len(full[((g, side), fold(n))]) == 1: key = next(iter(full[((g, side), fold(n))]))
                        elif not out and ',' not in n and ' ' in n.strip() and len(last[((g, side), sn)]) == 0 and len(n.split()[0]) > 2: key = '%s|%s%s' % (n, g, side); k = player(key, g, side, False); players[k][0] = n; key = True
                    if key is None: loose[n] += 1; score_rows.append([n, j, c]); continue
                    if key is not True: k = player(key, g, side, True)
                    score_rows.append([k, j, c])
                    for q in out:  # anyone who scored was on the field
                        if q[0] == k: q[2] = (q[2] | 4) & ~16
            team_rows[i] = [out, score_rows]
        if any(team_rows[i][0] for i in (0, 1)): extra['l'] = [team_rows[0][0], team_rows[1][0]]
        if any(team_rows[i][1] for i in (0, 1)): extra['e'] = [team_rows[0][1], team_rows[1][1]]; extra['ok'] = int(fit == 2)
        squads[uid] = extra
    teams = {c: NAMES[c] for c in sorted({r[2] for r in rows} | {r[3] for r in rows} | {f[2] for f in fixtures} | {f[3] for f in fixtures})}
    for p in players: p.pop()
    ladies = {}
    for r in build.collect():
        if r['w'] and r.get('pair') and "women's national" in r['page'] and r['page'].startswith('List of'): ladies[r['pair'][0]] = build.TODAY
    ladies['GBR'] = '1990-05-01'
    full = {'m': until, 'w': ladies}
    data = dict(built=build.TODAY, teams=teams, venues=venues, comps=comps, pages=pages, matches=rows, fixtures=fixtures, detail=squads, players=players, full=full, start={g: build.START[g] for g in 'mw'},
                src=src, where=places.where(venues), vwiki=places.titles(venues))
    with open(OUT, 'w', encoding='utf8') as f:
        f.write('/* Compiled from Wikipedia contributors (CC BY-SA 4.0). Rebuild with tools/export.py */\nwindow.SHIELD_DATA=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
    expect = {g: dict(matches=len(paths[g]), reigns=sum(o != n for _, o, n in paths[g]), holder=paths[g][-1][2], path=[[m['date'], n] for m, o, n in paths[g]]) for g in 'mw'}
    if not os.environ.get('SHIELD_OUT'): json.dump(expect, open(os.path.join(wiki.HERE, 'expected.json'), 'w'))
    print('size KB', os.path.getsize(OUT)//1024, 'matches', len(rows), 'fixtures', len(fixtures), 'shield detail', len(squads), 'players', len(players), 'swapped', swapped, 'surname-only scorers', sum(loose.values()))
    print({g: {k: v for k, v in e.items() if k != 'path'} for g, e in expect.items()})
    print(collections.Counter(comps[r[8]] for r in rows if r[1] == 'm').most_common(20)); print('score check passes', sum(x.get('ok', 0) for x in squads.values()), 'of', sum('e' in x for x in squads.values()), '| line-ups', sum('l' in x for x in squads.values()))
if __name__ == '__main__': main()
