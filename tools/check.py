"""Cross-check only: compares our computed history with the official list and Wikipedia's title changes. Nothing from here is written to the site."""
import json, re, sys, build, parse, wiki
A = {'SAF':'RSA','JAP':'JPN','TON':'TGA','ROM':'ROU'}
def official(f):
    s = open(f, encoding='utf8', errors='replace').read()
    b = [b for b in re.findall(r'<script\b[^>]*>(.*?)</script>', s, re.S) if 'var P={' in b][0]
    P, _ = json.JSONDecoder().raw_decode(b[b.index('var P=')+6:]); return P

if __name__ == '__main__':
    ms = build.merge(build.collect())
    P = official(sys.argv[1]); g = sys.argv[2] if len(sys.argv) > 2 else 'm'
    off = [(m[0], tuple(sorted((A.get(m[1], m[1]), A.get(m[2], m[2])))), max(m[3], m[4]), min(m[3], m[4]), A.get(P['R'][m[7]]['cd'], P['R'][m[7]]['cd'])) for m in P['M']]
    mine = [(m['date'], (m['a'], m['b']), (m['hilo'] or (None, None))[0], (m['hilo'] or (None, None))[1], new, m) for m, old, new in build.lineage(ms, g)]
    O = {(x[0], x[1]): x for x in off}; M = {(x[0], x[1]): x for x in mine}
    print('official', len(off), 'ours', len(mine), 'same match+date', len(set(O) & set(M)))
    for k in sorted(set(O) - set(M))[:60]: print('official only', O[k])
    for k in sorted(set(M) - set(O))[:60]: print('ours only    ', M[k][:5], M[k][5]['raw'], M[k][5]['dates'], M[k][5]['wins'], [p[:60] for p in M[k][5]['pages']][:3])
    n = 0
    for k in sorted(set(O) & set(M)):
        o, m = O[k], M[k]
        if o[4] != m[4]: print('HOLDER differs', o, m[:5], m[5]['raw'], m[5]['wins'])
        elif m[2] is not None and o[2:4] != m[2:4]:
            n += 1
            if k[0] > '1893': print('score differs', o, m[2:4], m[5]['scores'])
    print('score differences', n)
