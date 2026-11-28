"""Local dev server for testing export-ai-chat.user.js in a real browser. See AGENTS.md here."""
import http.server
import pathlib
import sys
import threading

PORT = 8765
IDLE_SECONDS = 30 * 60
HERE = pathlib.Path(__file__).resolve().parent
# Only these files are served. They are sent with CORS *, so any site could read them: keep this list public.
FILES = {
    '/export-ai-chat.user.js': (HERE.parent / 'export-ai-chat.user.js', 'text/javascript'),
    '/relay.html': (HERE / 'relay.html', 'text/html'),
}
HOSTS = {f'127.0.0.1:{PORT}', f'localhost:{PORT}'}  # rejects DNS-rebinding requests

idle = None


def arm_idle_timer():
    global idle
    if idle:
        idle.cancel()
    idle = threading.Timer(IDLE_SECONDS, server.shutdown)
    idle.daemon = True
    idle.start()


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        arm_idle_timer()
        if self.headers.get('Host') not in HOSTS:
            return self.send_error(403)
        path = self.path.split('?')[0]
        if path == '/stop':
            self.reply(b'stopping\n', 'text/plain')
            # shutdown() waits for serve_forever() to return, so it can't run on this request's thread.
            return threading.Thread(target=server.shutdown).start()
        if path not in FILES:
            return self.send_error(404)
        file, ctype = FILES[path]
        self.reply(file.read_bytes(), ctype)

    def reply(self, body, ctype):
        self.send_response(200)
        self.send_header('Content-Type', ctype + '; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(body)


class Server(http.server.HTTPServer):
    allow_reuse_address = False  # with SO_REUSEADDR, Windows lets a second server bind the same port


try:
    server = Server(('127.0.0.1', PORT), Handler)
except OSError as e:
    sys.exit(f'devserver: cannot bind 127.0.0.1:{PORT} ({e}). Already running? curl http://127.0.0.1:{PORT}/stop')
arm_idle_timer()
print(f'devserver: serving on http://127.0.0.1:{PORT} (GET /stop to quit, idle timeout {IDLE_SECONDS // 60} min)', flush=True)
server.serve_forever()
print('devserver: stopped', flush=True)
