# Wuxia Arena • Private room server

## Vercel room codes

The website serves the game and a Node WebSocket relay at the same origin. The default region is Mumbai (bom1). No secrets are required. The production build uses node build.cjs --relay. Opening a downloaded file directly keeps the original PeerJS flow. The Python server below selects its own endpoint.

After deploying, open /api/duel to check that the function is present. A successful HTTP response only checks routing. To test WebSockets, open the same production URL on two devices, keep one on Wi-Fi, and turn Wi-Fi off on the other. Use the room code option with **Server relay** visible. Ready up, exchange hits, and check that both players see the same score. If /api/duel returns HTML or a 404, check the Vercel project root and build settings. If it returns JSON but a room never opens, check the function logs for WebSocket upgrade errors.

Room codes expire after four minutes if empty. The relay limits each room to two players, rejects cross-origin connections, and caps message rates and sizes. The browsers hold the game state. Before the five-minute function limit, both players reconnect using a private session token and replay only missing messages. A long outage or a page reload ends the match. Server usage counts toward the project's Vercel plan.

Each function instance has its own room list. The client retries a join that lands on a different instance. If the instance split persists, a valid code can still be missed. For larger deployments use a shared room registry and message broker, or run the single-process Python server below. See [Vercel WebSockets](https://vercel.com/docs/functions/websockets).

### Latency and fallback

Hosted room codes use the relay by default. When both players opt in, the relay also passes the data-only WebRTC offer and answer. Direct input copies carry up to three preceding ticks so the game can recover from a dropped packet. Tick numbers discard duplicate inputs. The reliable copy continues through the relay in parallel. Direct play can expose network addresses to the other player and uses Google STUN. A lower ping is possible when that route is faster. An extended relay outage can still interrupt the match.

## Optional Python room server

To serve both the game and its relay from one Python process, build the game with node build.cjs, then run these commands in the same folder with Python 3.10 or later.

```sh
python -m pip install -r requirements.txt
python server.py
```

Open [the local game](http://127.0.0.1:8080/) for a check on the same computer. Two windows can connect to one room. Stop the server with Ctrl+C.

### Two computers on one network

Bind the server to the host's LAN address. For example, if the host is 192.168.1.24, run `python server.py --host 192.168.1.24`. Both players open `http://192.168.1.24:8080/` on that network. Replace the example address with the host's address. Connect through the browser page served by Python, as double-clicking the HTML selects the peer-to-peer edition.

### Internet hosting

Use a Python web host that supports long-lived WebSockets. Install the requirements and start `python server.py --host 0.0.0.0` with the platform's PORT environment variable. Use one process and one instance. The TLS proxy must preserve the original Host header and support WebSocket upgrades under `/duel/`. Both players use the same HTTPS URL. No external database or account is needed.

The server serves only the game at the root and handles room connections. Rooms live in memory. An empty room expires after ten minutes, a session ends after two hours and a disconnect closes the room. The relay accepts two players per code. Keep access limited to trusted players. This package does not include public matchmaking or managed hosting.

## Online PvP

Open the same edition of the game in both browsers. Choose **Online PvP**, enter a fighter name if desired, then choose a fighting style. This selection uses your unlocked gear for the duel and leaves your usual equipment unchanged.

1. One player chooses **Create room** and privately shares the eight-character code. Keep the game open.
2. The other player enters that code under **Join a room** and selects **Join room**.
3. Check your opponent's name and style. Both players select **Ready up**. Fight with the regular keyboard or touch controls. **C** changes only your own camera.
4. Both players choose **Next round** after each bout. Two wins decide the match. A simultaneous knockout replays that round. Both players can agree to a rematch.

Your fighter wears jade and your opponent wears red. Both start with 273 HP and 35 Qi. Ping appears below the round counter. The game previews local actions while waiting for input. Damage and round results use confirmed inputs. Keep the window active. Match options do not pause a live duel. On the Python server a disconnect ends the room. These private matches have no rankings, rewards or campaign consequences.

### Connection options

- **Standalone file.** Creating or joining a room loads the PeerJS 1.5.5 browser client from cdnjs and contacts its public signaling service. Campaign and Survival work without any network connection. Each player needs their own copy of the file.
- **Direct invite.** When the room service is unavailable, both choose **Use a direct invite instead**. The host selects **Create invite** and sends the entire invite. The guest pastes it, selects **Generate reply** and sends the whole reply back. The host pastes it and chooses **Connect**. These private codes expire after four minutes. Direct mode uses browser WebRTC with Google STUN and needs no third-party script. A restrictive network can block peer-to-peer connections.
- **Optional room server.** When opened from the included Python server, room codes connect via a WebSocket relay on that server. Both players open the same server address. Use this option if direct connections fail. On a hosted address the browser creates a separate local save.

Share codes only with someone you trust. Peer-to-peer play can reveal network addresses to the other player. The room protocol exchanges the chosen display name, equipped style, readiness, controls, timing and round results. It does not request microphone, camera or login access. Matches are intended for friendly play. A modified client is not a trusted competitive referee.
