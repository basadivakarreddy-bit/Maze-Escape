# Antigravity handoff

Open this project folder in Google Antigravity. Run `npm install`, then `npm run dev`.

## Agent brief

You are the lead Three.js game engineer for MAZE ESCAPE: THE LOST LABYRINTH. Preserve the existing Vite + TypeScript architecture and build incrementally. Do not replace the playable game with a static Spline embed.

### Current playable scope
- Procedural DFS forest maze with a guaranteed path from cell (0,0) to the opposite corner.
- First-person mouse-look, WASD/arrow movement, sprint, wall collision, timer, pause/restart and win detection.
- Mobile joystick and right-side touch look.
- Procedural forest dressing, fog, lighting and moss texture.

### Immediate tasks
1. Install dependencies and run `npm run build`; fix any compile errors before changing gameplay.
2. Run the game in a browser and verify pointer lock, movement, collision, maze solvability, exit detection, mobile joystick and touch-look.
3. Fix the entrance/exit presentation: create a clear opening/marker that matches the actual maze boundary and ensure the player starts in a traversable cell.
4. Add a minimap overlay with player position, discovered cells and exit marker.
5. Replace the temporary grid collision with Rapier's character controller only after the current controls are verified.
6. Keep the forest scene performant: instance repeated foliage/rocks, use texture atlases, limit shadow-casting lights and expose graphics quality presets.
7. Add automated tests for maze connectivity and route existence.

### Constraints
- Keep the game browser-first and responsive on desktop and mobile.
- Keep gameplay logic separate from rendering and UI.
- Use GLB assets from Blender or Spline as optional assets; procedural generation must remain the fallback.
- Spline is for authoring individual environment assets and visual prototypes. Three.js remains the runtime renderer and owns procedural maze geometry, controls, collision, game state and HUD.
- Do not claim a feature is complete until it has been exercised in the browser.
