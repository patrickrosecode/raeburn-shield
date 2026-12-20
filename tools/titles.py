"""Works out which Wikipedia pages hold Test results, and downloads them."""
import datetime, json, os, re, wiki
Y = range
N = datetime.date.today().year
t = []
t += ['List of %s' % x for x in ['Argentina national rugby union team test match results','Australia national rugby union team test match results','Canada national rugby union team test matches','Japan national rugby union test matches','South Africa rugby union test matches','New Zealand rugby union test matches','Wales national rugby union team results','United States national rugby union team test match results',"women's international rugby union test matches"]]
t += ['List of England national rugby union team results ' + d for d in ['1871–1879','1880–1889','1890–1899','1900–1909','1910–1914','1920–1929','1930–1939','1947–1949','1950–1959','1960–1969','1970–1979','1980–1989','1990–1999','2000–2009','2010–2019','2020–2029']]
t += ['%d–%02d Home Nations International' % (y, (y+1) % 100) for y in Y(1871,1883)]
t += ['%d Home Nations Championship' % y for y in list(Y(1883,1910)) + list(Y(1932,1940))]
t += ['%d Five Nations Championship' % y for y in list(Y(1910,1915)) + list(Y(1920,1932)) + list(Y(1947,2000))]
t += ['%d Six Nations Championship' % y for y in Y(2000,N+2)]
t += ['%d Tri Nations Series' % y for y in Y(1996,2021)] + ['%d Rugby Championship' % y for y in Y(2012,N+2)]
t += ['%d–%02d FIRA Trophy' % (y, (y+1) % 100) for y in Y(1965,1997)] + ['1985–1987 FIRA Trophy','1987–1989 FIRA Trophy','FIRA Tournament','FIRA Nations Cup','2001 Samoa rugby union tour of Europe','1986 France rugby union tour of Argentina, Australia and New Zealand','1984 Scotland rugby union tour of Romania','Australia women\'s national rugby union team','Great Britain women\'s national rugby union team']
for p in ['1987 Rugby World Cup','1991 Rugby World Cup','1995 Rugby World Cup','1999 Rugby World Cup','2003 Rugby World Cup','2007 Rugby World Cup','2011 Rugby World Cup','2015 Rugby World Cup','2019 Rugby World Cup','2023 Rugby World Cup','2027 Men','2021 Rugby World Cup','2017 Women','2014 Women','2010 Women','2006 Women','2002 Women','1998 Women','1994 Women','1991 Women','2025 Women','History of rugby union matches between',"Women's Six Nations","Women's Rugby World Cup","Women's Five Nations","Women's Home Nations"]:
    t += [x for x in wiki.prefix(p) if 'occer' not in x and 'ootball' not in x and 'ricket' not in x and 'league' not in x]
for y in Y(2026, N+2):  # this season's and next season's pages, as they appear
    t += ['%d Nations Championship' % y, '%d Nations Championship Finals' % y, '%d World Rugby Nations Cup' % y, '%d Pacific Nations Cup' % y]
    for s in ('Men', 'Women'): t += [x for x in wiki.prefix("%d %s's Rugby World Cup" % (y, s))]
    for q in ('intitle:"Nations Championship" rugby %d', 'intitle:"Nations Cup" rugby %d', 'intitle:"rugby union" intitle:women intitle:%d'): t += wiki.search(q % y)
for q in ['intitle:"FIRA Nations Cup"','intitle:"FIRA Trophy"','intitle:"rugby union internationals"','intitle:"rugby union tour"','intitle:"Women\'s Six Nations Championship"','intitle:"Women\'s Rugby World Cup"','intitle:"women\'s national rugby union team matches"','intitle:WXV','intitle:"Nations Championship" rugby 2026','intitle:"Nations Series" rugby','intitle:"Nations Cup" rugby 2026 OR 2024 OR 2025','intitle:"Rugby World Cup" Pool','intitle:"Rugby World Cup" "knockout stage"','intitle:"Pacific Four Series"','intitle:"Laurie O\'Reilly" rugby','intitle:"FIRA" rugby championship 1980s','intitle:"rugby union" intitle:women intitle:2026','intitle:"Canada Cup" women rugby','intitle:"Women\'s Nations Cup" rugby', 'intitle:"British and Irish Lions tour"','intitle:"Greatest Rivalry" rugby']:
    t += wiki.search(q)
t += ['Raeburn Shield','Utrecht Shield','List of international rugby union tries','Autumn Nations Cup','2026 Nations Championship','2027 Men\'s Rugby World Cup']
bad = re.compile(r'under-?\d|U20|U21|sevens|league|Schools|Students|squads?$|qualif|statistic|ceremony|broadcast|bids?$', re.I)
t = [x for x in dict.fromkeys(t) if not bad.search(x)]
p = wiki.pages(t)
have = [x for x in t if p[x]]
json.dump(have, open(os.path.join(wiki.CACHE, 'titles.json'), 'w'), ensure_ascii=False, indent=0)
print(len(t), 'asked', len(have), 'found', sum(len(p[x]) for x in have)//1000, 'KB')
print('missing', [x for x in t if not p[x]][:60])
