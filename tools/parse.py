"""Turns cached Wikipedia pages into match records: results tables, match boxes and line-ups."""
import re, html, datetime as dt
from nations import code, NAMES
MON = {m: i+1 for i, m in enumerate(['january','february','march','april','may','june','july','august','september','october','november','december'])}
MON.update({k[:3]: v for k, v in list(MON.items())}); MON['sept'] = 9

def norm(t):
    """Rewrites the newer '#invoke' template style as the classic one."""
    t = re.sub(r'\{\{\s*#invoke:\s*rugby ?box[^|{}]*\|\s*main', '{{rugbybox', t, flags=re.I)
    return re.sub(r'\{\{\s*#invoke:\s*flag\s*\|\s*', '{{', t, flags=re.I)

def iso(s, year=None):
    s = re.sub(r'<ref.*?(/>|</ref>)|<!--.*?-->', ' ', s or '', flags=re.S)
    m = re.search(r'\{\{\s*(?:start date|dts|date|sort)[^|]*\|([^}]*)', s, re.I)
    if m:
        p = [x.strip() for x in m.group(1).split('|') if '=' not in x]
        if len(p) >= 3 and all(x.isdigit() for x in p[:3]): s = '%s-%02d-%02d' % (p[0], int(p[1]), int(p[2])) if len(p[0]) == 4 else '%s-%02d-%02d' % (p[2], int(p[1]), int(p[0]))
        else: s = ' '.join(p)
    s = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', s).replace('&nbsp;', ' ')
    m = re.search(r'(\d{4})-(\d\d?)-(\d\d?)', s)
    if m: y, mo, d = map(int, m.groups())
    else:
        m = re.search(r'(\d\d?)/(\d\d?)/(\d{4})', s)
        if m: d, mo, y = map(int, m.groups())
        else:
            m = re.search(r'(\d\d?)(?:st|nd|rd|th)?\s+([A-Za-z]+)\.?,?\s*(\d{4})?', s)
            n = re.search(r'([A-Za-z]+)\.?\s+(\d\d?)(?:st|nd|rd|th)?,?\s+(\d{4})', s)
            if m and m.group(2).lower() in MON: d, mo, y = int(m.group(1)), MON[m.group(2).lower()], int(m.group(3) or year or 0)
            elif n and n.group(1).lower() in MON: mo, d, y = MON[n.group(1).lower()], int(n.group(2)), int(n.group(3))
            else: return None
    try: return dt.date(y, mo, d).isoformat()
    except ValueError: return None

def plain(s):
    s = re.sub(r'<ref[^>]*/>|<ref.*?</ref>|<!--.*?-->', '', s or '', flags=re.S)
    s = re.sub(r'\{\{\s*(?:refn|efn|sfn|usurped|cite)[^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*\}\}', '', s, flags=re.I)
    s = re.sub(r'\{\{\s*(?:nowrap|small|nobr)\s*\|([^{}]*)\}\}', r'\1', s, flags=re.I)
    s = re.sub(r'\{\{\s*sort\s*\|[^|{}]*\|((?:[^{}]|\{\{[^{}]*\}\})*)\}\}', r'\1', s, flags=re.I)
    s = re.sub(r'\{\{\s*(?:tooltip|abbr|abbrlink)\s*\|([^|{}]*)\|[^{}]*\}\}', r'\1', s, flags=re.I)
    s = re.sub(r'\{\{[^{}]*\}\}', ' ', s); s = re.sub(r'\{\{[^{}]*\}\}', ' ', s)
    s = re.sub(r'\[\[(?:File|Image):[^\]]*\]\]', '', s)
    s = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', s)
    s = re.sub(r'\[https?:\S+\s*([^\]]*)\]?', '', s)
    s = re.sub(r"<[^>]+>|'''?", ' ', s)
    return re.sub(r'\s+', ' ', html.unescape(s)).strip(' ,')

