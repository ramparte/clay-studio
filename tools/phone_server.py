"""Serve the editor's assets and private favorites. Tailscale Serve injects the owner header."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import gzip, hashlib, hmac, json, os, sys, sqlite3

sys.path.insert(0,str(Path(__file__).resolve().parent))
from favorites import sync
ROOT = Path(__file__).resolve().parents[1]
ASSETS=tuple('tea/'+f for f in ('index.html','tea.css','desk.mjs','form.mjs','legacy.mjs','studio.mjs','photo.mjs','make.mjs','surfaces.mjs')) + ('vendor/three.module.js','vendor/OrbitControls.js','vendor/THREE-LICENSE.txt')
TYPES = {'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript',
         '.css':'text/css','.png':'image/png','.txt':'text/plain'}

class Editor(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_HEAD(self):
        self.do_GET()
    def owner_ok(self):
        if self.server.owner is None:
            return self.headers.get('Host')==f'127.0.0.1:{self.server.server_port}'
        login=self.headers.get_all('Tailscale-User-Login',[])
        if len(login)!=1 or not hmac.compare_digest(hashlib.sha256(login[0].casefold().encode()).hexdigest(),self.server.owner):
            return False
        return True
    def library(self,operations=()):
        try:
            data=json.dumps(sync(self.server.library,operations),allow_nan=False).encode()
        except (ValueError,TypeError,KeyError,OverflowError,RecursionError):
            return self.send_error(400)
        except sqlite3.Error:
            return self.send_error(503)
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.send_header('Cache-Control','private, no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        if self.command=='GET' or self.command=='POST': self.wfile.write(data)
    def do_POST(self):
        if not self.owner_ok() or self.headers.get('Origin')!=self.server.origin or self.headers.get('X-Tea-Sync')!='1':
            return self.send_error(403)
        if self.path!='/api/favorites':return self.send_error(404)
        if self.headers.get_content_type()!='application/json':return self.send_error(415)
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=1048576:return self.send_error(413)
            batch=json.loads(self.rfile.read(size))
        except (ValueError,RecursionError):
            return self.send_error(400)
        return self.library(batch)
    def do_GET(self):
        if not self.owner_ok():return self.send_error(403)
        if self.path=='/api/favorites':return self.library()
        name=urlsplit(self.path).path
        if name in ('/','/tea','/tea/'):name='/tea/index.html'
        if name not in self.server.pages:return self.send_error(404)
        data,packed,etag=self.server.pages[name]
        compressed=packed and 'gzip' in self.headers.get('Accept-Encoding','')
        body=packed if compressed else data
        unchanged=self.headers.get('If-None-Match')==etag
        self.send_response(304 if unchanged else 200)
        self.send_header('Content-Type',TYPES[Path(name).suffix])
        self.send_header('Cache-Control','private, no-cache')
        self.send_header('ETag',etag)
        self.send_header('Vary','Accept-Encoding')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
        if compressed:self.send_header('Content-Encoding','gzip')
        if not unchanged:self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        if not unchanged and self.command=='GET':self.wfile.write(body)

def serve(port=8842,folder=None,origin=None):
    folder=Path(folder or Path.home()/'.local/share/clay-studio-local')
    os.umask(0o077)
    folder.mkdir(parents=True,exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1',port),Editor) as server:
        server.origin=origin or f'http://127.0.0.1:{server.server_port}'
        server.owner=(folder/'owner.sha256').read_text().strip() if origin else None
        server.library=folder/'favorites.sqlite3'
        sync(server.library)
        server.pages={}
        for name in ASSETS:
            content=(ROOT/'web'/name).read_bytes()
            if name=='tea/index.html':
                content=content.replace(b'<html lang="en">',b'<html lang="en" data-studio="yes">')
            packed=None if name.endswith('.png') else gzip.compress(content,compresslevel=6)
            server.pages['/'+name]=(content,packed,'W/"'+hashlib.sha256(content).hexdigest()+'"')
        print(f'Clay Studio at {server.origin}/',flush=True)
        server.serve_forever()
