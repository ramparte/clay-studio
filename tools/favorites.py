"""Private versioned recipe store. A stale client cannot replace the library."""
from contextlib import closing
from pathlib import Path
import hashlib
import json
import math
import re
import sqlite3

RANGES = dict(id=(0,17), seed=(-2**53+1,2**53-1),depth=(0,3.6),count=(1,10),
              flow=(-70,70),wild=(0,100),soft=(0,100),quiet=(5,60),
              mouth=(48,76),height=(38,66),belly=(0,9),foot=(23,39),flare=(-2,4),
              wave=(0,1.8),uneven=(0,1.5))
EXTRA=dict(width=(50,420),rise=(18,420),base=(20,100),lip=(17,110),shoulder=(12,98),round=(0,100),wall=(2,12),neck=(1,38),well=(10,86),rim=(0,12),panels=(3,10),twist=(-65,65),corner=(0,100),bow=(-12,18),aspect=(45,125),curveMix=(0,100),warp=(0,100),blend=(0,100))
FORMS="cup bowl serving plate bottle moon vase planter box folded petals prism drape shell free".split()
SURFACES="plain cells knife snow hybrid drift strata pleat tiles stars braid moiré rock agate ripple seed fern coral pinch grain fold crystal".split()

def check(ok):
    if not ok: raise ValueError('Invalid favorite')
def number(value,low,high,integer=False):
    check((type(value) is int or (not integer and type(value) is float)) and low<=value<=high)
def text(value):
    check(isinstance(value,str) and len(value)<=100 and all(c.isprintable() for c in value))
    return value.strip()
def recipe(o):
    check(isinstance(o,dict))
    p=o['p']
    check(type(p) is dict and type(p['repeat']) is bool)
    check(set(p)<=set(RANGES)|set(EXTRA)|{'kind','texture','layer','curve','repeat','mix','second','secondSeed','left','right'})
    for k,r in RANGES.items():number(p[k],*r,k in ('id','count','seed'))
    check(p.get('kind','cup') in FORMS)
    for k in ('texture','layer'):
        if k in p:check(p[k] in SURFACES)
    for k,bounds in EXTRA.items():
        if k in p:number(p[k],*bounds,k=='panels')
    if p.get('kind','cup')!='cup':check(set(EXTRA)-{'warp','blend'}<=set(p))
    if 'curve' in p:
        check(type(p['curve']) is list and len(p['curve'])==33)
        for x in p['curve']:number(x,.08,1)
    if 'mix' in p:
        number(p['mix'],0,100,True)
        number(p['second'],0,17,True)
        number(p['secondSeed'],*RANGES['seed'],True)
    for group in ('left','right'):
        if group not in p:continue
        parts=p[group]
        check(isinstance(parts,list) and 1<=len(parts)<=4)
        for part in parts:
            check(isinstance(part,dict) and set(part)=={'id','seed','w'})
            number(part['id'],0,17,True)
            number(part['seed'],*RANGES['seed'],True)
            number(part['w'],0,1)
            check(part['w']>0)
        check(math.isclose(sum(x['w'] for x in parts),1,abs_tol=1e-6))
    number(o['finish'],0,11,True)
    number(o.get('shrink',12),0,25)
    return dict(version=2,p=p,finish=o['finish'],shrink=o.get('shrink',12))

def fingerprint(r):
    raw=json.dumps([r['p'],r['finish']],sort_keys=True,separators=(',',':'))
    return hashlib.sha256(raw.encode()).hexdigest()

def sync(path,operations=()):
    check(isinstance(operations,(list,tuple)) and len(operations)<=100)
    with closing(sqlite3.connect(path,timeout=10)) as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS cups (
            seq INTEGER PRIMARY KEY, fingerprint TEXT UNIQUE, recipe TEXT NOT NULL,
            name TEXT NOT NULL, collection TEXT NOT NULL, removed INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE IF NOT EXISTS events (
            token TEXT PRIMARY KEY, action TEXT NOT NULL, payload TEXT NOT NULL,
            created TEXT DEFAULT CURRENT_TIMESTAMP);
        """)
        db.execute('BEGIN IMMEDIATE')
        for op in operations:
            check(isinstance(op,dict))
            token=op['token']
            check(isinstance(token,str) and re.fullmatch('[a-f0-9-]{36}',token))
            if db.execute('SELECT 1 FROM events WHERE token=?',(token,)).fetchone():continue
            action=op['action']
            check(action in ('import','save','edit','remove','restore'))
            data=op['items']
            check(isinstance(data,list) and 1<=len(data)<=100)
            if action!='import':check(len(data)==1)
            for item in data:
                r=recipe(item)
                fp=fingerprint(r)
                values=(fp,json.dumps(r),text(item.get('name','')),text(item.get('collection','')))
                if action in ('import','save'):
                    db.execute('INSERT OR IGNORE INTO cups(fingerprint,recipe,name,collection) VALUES(?,?,?,?)',values)
                    if action=='save':
                        db.execute('UPDATE cups SET removed=0,recipe=? WHERE fingerprint=?',(values[1],fp))
                elif action=='edit':
                    db.execute('UPDATE cups SET name=?,collection=? WHERE fingerprint=?',(*values[2:],fp))
                else:
                    db.execute('UPDATE cups SET removed=? WHERE fingerprint=?',(int(action=='remove'),fp))
            # Append-only receipts retain the original migration and support recovery.
            db.execute('INSERT INTO events(token,action,payload) VALUES(?,?,?)',
                       (token,action,json.dumps(data,allow_nan=False)))
        result=[]
        for seq,body,title,group,removed in db.execute('SELECT seq,recipe,name,collection,removed FROM cups ORDER BY seq DESC'):
            result.append(dict(json.loads(body),seq=seq,name=title,collection=group,removed=bool(removed)))
        db.commit()
        return {'cups':result}