def score(s):
    """(home, away, raw). Numbers are None for pre-points results such as '1G – 1T'."""
    t = plain(s).replace('−', '–').replace('—', '–').replace('-', '–')
    m = re.search(r'(?<![\dA-Za-z])(\d{1,3})\s*–\s*(\d{1,3})(?![\dA-Za-z])', t)
    if m and not re.search(r'\d\s*[GT]\b', t): return int(m.group(1)), int(m.group(2)), '%s–%s' % m.groups()
    return None, None, t

TOK = re.compile(r'\{\{|\[\[|\}\}|\]\]|\|')
def split_top(s):
    """Splits on pipes that sit outside templates and links."""
    out, d, last = [], 0, 0
    for m in TOK.finditer(s):
        k = m.group(0)
        if k in ('{{', '[['): d += 1
        elif k in ('}}', ']]'): d -= 1
        elif d == 0: out.append(s[last:m.start()]); last = m.end()
    return out + [s[last:]]

BR = re.compile(r'\{\{|\}\}')
def box_spans(t):
    """Positions of every match-box template in a page."""
    for m in re.finditer(r'\{\{\s*(?:rugbybox|rugby ?union ?match|rugby box)[^|{}\n]*(?=\||\n)', t, re.I):
        d = 0
        for b in BR.finditer(t, m.start()):
            d += 1 if b.group(0) == '{{' else -1
            if d == 0: yield m.start(), b.end(); break

def fields(body):
    f = {}
    for part in split_top(body[2:-2])[1:]:
        if '=' in part:
            k, v = part.split('=', 1); f[k.strip().lower()] = v.strip()
    return f

def link(s):
    s = re.sub(r"\(?\s*'*\[\[Captain[^\]]*\]\]'*\s*\)?", '', s)
    m = re.search(r'\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]', s)
    if m and m.group(1).startswith('List of'): return (m.group(2) or '').strip(), False
    if m: return m.group(1).strip().replace('_', ' '), True
    return plain(re.sub(r'\(.*?\)', '', s)), False

def scorers(s):
    """[(player key, linked, count)] from a try/kick field."""
    out = []
    s = re.sub(r'<ref[^>]*/>|<ref.*?</ref>', '', s or '', flags=re.S)
    for part in re.split(r'<br\s*/?>|\n|\*|(?<=\))\s*,\s*(?=\[\[)', s, flags=re.I):
        if not part.strip() or re.search(r'penalty try', part, re.I): continue
        name, linked = link(part)
        rest = part[part.find(']]')+2:] if linked else part
        m = re.search(r'\((\d+)\s*(?:/\s*\d+)?\)', rest)
        if not linked: name = re.sub(r"\d+'?.*$|\(.*", '', name).strip()
        if len(name) < 3 or not re.search('[A-Za-z]', name): continue
        n = int(m.group(1)) if m else 1
        if n: out.append((name, linked, n))
    return out

ROW = re.compile(r"^\|\s*(?:[^|\n]*\|(?!\|))?\s*([A-Za-z0-9/]{1,3}|)\s*\|\|\s*(?:align=\"?\w+\"?\s*\|)?\s*(?:''')?\s*(\d{1,2})\s*\.?\s*(?:''')?\s*\|\|\s*(.+)$", re.M)
ROW2 = re.compile(r"^\|\s*(?:''')?(\d{1,2})(?:''')?\s*\|\|\s*(.+)$", re.M)
ON = re.compile(r'\{\{\s*(?:subon|sub on|blood ?bin|bloodsubon|replacement on)', re.I)
def lineups(t):
    """List of teams in page order: [{jersey, player, linked, captain, came_on}]"""
    teams, cur, seen = [], [], set()
    rows = [(m.start(), m.group(1), int(m.group(2)), m.group(3)) for m in ROW.finditer(t)]
    if len(rows) < 15: rows = [(m.start(), '', int(m.group(1)), m.group(2)) for m in ROW2.finditer(t)]
    for _, pos, n, rest in rows:
        if not 1 <= n <= 26: continue
        name, linked = link(rest.split('||')[0])
        if not name or len(name) < 3 or not re.search('[A-Za-z]{2}', name): continue
        if n in seen:
            teams.append(cur); cur, seen = [], set()
        seen.add(n)
        cur.append(dict(n=n, pos=pos, p=name, linked=linked,
                        c=bool(re.search(r"\(\[\[Captain[^\]]*\]\]\)|\(\s*'*c'*\s*\)|\{\{\s*captain|\(capt", rest, re.I)), on=bool(ON.search(rest)),
                        off=bool(re.search(r'\{\{\s*suboff', rest, re.I))))
    if cur: teams.append(cur)
    return [x for x in teams if len([p for p in x if p['n'] <= 15]) >= 14]

