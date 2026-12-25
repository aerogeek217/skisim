"""Which mountain are we working on? Pass its id as the first argument, for example: python3 tools/prep.py granite-peak"""
import json,os,sys
ID=sys.argv[1] if len(sys.argv)>1 else 'breckenridge'
C=json.load(open(f'tools/resorts/{ID}.json'))
RAW=f'data/raw/{ID}/';WORK=f'data/work/{ID}/'
for d in(RAW,WORK):os.makedirs(d,exist_ok=True)
