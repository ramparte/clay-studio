from pathlib import Path
import sys,uuid,json,pytest,sqlite3
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from favorites import sync
def cup(i):
    p=dict(id=i,depth=1.1,count=3,flow=10,wild=44,soft=22,quiet=40,mouth=56,height=48,belly=3.6,foot=31,flare=.3,wave=.3,uneven=.4,seed=123,repeat=True)
    return dict(p=p,finish=0)
def event(action,*items):
    return dict(action=action,items=list(items),token=str(uuid.uuid4()))
def test_merge_and_replay(tmp_path):
    db=tmp_path/'cups.db'
    a,b=cup(3),cup(5)
    first=event('import',a,b)
    assert len(sync(db,[first,first])['cups'])==2
    sync(db,[event('edit',dict(a,name='Drift 1',collection='White'))])
    sync(db,[event('remove',a),event('import',a,b)])
    items=sync(db)['cups']
    assert items[1]['removed'] and items[1]['name']=='Drift 1'
    assert items[1]['collection']=='White'
    sync(db,[event('restore',a)])
    assert not sync(db)['cups'][1]['removed']
    with sqlite3.connect(db) as c:
        assert json.loads(c.execute('select payload from events where token=?',(first['token'],)).fetchone()[0])==[a,b]
def test_invalid_batch_rolls_back(tmp_path):
    db=tmp_path/'cups.db'
    with pytest.raises(ValueError):sync(db,[event('save',cup(1)),event('save',cup(95))])
    assert sync(db)['cups']==[]
def test_new_vase_and_invalid_curve(tmp_path):
    c=cup(4)
    c['p'].update(kind='vase',width=130,rise=200,lip=42,base=50,wall=5,shoulder=42,round=60,neck=15,well=55,rim=1,corner=30,bow=0,aspect=100,panels=4,twist=0,curveMix=60,texture='agate',layer='rock',curve=[.8]*33)
    c['finish']=10
    assert sync(tmp_path/'new',[event('save',c)])['cups'][0]['p']==c['p']
    c['p']['curve']=[2]*33
    with pytest.raises(ValueError):sync(tmp_path/'new',[event('save',c)])
