# SkiSim

A skiing and snowboarding game that runs from one HTML file, built with three.js. It has four real resorts and no score. `README.md` says what's in it.

This is a small project tracked in Project Hub under the key SKI. Its tickets, requirements and decisions are there.

## Build and check

- `npm install`, then `npm run build`. That writes `dist/skisim.html`, the file people play, so it's in git.
- After changing a shader, build first and then run `npm run check`, because it opens the built file. It needs Playwright, which isn't in `package.json`.

## Always

- Update `README.md` before you push a finished change.
- Credit every sound, texture and model you add, and use only free ones. Sounds go in `licenses/sounds.txt`.

## Never

- Use more than 16 textures in a shader. Software drawing allows 32, so a test can pass while players see no ground.
- Let anything from Go crazy into Just ski, such as fights or charging creatures. Rare, harmless creatures belong in both.
- Use the resorts' logos or trail map artwork, or the red cross emblem.
- Delete `data/work`, if it's there. It holds temporary files that git ignores.
