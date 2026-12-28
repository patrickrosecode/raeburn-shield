"""Brings the site up to date. Fetches the Wikipedia pages edited since last time, rebuilds site/data.js, and
puts the old data back if anything looks wrong.

    python3 tools/update.py             normal run
    python3 tools/update.py --accept    publish even though a safety check objects (after looking into why)
"""
import datetime as dt, json, os, shutil, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import wiki
DATA, EXPECT = os.path.join(HERE, '..', 'site', 'data.js'), os.path.join(HERE, 'expected.json')
TITLES, PENDING = os.path.join(wiki.CACHE, 'titles.json'), os.path.join(wiki.CACHE, 'pending.json')
SETTLED = 14   # days after which a shield result should never change by itself
TWICE = 40     # minutes a new holder must stay on Wikipedia before we believe it (vandalism is usually undone faster)

def load(f=DATA):
    s = open(f, encoding='utf8').read(); return json.loads(s[s.index('SHIELD_DATA=') + 12:].rstrip().rstrip(';'))

def problems(old, new, was, now, today):
    """Reasons not to publish, in plain English. was/now = the two versions of expected.json."""
    out = []; line = (dt.date.fromisoformat(today) - dt.timedelta(days=SETTLED)).isoformat()
    for g, name in (('m', "men's"), ('w', "women's")):
        a, b = ([tuple(x) for x in p[g]['path'] if x[0] < line] for p in (was, now))
        b = [x for x in b if not was[g]['path'] or x[0] <= max(was[g]['path'][-1][0], line)]
        if a != b:
            i = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), min(len(a), len(b)))
            # new results are fine after a long gap between updates; a change to what we already had is not
            if i < len(a): out.append("the %s shield's history changed at %s: it said %s and now says %s" % (name, a[i][0], a[i], b[i] if i < len(b) else 'nothing'))
    for key, label, slack in (('matches', 'matches', 10), ('players', 'players', 40), ('detail', 'shield match pages', 2)):
        if len(new[key]) < len(old[key]) - slack: out.append('%s fell from %d to %d' % (label, len(old[key]), len(new[key])))
    lineups = [sum('l' in x for x in d['detail'].values()) for d in (old, new)]
    if lineups[1] < lineups[0] - 5: out.append('line-ups fell from %d to %d' % tuple(lineups))
    had = {tuple(r[:4]) for r in old['matches']}
    for r in new['matches']:
        if tuple(r[:4]) in had: continue
        if r[0] > today: out.append('a result from the future: %s' % r[:7])
        elif r[4] is not None and max(r[4], r[5]) > 160: out.append('an unlikely score: %s' % r[:7])
    return out

def same(old, new): return all(old[k] == new[k] for k in ('teams', 'matches', 'fixtures', 'detail', 'players'))

def moved(was, now):  # reigns that started since the published version
    return {g: now[g]['path'][-1] for g in 'mw' if now[g]['holder'] != was[g]['holder']}

def tell(**k):  # for GitHub Actions
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as f: f.writelines('%s=%s\n' % x for x in k.items())

