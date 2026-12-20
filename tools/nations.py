"""Nation names and codes as they appear in Wikipedia templates."""
import re
NAMES = {
'ENG':'England','IRE':'Ireland','SCO':'Scotland','WAL':'Wales','FRA':'France','ITA':'Italy','NZL':'New Zealand','AUS':'Australia',
'RSA':'South Africa','ARG':'Argentina','JPN':'Japan','SAM':'Samoa','TGA':'Tonga','FIJ':'Fiji','ROU':'Romania','CAN':'Canada','USA':'United States',
'URU':'Uruguay','GEO':'Georgia','RUS':'Russia','NAM':'Namibia','POR':'Portugal','ESP':'Spain','KOR':'South Korea','HKG':'Hong Kong','CHI':'Chile',
'PAR':'Paraguay','BRA':'Brazil','ZIM':'Zimbabwe','CIV':'Ivory Coast','GER':'Germany','BEL':'Belgium','NED':'Netherlands','CZE':'Czech Republic','TCH':'Czechoslovakia',
'POL':'Poland','SWE':'Sweden','DEN':'Denmark','MAR':'Morocco','TUN':'Tunisia','KEN':'Kenya','KAZ':'Kazakhstan','GBR':'Great Britain','URS':'Soviet Union',
'PNG':'Papua New Guinea','COL':'Colombia','SIN':'Singapore','LUX':'Luxembourg','SUI':'Switzerland','NOR':'Norway','FIN':'Finland','CHN':'China','UGA':'Uganda','MAD':'Madagascar','TRI':'Trinidad and Tobago','SRI':'Sri Lanka','THA':'Thailand','PHI':'Philippines','UAE':'United Arab Emirates',
'TPE':'Chinese Taipei','MAS':'Malaysia','AGU':'Arabian Gulf','UKR':'Ukraine','MDA':'Moldova','YUG':'Yugoslavia','CRO':'Croatia','SLO':'Slovenia','LTU':'Lithuania','LAT':'Latvia','HUN':'Hungary','BUL':'Bulgaria','SER':'Serbia','AND':'Andorra',
'MLT':'Malta','ISR':'Israel','SEN':'Senegal','PER':'Peru','VEN':'Venezuela','GDR':'East Germany','AUT':'Austria','MEX':'Mexico','ZAM':'Zambia','BWA':'Botswana','ALG':'Algeria','BIH':'Bosnia and Herzegovina','ARM':'Armenia','BFA':'Burkina Faso',
'CAY':'Cayman Islands','COK':'Cook Islands','CMR':'Cameroon','NGA':'Nigeria','GHA':'Ghana','BER':'Bermuda','JAM':'Jamaica','GUY':'Guyana','BAR':'Barbados','CRC':'Costa Rica','TAH':'Tahiti','NIU':'Niue','SOL':'Solomon Islands','VAN':'Vanuatu'}
ALIAS = {'SAF':'RSA','ZAF':'RSA','SA':'RSA','JAP':'JPN','WSM':'SAM','TON':'TGA','ROM':'ROU','CHL':'CHI','SPA':'ESP','HK':'HKG','NZ':'NZL','IRL':'IRE','EIR':'IRE','WSA':'SAM','DEU':'GER','SOV':'URS','TTO':'TRI','CZS':'TCH','SIR':'IRE','FRG':'GER'}
TEXT = {v.lower(): k for k, v in NAMES.items()}; TEXT['west germany'] = 'GER'
TEXT.update({'western samoa':'SAM','usa':'USA','united states of america':'USA','all blacks':'NZL','wallabies':'AUS','springboks':'RSA','korea':'KOR',"côte d'ivoire":'CIV','holland':'NED','the netherlands':'NED','hong kong china':'HKG'})
NONTEST = re.compile(r"lions|barbarian|\bxv\b|jaguar|māori|maori|cavaliers|\ba\b|\bb\b|under|u20|select|president|universit|new south wales|nsw|queensland|pacific island|wolfhounds|saxons|emerging|combined|army|services", re.I)

def code(s):
    """Nation code for a template, link or plain name; None when it isn't a national side."""
    if not s: return None
    m = re.search(r'\{\{\s*(?:nowrap\s*\|\s*\{\{)?\s*(n?ruw?t?(?:-rt|-big|-rt-big)?|flag|flagu|flagcountry|rut|ru-nzm?|flagicon)\s*\|\s*([^}|]+)([^}]*)', s, re.I)
    if m and m.group(1).lower() == 'flagicon':  # a bare flag can sit beside a club or A side
        rest = re.search(r'\[\[([^\]|]*)', s[m.end():])
        return code('[[' + rest.group(1) + ']]') if rest else None
    if m:
        x = m.group(2).strip()
        if NONTEST.search(x + ' ' + m.group(3)): return None
        u = x.upper()
        u = ALIAS.get(u, u)
        if u in NAMES: return u
        return TEXT.get(x.lower())
    t = re.sub(r'\[\[([^\]|]*)\|?([^\]]*)\]\]', lambda m: m.group(1), s)
    t = re.sub(r"<[^>]+>|'''?|\{\{[^}]*\}\}", ' ', t)
    if NONTEST.search(t): return None
    t = re.sub(r"(women's )?national rugby union team|rugby union team|\(.*?\)", '', t).strip().lower()
    return TEXT.get(t)
