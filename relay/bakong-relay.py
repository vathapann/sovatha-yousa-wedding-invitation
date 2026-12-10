#!/usr/bin/env python3
"""Bakong relay for weditation.love.

Bakong's Open API allows 100 requests a day *per source IP*. Cloudflare Workers
share their outgoing IPs with everyone else, so that quota is often used up by
strangers. This tiny relay runs on our own VPS (its own fixed IP) and forwards
exactly one call — check_transaction_by_md5 — for the Worker.

  POST /check_transaction_by_md5
    X-Relay-Key: <shared secret>          (must match RELAY_KEY below)
    Authorization: Bearer <Bakong token>  (passed through to Bakong unchanged)
    {"md5": "<32 hex chars>"}

It is not an open proxy: one fixed upstream URL, a key check, an MD5-only body.
Standard library only. Config comes from the environment:
  RELAY_KEY   shared secret (required)
  RELAY_PORT  default 8790; listens on 127.0.0.1 only — put Caddy/nginx (HTTPS) in front
"""
import hmac
import json
import os
import re
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

UPSTREAM = "https://api-bakong.nbc.gov.kh/v1/check_transaction_by_md5"
RELAY_KEY = os.environ.get("RELAY_KEY", "")
PORT = int(os.environ.get("RELAY_PORT", "8790"))
MD5_RE = re.compile(r"^[0-9a-fA-F]{32}$")


def relay_error(msg):
    # Shaped like a Bakong reply (HTTP 200, since Cloudflare masks origin 5xx
    # bodies) so the Worker reports it as an unexpected answer with this message.
    return {"responseCode": 1, "errorCode": "relay", "responseMessage": "Relay: " + msg, "data": None}


class Handler(BaseHTTPRequestHandler):
    server_version = "bakong-relay"

    def send_json(self, status, obj):
        body = json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/health":
            return self.send_json(200, {"ok": True})
        self.send_json(200, relay_error("not found"))

    def do_POST(self):
        if self.path != "/check_transaction_by_md5":
            return self.send_json(200, relay_error("not found"))
        if not RELAY_KEY or not hmac.compare_digest(self.headers.get("X-Relay-Key", ""), RELAY_KEY):
            return self.send_json(200, relay_error("bad relay key"))
        auth = self.headers.get("Authorization", "")
        try:
            length = min(int(self.headers.get("Content-Length", "0")), 1024)
            md5 = str(json.loads(self.rfile.read(length) or b"{}").get("md5", ""))
        except (ValueError, AttributeError):
            return self.send_json(200, relay_error("bad request body"))
        if not MD5_RE.match(md5) or not auth.startswith("Bearer "):
            return self.send_json(200, relay_error("bad request"))

        req = urllib.request.Request(
            UPSTREAM,
            data=json.dumps({"md5": md5}).encode(),
            headers={"Authorization": auth, "Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as r:
                status, body = r.status, r.read()
        except urllib.error.HTTPError as e:
            status, body = e.code, e.read()   # pass Bakong's 401/403 etc. through
        except Exception as e:  # network trouble reaching Bakong
            return self.send_json(200, relay_error("upstream unreachable: " + type(e).__name__))
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):  # one short line per request in journalctl
        print("%s %s" % (self.address_string(), fmt % args), flush=True)


if __name__ == "__main__":
    if not RELAY_KEY:
        raise SystemExit("RELAY_KEY is not set")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
