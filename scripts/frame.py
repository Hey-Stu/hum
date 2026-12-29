#!/usr/bin/env python3
"""Off-screen frame capture for a Pixel app.

Runs the built app as an embedded guest (Pixel's PIXEL_EMBED protocol) on a
private pseudo-terminal, collects the kitty graphics it emits, and writes the
last complete frame to a PNG. Nothing is drawn in your real terminal.

usage: python3 scripts/frame.py [out.png] [--width 1200] [--height 800]
                                [--cell 10x20] [--wait 4] [--keys r]
"""
import argparse
import base64
import fcntl
import json
import os
import pty
import select
import signal
import socket
import struct
import subprocess
import sys
import tempfile
import termios
import time
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMAGE_ID = 4242


def write_png(path, rgba, w, h):
    raw = b"".join(b"\x00" + rgba[y * w * 4:(y + 1) * w * 4] for y in range(h))

    def chunk(kind, data):
        c = struct.pack(">I", len(data)) + kind + data
        return c + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 6))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


class Kitty:
    """Minimal kitty graphics decoder: transmits (a=t/T), chunking (m=1),
    compression (o=z), formats 24/32, direct/file/temp-file media, and
    frame edits (a=f) composited onto the image."""

    def __init__(self, log):
        self.buf = b""
        self.images = {}  # id -> [w, h, bytearray rgba]
        self.pending = None  # (ctrl dict, [payload parts])
        self.log = log
        self.commands = 0

    def feed(self, data):
        self.buf += data
        while True:
            start = self.buf.find(b"\x1b_G")
            if start < 0:
                self.buf = self.buf[-2:]
                return
            end = self.buf.find(b"\x1b\\", start)
            if end < 0:
                self.buf = self.buf[start:]
                return
            body = self.buf[start + 3:end]
            self.buf = self.buf[end + 2:]
            self.command(body)

    def command(self, body):
        self.commands += 1
        ctrl_raw, _, payload = body.partition(b";")
        ctrl = {}
        for kv in ctrl_raw.decode("latin1").split(","):
            if "=" in kv:
                k, v = kv.split("=", 1)
                ctrl[k] = v
        if self.pending is not None:
            first, parts = self.pending
            parts.append(payload)
            if ctrl.get("m", "0") == "1":
                return
            self.pending = None
            self.apply(first, b"".join(parts))
            return
        if ctrl.get("m", "0") == "1":
            self.pending = (ctrl, [payload])
            return
        self.apply(ctrl, payload)

    def data(self, ctrl, payload):
        raw = base64.b64decode(payload) if payload else b""
        medium = ctrl.get("t", "d")
        if medium in ("f", "t"):
            path = raw.decode()
            with open(path, "rb") as f:
                off = int(ctrl.get("O", "0"))
                f.seek(off)
                size = int(ctrl.get("S", "0"))
                raw = f.read(size) if size else f.read()
            if medium == "t":
                try:
                    os.unlink(path)
                except OSError:
                    pass
        elif medium == "s":
            self.log.write(f"shared memory transmit not supported: {ctrl}\n")
            return None
        if ctrl.get("o") == "z":
            raw = zlib.decompress(raw)
        fmt = ctrl.get("f", "32")
        if fmt == "24":
            out = bytearray(len(raw) // 3 * 4)
            out[0::4], out[1::4], out[2::4] = raw[0::3], raw[1::3], raw[2::3]
            out[3::4] = b"\xff" * (len(raw) // 3)
            raw = bytes(out)
        elif fmt == "100":
            self.log.write("png payload not supported\n")
            return None
        return raw

    def apply(self, ctrl, payload):
        action = ctrl.get("a", "t")
        if action in ("t", "T"):
            raw = self.data(ctrl, payload)
            if raw is None:
                return
            w, h = int(ctrl.get("s", "0")), int(ctrl.get("v", "0"))
            iid = int(ctrl.get("i", "0"))
            self.images[iid] = [w, h, bytearray(raw)]
            self.last = iid
            self.log.write(f"transmit id={iid} {w}x{h} keys={sorted(ctrl)}\n")
        elif action == "f":
            raw = self.data(ctrl, payload)
            iid = int(ctrl.get("i", "0"))
            if raw is None or iid not in self.images:
                return
            W, H, img = self.images[iid]
            w, h = int(ctrl.get("s", "0")), int(ctrl.get("v", "0"))
            x0, y0 = int(ctrl.get("x", "0")), int(ctrl.get("y", "0"))
            for row in range(h):
                if y0 + row >= H:
                    break
                src = raw[row * w * 4:(row + 1) * w * 4]
                n = min(w, W - x0) * 4
                d = ((y0 + row) * W + x0) * 4
                img[d:d + n] = src[:n]
            self.last = iid
            self.log.write(f"frame edit id={iid} {w}x{h}@{x0},{y0}\n")
        else:
            self.log.write(f"cmd a={action} {ctrl}\n")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out", nargs="?", default="frame.png")
    ap.add_argument("--width", type=int, default=1200)
    ap.add_argument("--height", type=int, default=800)
    ap.add_argument("--cell", default="10x20")
    ap.add_argument("--wait", type=float, default=4.0)
    ap.add_argument("--keys", default="", help="keys to press after --wait, e.g. 'r'")
    args = ap.parse_args()
    cw, ch = (int(n) for n in args.cell.split("x"))
    cols, rows = args.width // cw, args.height // ch
    width, height = cols * cw, rows * ch

    master, slave = pty.openpty()
    fcntl.ioctl(slave, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, width, height))
    tty_name = os.ttyname(slave)

    tmp = tempfile.mkdtemp(prefix="pixel-frame-")
    sock_path = os.path.join(tmp, "embed.sock")
    srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    srv.bind(sock_path)
    srv.listen(1)
    log = open(os.path.join(ROOT, "frame.log"), "w")

    env = dict(os.environ)
    # Deterministic mock data unless HUM_DATA is set (e.g. HUM_DATA=real).
    env.setdefault("HUM_DATA", "mock")
    env.update({"PIXEL_EMBED": sock_path, "PIXEL_TTY": tty_name, "EMBED_GATE_QUIET_MS": "0",
                "PIXEL_SKIP_GRAPHICS_CHECK": "1", "NODE_ENV": "production"})
    env.pop("PIXEL_PANE", None)
    pixel = os.path.join(ROOT, "node_modules", ".bin", "pixel")
    child = subprocess.Popen([pixel, "."], cwd=ROOT, env=env, stdin=subprocess.DEVNULL,
                             stdout=log, stderr=log, start_new_session=True)

    kitty = Kitty(log)
    conn = None
    line = b""
    deadline = time.time() + args.wait
    keys = list(args.keys)
    after_keys = None

    def send(msg):
        conn.sendall((json.dumps(msg) + "\n").encode())

    while True:
        now = time.time()
        if after_keys is None and now >= deadline:
            if keys and conn:
                for k in keys:
                    send({"type": "key", "key": k, "kind": "press",
                          "mods": {"shift": False, "alt": False, "ctrl": False, "super": False}, "text": k})
                after_keys = now + 1.5
            else:
                break
        if after_keys is not None and now >= after_keys:
            break
        fds = [master, srv] + ([conn] if conn else [])
        ready, _, _ = select.select(fds, [], [], 0.05)
        for fd in ready:
            if fd is master:
                try:
                    data = os.read(master, 1 << 20)
                except OSError:
                    data = b""
                if data:
                    kitty.feed(data)
                    # answer terminal queries so nothing blocks
            elif fd is srv:
                conn, _ = srv.accept()
            elif fd is conn:
                data = conn.recv(65536)
                if not data:
                    conn = None
                    continue
                line += data
                while b"\n" in line:
                    raw, line = line.split(b"\n", 1)
                    msg = json.loads(raw)
                    log.write(f"app -> {raw[:200]!r}\n")
                    if msg.get("type") == "join":
                        send({"type": "init", "cols": cols, "rows": rows, "width": width,
                              "height": height, "cell": [cw, ch], "imageId": IMAGE_ID,
                              "transport": "inline", "focused": True})
        if child.poll() is not None:
            break

    # Ctrl+C also quits while a text field has focus.
    quit_code = None
    if conn and child.poll() is None:
        send({"type": "key", "key": "c", "kind": "press",
              "mods": {"shift": False, "alt": False, "ctrl": True, "super": False}, "text": None})
        try:
            quit_code = child.wait(timeout=5)
        except subprocess.TimeoutExpired:
            pass
    if child.poll() is None:
        try:
            os.killpg(child.pid, signal.SIGTERM)
            child.wait(timeout=3)
        except (ProcessLookupError, subprocess.TimeoutExpired):
            os.killpg(child.pid, signal.SIGKILL)
    print(f"app exit after ctrl+c: {quit_code if quit_code is not None else 'did not exit; killed'}")
    log.write(f"kitty commands: {kitty.commands}, images: {list(kitty.images)}\n")
    log.close()
    if not kitty.images:
        print("no frame captured; see frame.log", file=sys.stderr)
        return 1
    iid = getattr(kitty, "last", next(iter(kitty.images)))
    w, h, img = kitty.images[iid]
    write_png(args.out, bytes(img), w, h)
    print(f"wrote {args.out} ({w}x{h})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
