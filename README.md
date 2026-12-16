# Breakwater

**MADE WITH CHATGPT**

**Two to four pilots** · Select **Co-op** or press **C**. No installation is needed for direct play.

1. The host selects **Create invite**, copies the link and sends it privately to one friend. Keep the original tab open.
2. The guest opens the invite, clicks **Create reply**, copies the reply link and sends it back.
3. The host pastes the reply into the original tab and selects **Connect pilot**. Repeat with a fresh invite for each additional pilot.
4. Return to the lobby and start the flight. Fly over a downed pilot’s timer to revive them.

Manual links contain WebRTC connection details. Share them only with trusted players. Use the same game build and preferably the same Wi-Fi. There is no external signaling service, STUN server or relay in manual mode. Networks that isolate devices can prevent direct connections. If direct play fails, the [optional LAN host](LAN.md) supports local packet relay.

**[Play in your browser](https://unity-environmental-university.github.io/breakwater/)** · One level, about two minutes, three difficulties. Try **Current** first.

Press **Enter** to launch. Move with **WASD** or the **arrow keys**, hold **Shift** for fine movement, and press **X** to pulse when the meter is full. Your ship fires automatically. **Esc** pauses. On a touchscreen, drag to steer.

## How we got here

This started with a conversation between a programmer who worked on *Jamestown: Legend of the Lost Colony* and OpenAI Codex. We went back through old design decisions, from how a camera comes to a stop to how a screen full of bullets can leave a surprisingly inviting path through it.

The programmer called the pieces “Legos.” A timer can fire an arc. A callback can vary the speed along it. One number can change which bullets are missing on each difficulty. With a few pieces like that, writing an attack starts to feel like choreography.

We built a little engine called Fugue to play with that approach. Rust runs the simulation in WebAssembly. TypeScript schedules the action. Then came the challenge for Codex. Write a whole level that expresses one idea. Hide the idea in ROT13 until someone has played it.

Breakwater uses original code, canvas drawings and synthesized sound. No Jamestown code or assets are included.

<details>
<summary><strong>After playing · What the level was about</strong></summary>

The red ship retraces your flight two seconds late. At first, the place where you were safe becomes the source of the next attack. You learn to leave.

Then the ship changes sides. It still follows exactly the same rule. Now it fires with you and clears bullets around itself. Suddenly there's a reason to double back. A dodge you made in a panic two seconds ago can save you twice.

The hidden note ended with this thought.

> I like that there's a little bit of co-op in a single-player game. And I like the possibility that, for a few seconds, you might be grateful to the person you were two seconds ago.

The programmer who played it blind came back with a different word. **Acceptance.** They'd discovered they could sit still and be one with the other ship for a while.

That's where the two readings meet. You can learn to be grateful to the person you were, even if all they were doing was trying to get through the next two seconds.

</details>

## Source

Use Node.js 22 or newer and stable Rust with rustup.

```sh
rustup target add wasm32-unknown-unknown
npm ci
npm test
```

Open `target/Breakwater.html` in a browser. The game needs no server, keys or environment variables. Use `npm run build` to rebuild it without testing.

- [Level script](level/score.ts) schedules waves and boss phases.
- [Renderer](level/paint.ts) draws the scenery and ships.
- [Player](level/play.ts) handles the controls, audio and replay recorder.
- [Runtime](studio/runtime.ts) runs timed callbacks and camera motion.
- [Simulation](src/lib.rs) moves bullets and resolves collisions.

The desktop recorder can save a run at the continue screen or after a clear. Open the JSON file in the same build to replay it and check the final simulation digest.
