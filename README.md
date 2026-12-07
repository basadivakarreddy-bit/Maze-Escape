# MAZE ESCAPE: THE LOST LABYRINTH

A browser-based first-person forest maze prototype built with Vite, TypeScript and Three.js.

## Phase 1 features
- Procedurally generated, solvable DFS maze.
- First-person mouse-look with Pointer Lock.
- WASD / arrow-key movement and sprint.
- Wall collision.
- Mobile virtual joystick and touch-look.
- Timer, pause/resume, restart and exit detection.
- Atmospheric forest palette, fog, shadows, procedural moss texture and perimeter trees.
- Rapier 3D initialized as the physics foundation for Phase 2.

## Requirements
- Node.js 20+
- npm

## Run locally
```bash
npm install
npm run dev
```
Open the local URL printed by Vite (usually http://localhost:5173).

## Production build
```bash
npm run build
npm run preview
```

## Antigravity workflow
1. Open Antigravity.
2. Open this extracted `maze-escape` folder.
3. Open the integrated terminal and run `npm install`.
4. Run `npm run dev`.
5. Use the browser preview to test desktop and mobile layouts.
6. Continue development from `docs/ROADMAP.md`.

## Controls
Desktop: WASD / arrows to move, mouse to look, Shift to sprint, Esc to release pointer and pause.
Mobile: left virtual joystick to move; drag the right side of the screen to look.

## Architecture
- `src/main.ts` — renderer, scene, player controls, UI, collision and game loop.
- `src/maze.ts` — randomized depth-first maze generation.
- `src/style.css` — menus, HUD and touch controls.
- `public/` — future models, textures and audio.

## Important Phase 1 note
The maze is generated at runtime and all wall segments are collidable. Rapier is installed and initialized, but player movement currently uses a lightweight grid/box collision system to keep the first playable build responsive. Phase 2 will migrate moving-body and interaction physics to Rapier and add the key/door/puzzle systems.

## Deployment
Import the repository into Vercel. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.
