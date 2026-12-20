"""Read the Studio library. With a cup number print its importable JSON recipe."""
import argparse
import json
from pathlib import Path
import sqlite3

def main():
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('number',type=int,nargs='?',help='Stable number shown on the thumbnail')
    args.add_argument('--library',type=Path,default=Path.home()/'.local/share/clay-studio-local/favorites.sqlite3')
    opts=args.parse_args()
    with sqlite3.connect(opts.library.resolve().as_uri()+'?mode=ro',uri=True) as db:
        if opts.number is None:
            for seq,name,group,recipe in db.execute('SELECT seq,name,collection,recipe FROM cups WHERE removed=0 ORDER BY seq DESC'):
                body=json.loads(recipe)
                style=['Porcelain','Celadon','Tenmoku','Chun','Shino','Ash','Iron red','Cobalt','Pale jade','Oatmeal','Black clay','Terracotta'][body['finish']]
                print(f"#{seq}  {name or 'Untitled'}  |  {group or 'Unfiled'}  |  Study {body['p']['id']+1:02d}  |  {style}")
        else:
            row=db.execute('SELECT recipe FROM cups WHERE seq=? AND removed=0',(opts.number,)).fetchone()
            if row is None:args.error('No active favorite with that number')
            print(json.dumps(json.loads(row[0]),indent=2))
if __name__=='__main__':main()