def lineup_field(s):
    """Reads '15.[[Serge Blanco]], 14.[[Patrick Esteve]] ... replacements: 16.[[X]]'."""
    s = re.sub(r'<ref[^>]*/>|<ref.*?</ref>|<!--.*?-->', '', s or '', flags=re.S)
    cut = re.search(r"replacements?|substitut\w*|reserves?|bench", s, re.I)
    start, bench = (s[:cut.start()], s[cut.end():]) if cut else (s, '')
    bench = re.split(r'coach|unused', bench, flags=re.I)[0]; start = re.split(r'coach', start, flags=re.I)[0]
    out = []
    for part, sub in ((start, False), (bench, True)):
        got = re.findall(r"(?<!\d)(\d{1,2})\s*[.)]?\s*(\[\[[^\]]+\]\]|[A-Z][^,;\d\[\]()–]{3,40})([^,;\[]*)", part)
        for n, who, rest in got:
            name, linked = link(who)
            if 1 <= int(n) <= 26 and len(name) > 2: out.append(dict(n=int(n), pos='', p=name, linked=linked, c=bool(re.search(r'cap|\(c\)', rest, re.I)), on=False, off=False, sub=sub))
        if sub and 0 < len(got) <= 5:  # these pages name only the replacements who were used
            for p in out:
                if p['sub']: p['on'] = True
    return out if 14 <= len([p for p in out if not p['sub']]) <= 16 else None

def boxes(t, page):
    spans = list(box_spans(t))
    ym = re.search(r'\b(1[89]\d\d|20\d\d)\b', page)
    for i, (a, b) in enumerate(spans):
        f = fields(t[a:b])
        h, w = f.get('home') or f.get('team1'), f.get('away') or f.get('team2')
        H, A = code(h), code(w)
        d = iso(f.get('date', ''), ym and ym.group(1))
        if not (H and A and d): continue
        women = bool(re.search(r'\{\{\s*ruw', (h or '') + (w or ''), re.I)) or "women" in page.lower() or 'WXV' in page
        hs, as_, raw = score(f.get('score', ''))
        end = spans[i+1][0] if i+1 < len(spans) else len(t)
        chunk = t[b:end]; cut = re.search(r'^==', chunk, re.M); chunk = chunk[:cut.start()] if cut else chunk
        heads = re.findall(r'^={2,5}\s*(.*?)\s*={2,5}\s*$', t[:a], re.M)
        yield dict(date=d, home=H, away=A, hs=hs, as_=as_, raw=raw, win=None, venue=plain(f.get('stadium', '')), att=plain(f.get('attendance', '')), time=f.get('time', ''),
                   ref=plain(f.get('referee', '')), page=page, kind='box', w=women, teams=lineups(chunk) or [x for x in (lineup_field(f.get('lineup1')), lineup_field(f.get('lineup2'))) if x], head=plain(heads[-1]) if heads else '',
                   ev={s: {k: scorers(f.get(k+s, '')) for k in ('try','con','pen','drop')} for s in '12'})

# ---- results tables ----
def tables(t):
    out, stack = [], []
    for m in re.finditer(r'^[ :]*\{\||^\s*\|\}(?!\})', t, re.M):
        if '{|' in m.group(0): stack.append(m.start())
        elif stack: a = stack.pop(); out.append((a, t[a:m.end()]))
    return sorted(out)

class Row(list): style = ''

