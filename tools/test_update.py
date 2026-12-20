"""Feeds the updater deliberately bad data and checks that it refuses to publish it. Run: python3 tools/test_update.py"""
import copy, json, sys, update
old, was = update.load(), json.load(open(update.EXPECT)); last = max(r[0] for r in old['matches']); today = '2027-02-06'; bad = 0
def case(name, want, change):
    global bad
    new, now = copy.deepcopy(old), copy.deepcopy(was); change(new, now); p = update.problems(old, new, was, now, today); good = bool(p) == want
    bad += not good; print('ok   ' if good else 'FAIL ', name, '->', p[0][:110] if p else 'accepted')
def result(d, n, holder='ENG', date='2027-02-05', hs=17, as_=20):
    d['matches'].append([date, 'm', 'IRE', 'ENG', hs, as_, 'A', 0, 0]); n['m']['path'].append([date, holder]); n['m']['holder'] = holder
def edit_path(i, v): return lambda d, n: n['m']['path'].__setitem__(i, [n['m']['path'][i][0], v])
case('nothing changed', False, lambda d, n: None)
case('England beat Ireland', False, result)
case('two new results at once', False, lambda d, n: (result(d, n), result(d, n, 'FRA', '2027-02-06')))
case('an old score corrected, same winner', False, lambda d, n: d['matches'][5000].__setitem__(4, 99))
case('an old holder changed', True, edit_path(300, 'XXX'))
case('an old shield match deleted', True, lambda d, n: n['m']['path'].pop(300))
case('an old shield match added', True, lambda d, n: n['m']['path'].insert(300, ['1969-01-01', 'WAL']))
case('a women\'s result changed', True, lambda d, n: n['w']['path'].__setitem__(50, [n['w']['path'][50][0], 'XXX']))
case('a page blanked, losing 500 matches', True, lambda d, n: d.__setitem__('matches', d['matches'][500:]))
case('half the players gone', True, lambda d, n: d.__setitem__('players', d['players'][::2]))
case('line-ups gone', True, lambda d, n: [x.pop('l', None) for x in d['detail'].values()])
case('a joke score of 999', True, lambda d, n: result(d, n, hs=0, as_=999))
case('a result from next year', True, lambda d, n: result(d, n, date='2028-01-01'))
print('holder change noticed', update.moved(was, dict(was, m=dict(was['m'], holder='ENG', path=was['m']['path'] + [['2027-02-05', 'ENG']])))); sys.exit(bad)
