"""Reads German Wikipedia's per-nation Test lists. They cover sides the English lists miss, such as Fiji, Tonga and Samoa.

Only used to fill gaps: where English pages already hold a pair's full record, these rows are just compared with it."""
import json, os, re
import wiki, parse
from nations import NAMES, ALIAS
LIST = os.path.join(wiki.HERE, 'titles_de.json')
OWN = {'Hongkonger': 'HKG', 'der Vereinigten Staaten': 'USA', 'Schweizer': 'SUI', 'argentinischen': 'ARG', 'australischen': 'AUS', 'belgischen': 'BEL', 'brasilianischen': 'BRA', 'chilenischen': 'CHI', 'deutschen': 'GER',
       'englischen': 'ENG', 'fidschianischen': 'FIJ', 'französischen': 'FRA', 'georgischen': 'GEO', 'irischen': 'IRE', 'italienischen': 'ITA', 'ivorischen': 'CIV', 'japanischen': 'JPN', 'kanadischen': 'CAN', 'kenianischen': 'KEN',
       'mexikanischen': 'MEX', 'namibischen': 'NAM', 'neuseeländischen': 'NZL', 'niederländischen': 'NED', 'paraguayischen': 'PAR', 'portugiesischen': 'POR', 'rumänischen': 'ROU', 'samoanischen': 'SAM', 'schottischen': 'SCO',
       'simbabwischen': 'ZIM', 'spanischen': 'ESP', 'südafrikanischen': 'RSA', 'südkoreanischen': 'KOR', 'taiwanischen': 'TPE', 'tongaischen': 'TGA', 'uruguayischen': 'URU', 'walisischen': 'WAL', 'österreichischen': 'AUT'}
CODE = {'DEU': 'GER', 'FRG': 'GER', 'CSK': 'TCH', 'TWN': 'TPE', 'SGP': 'SIN', 'MYS': 'MAS', 'LKA': 'SRI', 'MDA': 'MDA', 'MDG': 'MAD', 'PHL': 'PHI', 'VAE': 'UAE', 'ARB': 'AGU', 'URY': 'URU', 'CYM': 'CAY', 'RHO': 'ZIM', 'SUN': 'URS', 'CHE': 'SUI', 'DNK': 'DEN', 'NLD': 'NED', 'PRT': 'POR', 'CHL': 'CHI', 'PRY': 'PAR', 'CN-HK': 'HKG', 'SWA': 'NAM', 'ZMB': 'ZAM'}
NOT = {'BL', 'BIL', 'PI'}
OTHER = re.compile(r'\bXV\b|\bA\b|\bB\b|U-?\d\d|Amateur|Universit|Junior|Māori|Maori|Emerging|Saxons|Jaguar|Auswahl|Ziel=|#|District|Gazelle|South\b|Army|Select|Frauen|7er|Siebener', re.I)

def opponent(s):
    s = re.sub(r'<[^>]+>|\'\'+', '', s).strip()
    m = re.match(r'\{\{([A-Z]{2,3}(?:-HK)?)(?:-\d{4})?(rugby)?((?:\|[^{}]*)?)\}\}\s*(.*)$', s, re.S)
    if not m or m.group(1) in NOT or OTHER.search(m.group(3) + ' ' + m.group(4)): return None
    if not m.group(2) and 'Rugby-Union-Nationalmannschaft' not in m.group(3): return None
    c = CODE.get(m.group(1), ALIAS.get(m.group(1), m.group(1)))
    return c if c in NAMES else None

def rows():
    """(records, {nation: date of the last result its list holds})"""
    out, until, odd = [], {}, {}
    for t in json.load(open(LIST)):
        own = next(c for k, c in OWN.items() if k in t)
        for row in re.split(r'\n\|-', open(wiki.path(t), encoding='utf8').read()):
            d = re.search(r'\b(\d\d?)\.(\d\d?)\.(\d{4})\b', row)
            if not d: continue
            cols = re.split(r'\|\||\n\|', re.sub(r'<ref[^>]*/>|<ref.*?</ref>', '', row, flags=re.S))
            k = next(i for i, q in enumerate(cols) if d.group(0) in q)
            if len(cols) <= k + 4: continue
            raw = parse.plain(re.sub(r'^.*?"\s*\|', '', cols[k+1])); s = re.match(r'(\d{1,3})\s*:\s*(\d{1,3})(?!\s*[GTD])', raw)
            shade = re.search(r'#([0-9A-Fa-f]{6})', row.split('\n')[0]); shade = shade and shade.group(1).upper()
            res = {'CCFFCC': 'W', 'FFCCCC': 'L', 'FFFFCC': 'D'}.get(shade)
            if not res or not re.search(r'\d', raw): continue
            date = '%s-%02d-%02d' % (d.group(3), int(d.group(2)), int(d.group(1)))
            until[own] = max(until.get(own, ''), date)
            o = opponent(cols[k+2])
            if not o or o == own:
                if re.match(r'\{\{[A-Z]{2,3}rugby\}\}$', cols[k+2].strip()): odd[cols[k+2].strip()] = odd.get(cols[k+2].strip(), 0) + 1
                continue
            f, a = (int(s.group(1)), int(s.group(2))) if s else (None, None)
            if s and res != 'D' and (f > a) != (res == 'W') and f != a: res = 'W' if f > a else 'L'  # a score outranks a row colour
            ha = parse.plain(cols[k+3]).strip()
            out.append(dict(own=own, opp=o, date=date, f=f, a=a, raw=raw, win=own if res == 'W' else o if res == 'L' else 'D', home=own if ha == 'H' else o if ha == 'A' else None, venue=parse.plain(cols[k+4]), comp=parse.plain(cols[k+5]) if len(cols) > k + 5 else '', page='de:' + t))
    return out, until, odd

if __name__ == '__main__':
    r, u, odd = rows(); print(len(r), 'rows', u); print('unknown sides', sorted(odd.items(), key=lambda x: -x[1]))