def main():
    began, today = time.time(), os.environ.get('TODAY') or dt.date.today().isoformat()
    tell(changed='false')
    old, was = load(), json.load(open(EXPECT))
    for f in (DATA, EXPECT): shutil.copy(f, f + '.before')
    def stop(why, code):
        for f in (DATA, EXPECT): shutil.move(f + '.before', f)
        print(why, '(%d seconds)' % (time.time() - began)); sys.exit(code)
    try:
        # 1. once a day look for new pages (a new tour, the next Six Nations); every time, look for edits to the ones we use
        if not os.path.exists(TITLES) or time.time() - os.path.getmtime(TITLES) > 20 * 3600:
            subprocess.run([sys.executable, os.path.join(HERE, 'titles.py')], check=True, env=dict(os.environ, WIKI_FRESH='1'), stdout=subprocess.DEVNULL)
        fresh = 0
        for lang, titles in (('en', json.load(open(TITLES))), ('de', json.load(open(os.path.join(HERE, 'titles_de.json'))))):
            wiki.use(lang); edited = wiki.changed(titles); wiki.pages(edited, refresh=True); fresh += len(edited)
            print(lang, len(titles), 'pages,', len(edited), 'new or edited', edited[:6])
        wiki.use('en')
        if fresh and os.path.exists(os.path.join(HERE, '.parsed.pickle')): os.remove(os.path.join(HERE, '.parsed.pickle'))
        # 2. rebuild and check
        subprocess.run([sys.executable, os.path.join(HERE, 'export.py')], check=True, stdout=subprocess.DEVNULL)
        try: subprocess.run([sys.executable, os.path.join(HERE, 'places.py')], check=True, timeout=900, stdout=subprocess.DEVNULL)  # places any new grounds on the map
        except Exception as e: print('Grounds not looked up this time (the map keeps what it had):', e)
        try: subprocess.run([sys.executable, os.path.join(HERE, 'special.py')], check=True, timeout=600, stdout=subprocess.DEVNULL)  # the holders' defeats by the Lions, the Barbarians and clubs
        except Exception as e: print('Beaten-but-kept-it list not refreshed (the site keeps what it had):', e)
        new, now = load(), json.load(open(EXPECT))
        bad = problems(old, new, was, now, today)
        if bad and '--accept' not in sys.argv: stop('NOT PUBLISHED. The site still shows the last good data.\n - ' + '\n - '.join(bad), 1)
        t = subprocess.run(['node', os.path.join(HERE, 'test_engine.js')], capture_output=True, text=True)
        if t.returncode: stop('NOT PUBLISHED. These checks failed:\n' + '\n'.join(l for l in (t.stdout + t.stderr).splitlines() if not l.startswith('ok')), 1)
    except subprocess.CalledProcessError as e: stop('NOT PUBLISHED. A step failed: %s' % e, 1)
    except SystemExit: raise
    except BaseException as e: stop('NOT PUBLISHED. %s: %s' % (type(e).__name__, e), 1)
    # 3. a new holder has to still be there on a second look
    new_holder = moved(was, now)
    if new_holder and '--accept' not in sys.argv:
        seen = json.load(open(PENDING)) if os.path.exists(PENDING) else {}
        if seen.get('what') != json.loads(json.dumps(new_holder)): json.dump({'what': new_holder, 'at': time.time()}, open(PENDING, 'w')); stop('New holder %s. Waiting for a second look before publishing.' % new_holder, 0)
        if time.time() - seen['at'] < TWICE * 60: stop('New holder %s. Still waiting for a second look.' % new_holder, 0)
    if os.path.exists(PENDING): os.remove(PENDING)
    age = (dt.date.fromisoformat(today) - dt.date.fromisoformat(old['built'])).days
    if same(old, new) and age < 25: stop('Nothing new.', 0)
    for f in (DATA, EXPECT): os.remove(f + '.before')
    f = subprocess.run(['node', os.path.join(HERE, 'feeds.js')], capture_output=True, text=True)  # calendar, alerts feed and the holder box
    if f.returncode: print('Calendar and feeds not rewritten:', (f.stdout + f.stderr)[-400:])
    try:  # the picture shown when someone shares a link: today's holders, taken again only when a shield changes hands
        f = subprocess.run(['node', os.path.join(HERE, 'preview.js')], capture_output=True, text=True, timeout=150); print((f.stdout + f.stderr).strip()[-300:])
    except Exception as e: print('Link-preview picture not redrawn (the site keeps the old one):', e)
    had = {tuple(r[:7]) for r in old['matches']}; added = [r[:7] for r in new['matches'] if tuple(r[:7]) not in had]
    what = '%d new or corrected results' % len(added) if added else 'Fixtures and line-ups'
    tell(changed='true', what=what + (', new holder' if new_holder else ''))
    print('READY TO PUBLISH:', what, added[:8], 'holders', {g: now[g]['holder'] for g in 'mw'}, '(%d seconds)' % (time.time() - began))

if __name__ == '__main__': main()
