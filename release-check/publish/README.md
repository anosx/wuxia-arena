# Wuxia Arena

Run `node build.cjs` from the repository root, then open **dist/index.html** in a current browser. It contains the full game, artwork, audio and engine. No package installation or local server is needed. Touch devices have a virtual stick and five combat buttons.

## Deploy on Vercel

1. Open [Vercel New Project](https://vercel.com/new) and import the GitHub repository. Grant the Vercel GitHub app access to this repository if prompted.
2. Use the included vercel.json settings with the Other framework preset. Clear old dashboard overrides for the install command, build command and output directory. Vercel installs the ws dependency, builds the game, and serves /api/duel with Fluid compute.
3. Open /api/duel on the live domain. The response should show service "wuxia-duel" and status "ok". Refresh the game on both devices and check for **Server relay** under **Online PvP**.

Use **Create room** and **Join room** for Wi-Fi versus mobile data. Both players connect to the same domain over secure WebSockets. No TURN keys or router changes are required. Direct invites still use WebRTC. See [SERVER.md](SERVER.md) for testing and hosting limits. Campaign and Survival work offline.

## Play

| Control | Action |
| --- | --- |
| W and S | Advance toward the opponent or retreat |
| A and D | Circle left or right. The shoulder camera follows the opponent |
| Arrow keys | Same movement as WASD |
| J | Chain three light attacks from the equipped weapon or fist style |
| K | Alternate between two heavy strikes to drain guard |
| Space | Hold to guard or tap before impact to parry |
| Shift | Dodge in the current direction or retreat from rest |
| L | Use your martial art at 100 Qi |
| C | Switch between Steady and Shoulder view |
| Esc | Pause, adjust music and effects volume or return |
| M | Mute or restore all audio |

In Campaign, face ten masters and win two rounds against each. A tied match goes to a third round. Both fighters start each round with full health and reset Qi. The last master has a second phase below half health. First clears pay 40 Jade in chapter one and 5 more per chapter, reaching 85 in the last chapter. Replay victories pay 10. Rounds alone give no reward.

In Survival, fight one round per master with full health at the start of each. Losing or leaving ends the run. The next attempt begins with the first master. Wins pay 10 Jade each, with 40 for the boss. Earned Jade, gear and the best streak persist. Survival never unlocks or resets campaign chapters.

New players start with zero Jade, the Jian and Fists. Open Armory, select Fists and equip Wing Chun or Drunken Fist. Each of the other nine weapons supplies its own move list. The Armory shows the three-hit combo, the two heavy attacks and the Qi art before purchase. Gear changes technique and reach. The movement speed and attack cycles are shared. Three light hits deal 8, 9 and 14, either heavy deals 19 and a full Qi art deals 40 across its contacts before blocking or other defenses.

Steady view uses a fixed camera angle and holds the shot in the center. The camera stays locked for normal movement. A fighter approaching the frame edge triggers a smooth pan, then the shot locks again. The courtyard and mountains stay fixed. Use C or the pause menu to switch to Shoulder view. Neither view uses head bob, screen shake or impact zoom.

The original score, *Plum on the Ridge*, starts on interaction. Plucked strings, flute and bowed strings continue across rounds. Percussion enters in a fight, with extra drums during the final chapter. Music and effects levels are saved independently.

The painted rings on the floor are landmarks. You can move past them freely. Red circles show the current range of incoming Qi attacks. At 26% health a master starts a unique last stand. Listen for the gong and watch the warning bar. Retreat, then dodge as the bar fills. The master can advance again between hits. Their guard drops after the last strike, leaving time to counter.

Progress uses local browser storage under `wuxia.arena.v1`. Reopen the same file in the same browser profile. Private browsing, clearing site data, moving the file or switching browsers can make an existing save unavailable.

## Online PvP

Open the same edition of the game in both browsers. Choose **Online PvP**, enter a fighter name if desired, then choose a fighting style. This selection uses your unlocked gear for the duel and leaves your usual equipment unchanged.

1. One player chooses **Create room** and privately shares the eight-character code. Keep the game open.
2. The other player enters that code under **Join a room** and selects **Join room**.
3. Check your opponent's name and style. Both players select **Ready up**. Fight with the regular keyboard or touch controls. **C** changes only your own camera.
4. Both players choose **Next round** after each bout. Two wins decide the match. A simultaneous knockout replays that round. Both players can agree to a rematch.

Your fighter wears jade and your opponent wears red. Both start with 273 HP and 35 Qi. Ping appears below the round counter. The game previews movement and attacks for up to 14 frames while waiting for input. Damage and the final score use confirmed inputs. Longer network interruptions can still pause the fight. Keep the window active. Match options do not pause a live duel. The Vercel relay tries to recover brief disconnects. Leaving, refreshing, or a prolonged outage ends the room. These private matches have no rankings, rewards or campaign consequences.

### Connection options

- **Vercel room codes.** Input and lobby messages go through the game server. Both players need the same live URL. Keep the room code private and join within four minutes.
- **Optional lower ping.** Before creating or joining a hosted room, both players can check **Try lower ping with a direct connection**. Use it only with a trusted opponent. Each browser shares network addresses with the other player and uses Google STUN. The game attempts a data-only WebRTC connection. Both routes carry the same controls, and the relay stays available when direct packets are late, missing, or blocked. The HUD shows **Direct** or **Relay** with the measured round-trip time for that route.
- **Standalone file.** Creating or joining a room loads the PeerJS 1.5.5 browser client from cdnjs and contacts its public signaling service. Campaign and Survival work without any network connection. Each player needs their own copy of the file.
- **Direct invite.** When the room service is unavailable, both choose **Use a direct invite instead**. The host selects **Create invite** and sends the entire invite. The guest pastes it, selects **Generate reply** and sends the whole reply back. The host pastes it and chooses **Connect**. These private codes expire after four minutes. Direct mode uses browser WebRTC with Google STUN and needs no third-party script. A restrictive network can block peer-to-peer connections.
- **Optional room server.** When opened from the included Python server, room codes connect via a WebSocket relay on that server. Both players open the same server address. Use this option if direct connections fail. On a hosted address the browser creates a separate local save.

Share codes only with someone you trust. Peer-to-peer play can reveal network addresses to the other player. The room protocol exchanges the chosen display name, equipped style, readiness, controls, timing and round results. It does not request microphone, camera or login access. Matches are intended for friendly play. A modified client is not a trusted competitive referee.

## Development

Run `node build.cjs` to rebuild. Run `node test.cjs` for combat simulations, `node modes.test.cjs` for equipment and match progression, `node online.test.cjs` for paired PvP simulations and `node motion.test.cjs` for pose, camera, finisher and audio checks. These simulation tests need no packages. To also test the WebSocket server, install dependencies with npm install and run npm test.

The geometry and props are in src/models.js. The fixed-length joint solver, foot placement, hit reactions and combat poses are in src/motion.js. The timeline in src/combat.js drives poses, contact and sound cues. The build generates the original effects with foley.cjs and instrument samples with instruments.cjs. The score in src/score.js schedules phrases on the audio clock. The Web Audio mixer in src/audio.js adds spatial panning, early reflections and ambience. The arena uses Three.js r170 (MIT, see src/license.txt), with a CPU renderer for systems without WebGL 2. The two illustrations in src are base64-encoded PNG files.
