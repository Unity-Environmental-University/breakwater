# Breakwater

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

[Browse the original implementation and build instructions](https://github.com/Unity-Environmental-University/breakwater/pull/1/files). The game runs locally in a single HTML file. It needs no account, server, keys or environment variables.
