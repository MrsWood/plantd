#!/usr/bin/env python3
"""Build a reproducible, public-source CSV for the separate Plant Catalogue tab."""
import argparse, csv, json, re, urllib.request, pathlib
from collections import defaultdict
BASE = 'https://plants.sc.egov.usda.gov'
API = 'https://plantsservices.sc.egov.usda.gov/api'
URLS = {'list-site':BASE+'/DocumentLibrary/Txt/plantlst.txt','results':API+'/characteristicSearchResults','filters':API+'/characteristicSearchFilterResults'}
HEADERS = ['catalogue_id','common_name','scientific_name','aliases','family','category','growth_habit','flowering_period','flowering_source','mature_height_ft','planting_windows','planting_region','planting_source','record_source']
def fetch(cache):
    cache.mkdir(parents=True,exist_ok=True)
    for name,url in URLS.items():
        if not (cache/name).exists():
            print('Downloading',name,flush=True)
            with urllib.request.urlopen(url,timeout=90) as response:
                content=response.read(30_000_001)
            if len(content)>30_000_000: raise ValueError('Download limit')
            (cache/name).write_bytes(content)
def clear_formula(s):
    s=str(s or '').replace('\x00','').strip()
    return "'"+s if s.startswith(('=','+','-','@')) else s
def main():
    p=argparse.ArgumentParser();p.add_argument('--cache',type=pathlib.Path,required=True);p.add_argument('--output',type=pathlib.Path,required=True);args=p.parse_args()
    fetch(args.cache)
    checklist=list(csv.DictReader((args.cache/'list-site').open(encoding='utf-8-sig',newline='')))
    accepted={r['Symbol']:r for r in checklist if not r['Synonym Symbol'] and r['Symbol'] and r['Scientific Name with Author']}
    if len(accepted)<40000:raise ValueError('Unexpected checklist size')
    aliases=defaultdict(set)
    for r in checklist:
        if r['Synonym Symbol'] and r['Symbol'] in accepted and r['Scientific Name with Author']:aliases[r['Symbol']].add(r['Scientific Name with Author'])
    aliases['SESE3'].add('coast redwood');aliases['SOLY2'].update(['tomato','common tomato']);aliases['ALSA2'].add('garlic')
    results=json.loads((args.cache/'results').read_text()); filters=json.loads((args.cache/'filters').read_text())
    ids={r['id']:r['symbol'] for r in results if r.get('id') and r.get('symbol') and not r.get('isSynonym') and r['symbol'] in accepted}
    traits=defaultdict(lambda:defaultdict(set))
    for group in filters:
        field=group['name']
        if field not in ('Bloom Period','Growth Habit','Height at Maturity (feet)'):continue
        for entry in group['filters']:
            value=entry['display']
            if value in ('N/A','Indeterminate','Unknown',''):continue
            for id in entry['plantIds']:
                if id in ids:traits[ids[id]][field].add(value)
    def join(vals):return '; '.join(sorted(vals))
    records=[]
    for symbol,r in accepted.items():
        facts=traits[symbol];habits=facts['Growth Habit']
        category='tree' if 'Tree' in habits else 'shrub' if {'Shrub','Subshrub'}&habits else 'grass' if 'Graminoid' in habits else 'other'
        bloom=join(facts['Bloom Period']);height=join(facts['Height at Maturity (feet)'])
        records.append(dict(zip(HEADERS,[f'usda:{symbol}',r['Common Name'],r['Scientific Name with Author'],' | '.join(sorted(aliases[symbol])),r['Family'],category,join(habits),bloom,BASE+'/characteristics-search' if bloom else '',height,'','','',BASE+'/downloads'])))
    # Regional garden-type records deliberately remain distinct from species records.
    region=json.loads((pathlib.Path(__file__).resolve().parents[1]/'data/regional-seasons.json').read_text())
    profiles={}
    for group in region['groups']:
        src=region['sources'][group['source']]
        for name,category,symbol in group['plants']:
            k=name.casefold()
            if k not in profiles:profiles[k]={'name':name,'category':category,'symbol':symbol,'windows':[],'sources':set(),'bloom':'','bloom_source':''}
            profile=profiles[k]
            if group.get('window'):
                window=dict(group['window'],source=src);profile['windows'].append(window);profile['sources'].add(src)
            if group.get('bloom'):
                profile['bloom']=group['bloom'];profile['bloom_source']=src
    for p in profiles.values():
        symbol=p['symbol'];r=accepted.get(symbol,{})
        if symbol and not r:raise ValueError('Invalid linked USDA symbol '+symbol)
        id='garden:'+re.sub('[^a-z0-9]+','-',p['name'].lower()).strip('-')
        facts=traits[symbol];bloom=p['bloom'] or join(facts['Bloom Period']);bloom_source=p['bloom_source'] or (BASE+'/characteristics-search' if bloom else '')
        records.append(dict(zip(HEADERS,[id,p['name'],r.get('Scientific Name with Author',''),' | '.join(sorted(aliases[symbol])) if symbol else '',r.get('Family',''),p['category'],join(facts['Growth Habit']),bloom,bloom_source,join(facts['Height at Maturity (feet)']),json.dumps(p['windows'],ensure_ascii=False,separators=(',',':')) if p['windows'] else '',region['region'] if p['windows'] else '',join(p['sources']),('UW/UMN Extension; USDA '+symbol) if symbol else 'UW/UMN Extension horticultural group'])))
    records.sort(key=lambda r:((r['common_name'] or r['scientific_name']).casefold(),0 if r['catalogue_id'].startswith('garden:') else 1,r['catalogue_id']))
    assert len({r['catalogue_id'] for r in records})==len(records)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    with args.output.open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=HEADERS);w.writeheader()
        for r in records:
            clean={k:clear_formula(v) for k,v in r.items()}
            if max(map(len,clean.values()))>45000:raise ValueError('Cell too long')
            w.writerow(clean)
    print('Records',len(records),'USDA',len(accepted),'regional',len(profiles),'flowering/reproductive',sum(bool(r['flowering_period']) for r in records),'mature height',sum(bool(r['mature_height_ft']) for r in records),'planting',sum(bool(r['planting_windows']) for r in records),'bytes',args.output.stat().st_size)
if __name__=='__main__':main()