def grid(tb):
    """Rows of cell text with rowspans and colspans filled in."""
    rows = re.split(r'^\s*\|-.*$', tb, flags=re.M)
    styles = [''] + re.findall(r'^\s*\|-(.*)$', tb, flags=re.M)
    grid, carry = [], {}
    for r, style in list(zip(rows, styles))[0 if '\n!' in rows[0] or '\n|' in rows[0] else 1:]:
        cells, cur = [], None
        body = r.split('\n')
        if r is rows[0]: body = body[1:]
        for line in body:
            s = line.strip()
            if s.startswith('|+') or s.startswith('|}') : cur = None; continue
            if s[:1] in '|!' and s:
                parts = re.split(r'\|\||!!', s[1:]) if s[0] == '!' else re.split(r'\|\|', s[1:])
                for p in parts: cells.append([p, s[0] == '!'])
            elif cells: cells[-1][0] += '\n' + line
        if not cells: continue
        row, col, k = [], 0, 0
        while k < len(cells) or col in carry:
            if col in carry:
                v, left = carry[col]; row.append(v)
                if left <= 1: del carry[col]
                else: carry[col] = (v, left - 1)
                col += 1; continue
            c, hd = cells[k]; k += 1
            sp = split_top(c); attr = sp[0] if len(sp) > 1 and '[[' not in sp[0] and '{{' not in sp[0] else ''
            val = '|'.join(sp[1:]) if attr else c
            rs = int((re.search(r'rowspan\s*=\s*"?\s*(\d+)', attr) or [0, 1])[1]); cs = int((re.search(r'colspan\s*=\s*"?\s*(\d+)', attr) or [0, 1])[1])
            for _ in range(cs):
                row.append((val, hd))
                if rs > 1: carry[col] = ((val, hd), rs - 1)
                col += 1
        grid.append(Row(row)); grid[-1].style = style.lower()
    return grid

def shade(style):
    if re.search(r'cfc|ccffcc|ddffdd|bbf3bb|lightgreen|90ee90|d0f0c0', style): return 'W'
    if re.search(r'fbb|ffe4e1|fdd|ffbbbb|mistyrose|ffcccc|ffbbbb', style): return 'L'
    if re.search(r'ffb\b|dcdcdc|lightgrey|lightgray|ffffdd|ffffcc|eeeeee', style): return 'D'

