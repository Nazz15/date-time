"""Makes holidays-extra.json for countries that have no /holiday/ page yet (needs: pip install holidays).
Only run this again when you want newer years or a country is missing. build_cities.py reads the JSON."""
import holidays, json, os
C={'china':('CN',{}),'hong-kong':('HK',{}),'france':('FR',{}),'singapore':('SG',{}),'saudi-arabia':('SA',{}),'south-korea':('KR',{}),
   'mexico':('MX',{}),'italy':('IT',{'rome':'RM','milan':'MI','naples':'NA','venice':'VE'}),'spain':('ES',{'madrid':'MD','barcelona':'CT','valencia':'VC'}),
   'indonesia':('ID',{}),'netherlands':('NL',{})}
YEARS=(2026,2027,2028); out={}
def load(cc,sub=None):
    for lang in ('en_US','en_GB',None):
        try: return holidays.country_holidays(cc,subdiv=sub,years=YEARS,language=lang) if lang else holidays.country_holidays(cc,subdiv=sub,years=YEARS)
        except Exception: continue
def rows(h):
    r=[]
    for d,n in sorted(h.items()):
        for x in n.split('; '):
            e=int('estimated' in x); x=x.replace(' (estimated)','').strip()
            r.append([d.isoformat(),x,0,e])
    return r
for k,(cc,subs) in C.items():
    base=rows(load(cc)); out[k]={'*':base}; have={(a,b) for a,b,_,_ in base}
    for city,sub in subs.items():
        out[k][city]=[[a,b,1,e] for a,b,_,e in rows(load(cc,sub)) if (a,b) not in have]
json.dump(out,open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'holidays-extra.json'),'w',encoding='utf-8'),ensure_ascii=False,indent=0)
