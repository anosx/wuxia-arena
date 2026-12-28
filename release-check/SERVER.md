# Wuxia Arena • Private room server

This optional package contains the game and a two-player WebSocket relay. For ordinary friend codes just open the standalone HTML file. To route play through a server, extract the package and run these commands inside the extracted folder with Python 3.10 or later.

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

Your fighter wears jade and your opponent wears red. Both start with 273 HP and 35 Qi. Ping appears below the round counter. The game waits for missing input instead of guessing. Keep the window active. Match options do not pause a live duel. A disconnect ends the room. These private matches have no rankings, rewards or campaign consequences.

### Connection options

- **Standalone file.** Creating or joining a room loads the PeerJS 1.5.5 browser client from cdnjs and contacts its public signaling service. Campaign and Survival work without any network connection. Each player needs their own copy of the file.
- **Direct invite.** When the room service is unavailable, both choose **Use a direct invite instead**. The host selects **Create invite** and sends the entire invite. The guest pastes it, selects **Generate reply** and sends the whole reply back. The host pastes it and chooses **Connect**. These private codes expire after four minutes. Direct mode uses browser WebRTC with Google STUN and needs no third-party script. A restrictive network can block peer-to-peer connections.
- **Optional room server.** When opened from the included Python server, room codes connect via a WebSocket relay on that server. Both players open the same server address. Use this option if direct connections fail. On a hosted address the browser creates a separate local save.

Share codes only with someone you trust. Peer-to-peer play can reveal network addresses to the other player. The room protocol exchanges the chosen display name, equipped style, readiness, controls, timing and round results. It does not request microphone, camera or login access. Matches are intended for friendly play. A modified client is not a trusted competitive referee.
