"""Local-only default. Use an owner-authenticated reverse proxy for remote access."""
import argparse
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from tools.phone_server import serve

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--port',type=int,default=8842)
    cli.add_argument('--data')
    cli.add_argument('--private-origin')
    args=cli.parse_args()
    serve(args.port,args.data,args.private_origin)
