#!/usr/bin/env python3
"""Development server: static files (no caching) plus POST /__save/<name> for renders.

  python3 -I tools/serve.py 8123 [render-output-dir]
Binds to localhost only. Not part of the deployed site.
"""
import http.server, os, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else ROOT / 'assets' / 'posters'

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.webp': 'image/webp'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_POST(self):
        name = self.path.removeprefix('/__save/')
        if not re.fullmatch(r'[a-z0-9][a-z0-9._-]{0,60}\.(webp|png|jpg)', name):
            return self.send_error(400)
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / name).write_bytes(self.rfile.read(int(self.headers['Content-Length'])))
        self.send_response(204)
        self.end_headers()

    def log_message(self, *a):
        pass

os.chdir(ROOT)
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8123), Handler).serve_forever()
