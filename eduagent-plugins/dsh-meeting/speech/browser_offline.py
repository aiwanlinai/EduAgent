"""Optional Windows integration test. Run from the package root, with a public JFK sample."""
from pathlib import Path
import os, subprocess, threading, sys
from server import SpeechServer
from http.server import BaseHTTPRequestHandler, HTTPServer

class Page(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header('Content-Type', 'text/html')
        self.end_headers()
        self.wfile.write(b'<!doctype html><div id="app"></div>')

if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    sample = Path(sys.argv[1]).resolve(strict=True)
    os.environ.pop('MEETING_TOKEN', None)
    os.environ.pop('VOLC_API_KEY', None)
    os.environ['MEETING_ORIGIN'] = 'http://127.0.0.1:39887'
    os.environ['MEETING_WHISPER_DIR'] = str(root.parents[1] / 'dist/EduWork-0.4.15/EduWork/resources/product/r/a')
    with SpeechServer(8765) as server, HTTPServer(('127.0.0.1',39887), Page) as page:
        threading.Thread(target=page.serve_forever, daemon=True).start()
        assert server.local_configured(), 'Bundled Whisper missing'
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            subprocess.run(['node','browser.test.mjs','--offline',str(sample)], input=server.token.encode(), cwd=root, check=True, timeout=140)
        finally:
            page.shutdown()
            server.shutdown()
            thread.join()
