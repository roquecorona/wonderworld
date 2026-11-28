"""Local test server for the game: like python -m http.server, but tells the browser never to cache, so every reload runs the newest code."""
import http.server, os, sys

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8797
http.server.ThreadingHTTPServer(("127.0.0.1", port), NoCache).serve_forever()
