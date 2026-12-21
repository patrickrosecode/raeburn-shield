"""Draws the world map for the site from Natural Earth's land shapes (public domain).

Run once, or to change the map:  python3 tools/world.py ne_50m_land.geojson
The file comes from https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
It writes site/world.js: the land as one SVG path in the Equal Earth projection, and the
numbers the site needs to put grounds on the same map (see place() in site/app.js).
"""
import json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'site', 'world.js')
A1, A2, A3, A4 = 1.340264, -0.081106, 0.000893, 0.003796
WIDTH, NORTH, SOUTH = 1000, 78, -57          # Antarctica and the far Arctic are left off
K = WIDTH / 2 / 2.70663                      # Equal Earth is 2 x 2.70663 units wide


def project(lon, lat):
    t = math.asin(math.sqrt(3) / 2 * math.sin(math.radians(lat)))
    t2, t6 = t * t, t ** 6
    x = 2 * math.sqrt(3) * math.radians(lon) * math.cos(t) / (3 * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)))
    y = t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2))
    return x, y


TOP = project(0, NORTH)[1]
HEIGHT = round(K * (TOP - project(0, SOUTH)[1]), 1)


def svg(lon, lat):
    x, y = project(lon, lat)
    return WIDTH / 2 + K * x, K * (TOP - y)


def simplify(pts, tol):  # Douglas-Peucker
    if len(pts) < 3: return pts
    keep, stack = [0, len(pts) - 1], [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop(); (ax, ay), (bx, by) = pts[a], pts[b]; dx, dy = bx - ax, by - ay; n = math.hypot(dx, dy) or 1e-9
        far, at = 0, None
        for i in range(a + 1, b):
            d = abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / n
            if d > far: far, at = d, i
        if at is not None and far > tol: keep.append(at); stack += [(a, at), (at, b)]
    return [pts[i] for i in sorted(keep)]


def area(pts): return abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))) / 2


def main(src):
    rings = []
    for f in json.load(open(src, encoding='utf8'))['features']:
        g = f['geometry']
        for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
            ring = poly[0]
            if max(p[1] for p in ring) < SOUTH: continue
            p = [svg(*q) for q in ring]  # a ring starts and ends on one point: split it at the point farthest from there
            far = max(range(len(p)), key=lambda i: math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]))
            pts = simplify(p[:far + 1], 0.18)[:-1] + simplify(p[far:], 0.18)
            if len(pts) >= 4 and area(pts) > 0.25: rings.append(pts)
    def rel(r):  # whole tenths, written as steps from the point before, which is far shorter
        q = [(round(x * 10), round(y * 10)) for x, y in r]; q = [p for i, p in enumerate(q) if not i or p != q[i - 1]]
        def num(v):  # tenths to text: 5 -> ' .5', -12 -> '-1.2' (a minus sign needs no space before it)
            s = ('%g' % (abs(v) / 10)).lstrip('0') or '0'
            return ('-' if v < 0 else ' ') + s
        steps = ''.join(num(b[0] - a[0]) + num(b[1] - a[1]) for a, b in zip(q, q[1:]))
        return 'M%g %g' % (q[0][0] / 10, q[0][1] / 10) + 'l' + steps.lstrip() + 'z'
    d = ''.join(rel(r) for r in rings)
    with open(OUT, 'w') as out:
        out.write('/* World map from Natural Earth (public domain), drawn by tools/world.py */\n')
        out.write('window.ShieldWorld=' + json.dumps(dict(w=WIDTH, h=HEIGHT, k=round(K, 4), top=round(TOP, 6), land=d), separators=(',', ':')) + ';\n')
    print('%d shapes, %d points, %.0f KB' % (len(rings), sum(len(r) for r in rings), os.path.getsize(OUT) / 1024))


if __name__ == '__main__':
    main(sys.argv[1])