def rows(t, page):
    """Match records from any table that has a date and a result."""
    pair = re.match(r'History of rugby union matches between (?:the )?(.+) and (?:the )?(.+)$', page)
    A = B = None
    if pair: A, B = code(pair.group(1)), code(pair.group(2))
    own = re.match(r"List of (.+?)(?: women's)?(?: national)? rugby union", page)
    own = code(own.group(1)) if own else None
    if pair and not (A and B): return
    tour = re.match(r"\d{4}(?:[–-]\d+)? (.+?)(?: national)? rugby union tour", page)
    if tour and not own: own = code(tour.group(1))
    if not pair and not own: return
    women = "women" in page
    for at, tb in tables(t):
        g = grid(tb); cols = None
        ym = re.findall(r'^==+[^=\n]*?\b(1[89]\d\d|20\d\d)\b(?!s|–|-|\s*to)[^=\n]*==+', t[:at], re.M)
        year = ym[-1] if ym else None
        hd = re.findall(r'^={2,5}\s*(.*?)\s*={2,5}\s*$', t[:at], re.M); hd = plain(hd[-1]) if hd else ''
        if pair and re.search(r'\bXV\b|non-?test|unofficial|uncapped|not? cap|other (?:results|matches)|\bA\b|wartime|victory', hd, re.I): continue
        for r in g:
            txt = [plain(c[0]).lower() for c in r]
            if any(x in ('date', 'dates') for x in txt) and sum(c[1] for c in r) >= 3:
                cols = {}
                for i, x in enumerate(txt):
                    x = re.sub(r'[^a-z ]', '', x).strip()
                    key = {'date':'date','dates':'date','venue':'venue','stadium':'venue','city':'city','score':'score','winner':'win','victor':'win','winners':'win','competition':'comp','status':'comp','tournament':'comp','series':'comp','tour':'comp','comments':'note','opponent':'opp','opposition':'opp','opposing teams':'opp','opposing team':'opp','f':'f','for':'f','pf':'f','a':'a','against':'a','pa':'a','event':'comp','home team':'home','away team':'away','home':'sh','away':'sa','attendance':'att','result':'res','captain':'cap'}.get(x)
                    if key == 'score' and 'score' in cols: key = 'score2'
                    if key and key not in cols: cols[key] = i
                continue
            if not cols: continue
            get = lambda k: r[cols[k]][0] if k in cols and cols[k] < len(r) else ''
            d = iso(get('date'), year)
            if not d: continue
            rec = dict(date=d, venue=plain(get('venue')), comp=plain(get('comp')), att=plain(get('att')), page=page, kind='table', w=women, hi=None, lo=None, win=None, teams=[], ev={}, ref='', head=hd, raw='')
            if rec['venue'] and get('city'): 
                c = plain(get('city')); rec['venue'] += ', ' + c if c and c not in rec['venue'] else ''
            win = get('win'); wc = code(win); drawn = bool(re.search(r'draw|tied|tie\b', plain(win), re.I))
            if pair:
                hs, as_, raw = score(get('score'))
                rec.update(home=None, pair=(A, B), hi=None, lo=None, raw=raw)
                if hs is not None: rec.update(hi=max(hs, as_), lo=min(hs, as_))
                if wc in (A, B): rec['win'] = wc
                elif drawn or (hs is not None and hs == as_): rec['win'] = 'D'
                else: continue
            elif 'home' in cols:
                H, W = code(get('home')), code(get('away'))
                if not (H and W): continue
                hs, as_, raw = score(get('score'))
                rec.update(home=H, pair=(H, W), raw=raw, win='D' if drawn else wc)
                if hs is not None:
                    rec.update(hi=max(hs, as_), lo=min(hs, as_)); rec['win'] = rec['win'] or (H if hs > as_ else W if as_ > hs else 'D')
                if not rec['win']: continue
            else:
                O = code(get('opp'))
                if not O or O == own: continue
                if tour and not re.search(r'\btest\b|international|championship|cup', plain(get('comp')), re.I): continue
                if 'sh' in cols:
                    x, y = plain(get('sh')), plain(get('sa'))
                    if not (x.isdigit() and y.isdigit()): rec.update(home=None, pair=(own, O)); yield rec; continue
                    x, y = int(x), int(y)
                    rec.update(home=None, pair=(own, O), hi=max(x, y), lo=min(x, y), raw='%d–%d' % (x, y), win='D' if x == y else wc)
                elif 'score' in cols and 'f' not in cols:
                    f_, a_ = get('score'), get('score2')
                    n = [plain(f_), plain(r[cols['score']+1][0]) if cols['score']+1 < len(r) else '']
                    hs, as_, raw = score(f_)
                    if hs is None and n[0].isdigit() and n[1].isdigit(): hs, as_, raw = int(n[0]), int(n[1]), n[0] + '–' + n[1]
                    if hs is None: continue
                    w = wc or ('D' if hs == as_ else None)
                    if not w:
                        w = {'W': own, 'L': O, 'D': 'D'}.get(shade(r.style))
                        if not w and women: w = own if hs > as_ else O
                        if not w: continue
                    rec.update(home=None, pair=(own, O), hi=max(hs, as_), lo=min(hs, as_), raw=raw, win=w)
                else:
                    f_, a_ = plain(get('f')), plain(get('a'))
                    num = f_.isdigit() and a_.isdigit()
                    rec.update(home=None, pair=(own, O), raw=f_ + '–' + a_, hi=max(int(f_), int(a_)) if num else None, lo=min(int(f_), int(a_)) if num else None)
                    w = wc or ('D' if drawn else None)
                    if num:
                        s = own if int(f_) > int(a_) else O if int(a_) > int(f_) else 'D'
                        w = s if s != 'D' or not w else w
                    if not w: rec['win'] = None; rec['unsure'] = True
                    else: rec['win'] = w
            yield rec
