"""Private Wuxia Arena rooms. Run alongside Wuxia-Arena.html with Python 3.10+."""
import argparse
import asyncio
import os
import re
from pathlib import Path
from urllib.parse import urlsplit

from aiohttp import WSMsgType, web

ROOT = Path(__file__).resolve().parent
GAME = ROOT / "Wuxia-Arena.html"
if not GAME.is_file():
    GAME = ROOT / "dist" / "index.html"


class Room:
    def __init__(self, owner):
        self.owner = owner
        self.guest = None

    async def stop(self):
        for client in (self.owner, self.guest):
            if client is not None and not client.closed:
                await client.close()


def application(path=GAME):
    html = Path(path).read_bytes()
    marker = b"const arenaRelay=false"
    if html.count(marker) != 1:
        raise ValueError("Use the matching PvP edition of Wuxia-Arena.html")
    html = html.replace(marker, b"const arenaRelay=true")
    rooms = {}

    async def index(request):
        return web.Response(body=html, content_type="text/html", charset="utf-8",
                            headers={"Referrer-Policy": "no-referrer", "Cache-Control": "no-cache"})

    async def relay(request):
        origin = urlsplit(request.headers.get("Origin", ""))
        if origin.scheme not in {"http", "https"} or origin.netloc.lower() != request.host.lower():
            raise web.HTTPForbidden()
        code, role = request.match_info["code"], request.match_info["role"]
        if not re.fullmatch(r"[A-HJ-NP-Z2-9]{8}", code) or role not in {"host", "join"}:
            raise web.HTTPBadRequest()

        ws = web.WebSocketResponse(max_msg_size=2048, heartbeat=12, compress=False)
        await ws.prepare(request)
        room = rooms.get(code)
        if role == "host" and (room or len(rooms) >= 120):
            await ws.close(code=4001, message=b"Room unavailable")
            return ws
        if role == "join" and (not room or room.guest or room.owner.closed):
            await ws.close(code=4002, message=b"Unknown or full room")
            return ws

        if role == "host":
            rooms[code] = room = Room(ws)
        else:
            room.guest = ws
        try:
            if role == "host":
                await ws.send_str("waiting")
            else:
                await room.owner.send_str("paired")
                await ws.send_str("paired")
            loop = asyncio.get_running_loop()
            start = window = loop.time()
            count = 0
            while not ws.closed:
                now = loop.time()
                if now - start > 7200 or (room.guest is None and now - start > 600):
                    break
                try:
                    msg = await ws.receive(timeout=20 if room.guest else 30)
                except asyncio.TimeoutError:
                    if room.guest is None:
                        continue
                    break
                if msg.type != WSMsgType.TEXT or not msg.data.startswith("["):
                    break
                if loop.time() - window >= 1:
                    window, count = loop.time(), 0
                count += 1
                if count > 150 or len(msg.data) > 768:
                    break
                peer = room.guest if role == "host" else room.owner
                if peer is None or peer.closed:
                    break
                await asyncio.wait_for(peer.send_str(msg.data), timeout=3)
        except (ConnectionError, asyncio.TimeoutError):
            pass
        finally:
            if rooms.get(code) is room:
                del rooms[code]
            await room.stop()
        return ws

    async def cleanup(app):
        await asyncio.gather(*(room.stop() for room in list(rooms.values())))
    app = web.Application()
    app.router.add_get("/", index)
    app.router.add_get("/duel/{role}/{code}", relay)
    app.on_shutdown.append(cleanup)
    return app


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Wuxia Arena room server")
    parser.add_argument("--host", default=os.getenv("HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.getenv("PORT", 8080)))
    args = parser.parse_args()
    web.run_app(application(), host=args.host, port=args.port, access_log=None)
