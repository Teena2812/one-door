"""
One Door — Zero-dependency local launcher.
Run:
    python run.py
"""
import functools
import http.server
import os
from pathlib import Path
import socket
import socketserver
import sys
import threading
import time
import webbrowser

ROOT = Path(__file__).resolve().parent
DEFAULT_PORT = 8080
MAX_PORT_TRIES = 30


class OneDoorHandler(http.server.SimpleHTTPRequestHandler):
    # Explicit MIME types so Windows registry never serves ES modules as text/plain
    EXPLICIT_MIME = {
        ".html": "text/html; charset=utf-8",
        ".htm": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".webmanifest": "application/manifest+json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".ico": "image/x-icon",
    }

    def guess_type(self, path):
        clean_path = path.split("?", 1)[0].split("#", 1)[0]
        ext = os.path.splitext(clean_path)[1].lower()
        if ext in self.EXPLICIT_MIME:
            return self.EXPLICIT_MIME[ext]
        return super().guess_type(path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, format, *args):
        # Quiet clean output; only log errors (status >= 400)
        if len(args) >= 2 and str(args[1]).isdigit() and int(args[1]) >= 400:
            super().log_message(format, *args)


class ReusableTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def find_available_port(start_port: int = DEFAULT_PORT) -> int:
    for port in range(start_port, start_port + MAX_PORT_TRIES):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    # Fallback to ephemeral OS-assigned port
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def start_server(port: int | None = None):
    chosen_port = port or find_available_port(DEFAULT_PORT)
    handler = functools.partial(OneDoorHandler, directory=str(ROOT))
    httpd = ReusableTCPServer(("127.0.0.1", chosen_port), handler)
    return httpd, chosen_port


def main() -> int:
    os.chdir(ROOT)
    httpd, port = start_server()
    url = f"http://127.0.0.1:{port}/index.html"

    print("=" * 60)
    print("  One Door is running")
    if port != DEFAULT_PORT:
        print(f"  NOTE: Port {DEFAULT_PORT} was already busy, so using port {port}.")
    print(f"  Open in browser: {url}")
    print("  To stop the server: Press Ctrl+C in this terminal")
    print("=" * 60)

    def _open_browser():
        time.sleep(0.4)
        try:
            opened = webbrowser.open(url, new=2)
            if not opened:
                print(f"\nCould not launch browser automatically. Open this link manually:\n  {url}\n")
        except Exception:
            print(f"\nCould not launch browser automatically. Open this link manually:\n  {url}\n")

    threading.Thread(target=_open_browser, daemon=True).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping One Door server... Stopped.")
    finally:
        httpd.shutdown()
        httpd.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
