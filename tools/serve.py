#!/usr/bin/env python3
"""Serve the repo locally so the app can read Cambridge/ PDFs & audio:
    python3 tools/serve.py   →  http://localhost:8000/ielts-tu-tien.html"""
import http.server, os, socketserver, threading, webbrowser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("PORT", 8000))
os.chdir(ROOT)
url = f"http://localhost:{PORT}/ielts-tu-tien.html"
with socketserver.ThreadingTCPServer(("", PORT), http.server.SimpleHTTPRequestHandler) as httpd:
    print("Mở:", url, "(Ctrl+C để tắt)")
    threading.Timer(1, lambda: webbrowser.open(url)).start()
    httpd.serve_forever()
