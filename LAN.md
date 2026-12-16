# Fugue LAN · Breakwater

## Manual links

On the title screen choose Co-op or press C. The host makes a fresh invite for each guest. Open the invite, create a reply, and send it back to the host to paste into the same tab. A reply opened in a second tab in the same browser profile can also reach the host automatically.

For offline files, all players must open the same HTML build and paste the entire connection code starting with #crew= into Co-op. Direct mode has no relay and works best on one trusted LAN.

## Optional LAN relay

On a trusted network, open **Host LAN.command** on the Mac with the ready-to-play package. Node.js 22 or newer is needed only on the host. On other systems run `node lan.mjs --lan` and open the host URL printed in the terminal. Keep the terminal and host browser tab open while playing.

1. Click **Copy guest link** and give it to up to three other players. Keep the host URL private. If the Mac has several network adapters, the terminal lists alternate guest links.
2. Guests open the link in a browser on the same LAN. Click the canvas once for sound. Use the same browser version when possible.
3. The host chooses a difficulty and presses Enter. Each pilot has an identifying number and color. Use WASD or arrows, hold Shift to focus, and press X for a shared pulse. Touchscreens support dragging and a Pulse button.
4. Fly over a teammate's countdown to revive them. They also return after six seconds if anyone is still flying. When the whole crew is down, the host can continue with Enter.
5. The host pauses with Escape and resumes with Escape or Enter. While paused, Q returns everyone to the lobby. Ctrl+C in the terminal shuts down the room.

For solo play or to watch a saved replay, open **target/Breakwater.html** directly. On desktop, use **Save run** at a continue or clear screen and **Open run** in the same standalone build. A recording contains all pilots' inputs.

## Network design

One process hosts one room. By default `node lan.mjs` listens on loopback for testing. The launcher passes `--lan` to listen on IPv4 interfaces. The server uses plain HTTP and WebSocket for lobby and signaling. Keep this on a trusted LAN. No public matchmaking service or port forwarding is needed. Only people with the current guest link should join. Stop the process to invalidate the links.

Guests attempt one ordered, reliable WebRTC data channel each to the host. At launch, each pair uses its direct link if both endpoints are ready, or sends packets through the local WebSocket server. The transport stays fixed for that flight. The lobby shows Direct, LAN relay or Mixed. To force relay, insert `?relay` immediately before the # in the host URL before opening it.

The host samples the most recent inputs at 60 Hz. Each pilot occupies a byte of one 32-bit frame. The host sends the numbered frame to everyone. Guests advance only on receipt. Guest controls expire after 450 ms without an update. A simulation digest is checked every 120 ticks and at each continue or finish. A detected mismatch or disconnect returns the group to the lobby. Rejoin between flights. There is no host migration, rollback or mid-flight resync. A hidden host tab can stall play.

Level authors can iterate over `s.players` for snapshots with zero-based id, position, down and guard timers in ticks, and hit count. The original `s.player` accessor still returns P1. The shared shadow follows the first active pilot.

## From source

Install stable Rust with the wasm32-unknown-unknown target and Node.js 22+. Run `npm ci`, `cargo fmt --check`, `npm test`, then `npm run lan`. The local server uses ws. TypeScript and playwright-core are development dependencies. There are no required secrets. Optional environment settings are listed in .env.example.

`npm run test:network` exercises direct and forced relay modes in Chrome on loopback. Set CHROME to your Chrome executable outside macOS. Use `FULL=1 npm run test:network` for automated clears with multiplayer replay checks. For smaller rooms use `node level/network.cjs 2` or `node level/network.cjs 3 relay`.
