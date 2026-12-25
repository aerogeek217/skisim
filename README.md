# Skisim

A skiing and snowboarding simulator set at Breckenridge, Colorado. There's no score and no clock. You pick a run, take in the view, and ride the lift back up.

![Sunrise from the top of Imperial](docs/pictures/sunrise.jpg)

![Carving down Springmeier](docs/pictures/carving.jpg)

![Skiing Cashier with a ski school close behind](docs/pictures/company.jpg)

![Plowing through a lift line, with skiers and snowboards in the air](docs/pictures/pileup.jpg)

| Peak 8 base | You might run into someone |
| --- | --- |
| ![Lift line at the Peak 8 base](docs/pictures/peak-8-base.jpg) | ![A yeti standing on a groomed run](docs/pictures/yeti.jpg) |

## Play it

The whole game is one file: [`dist/breckenridge.html`](dist/breckenridge.html). Download it, then open it in a recent version of Chrome, Edge, Firefox or Safari. It's about 20 MB and works without an internet connection.

A computer with a real graphics card will give you the best picture. The game picks its own graphics level and adjusts if things get slow, and you can also set it yourself in Settings.

## Controls

| Key | What it does |
| --- | --- |
| A and D, or left and right arrows | Steer |
| W or up arrow | Speed up |
| S or down arrow | Slow down |
| Space | Jump, or get up after a fall |
| Shift | Grab (in the air) |
| E | Ride a lift, or say hi |
| B | Safety bar |
| C | Change camera |
| M | Trail map |
| T | Find a way down |
| V | Sit back and watch |
| P | Take a photo |
| R | Instant replay |
| Esc | Menu |

You can change any of these in Settings. Game controllers and touch screens work too.

## What's in it

- The real mountain, from Peak 6 to Peak 10, with its named runs and all 33 lifts. You can ride every one of them.
- Skis and snowboards, which handle differently, on powder, packed snow or hardpack.
- Rollers and bumps that send you flying if you hit them with some speed.
- People you can plow into. They scream, tumble, lose their skis and knock each other over, then get up and tell you what they think. You can turn this off in Settings.
- Lift ropes, signs, ski racks and snowmen that all come apart when you hit them, and trees that whip, crack and dump their snow on you.
- Sunrise to starlight, with weather you can change whenever you like.
- Plenty of other skiers and riders, ski school groups, lift crews, ski patrol, groomers and an avalanche dog.
- Foxes, snowshoe hares, mountain goats, moose and a grizzly bear.
- A yeti, an abominable snowman and a few others. They're harmless, and they aren't always easy to find.
- A camera, instant replay, and a logbook that remembers where you've been.

## Build it yourself

You'll need [Node.js](https://nodejs.org).

```bash
npm install
```

```bash
npm run build
```

That writes `dist/breckenridge.html`. If you change any shaders, run `npm run check` afterwards. It needs [Playwright](https://playwright.dev), and it makes sure the game stays within what every graphics card supports. The mountain data is already in `data/pkg`, so there's nothing else to download. The scripts in `tools` are the ones used to prepare that data, sculpt the animals and riders, and test the game.

[`docs/original-prompt.md`](docs/original-prompt.md) is the description the game was built from.

## Credits

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
- Elevation and aerial photos from the U.S. Geological Survey's National Map
- Distant mountains from Mapzen Terrain Tiles
- Textures from [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com)
- Built with [three.js](https://threejs.org)
- Voices, breaking branches and other knocks from [Freesound](https://freesound.org) and [OpenGameArt](https://opengameart.org), all in the public domain
- Fonts: National Park, Holtwood One SC, Nothing You Could Do and Caveat

The licenses for three.js and the fonts are in [`licenses`](licenses), along with a list of every recording and who made it.

This is a fan project. It isn't affiliated with or endorsed by Breckenridge Ski Resort. Don't use it to find your way around the real mountain.
