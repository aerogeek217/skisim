# Skisim

A skiing and snowboarding simulator with four real resorts: Breckenridge, Granite Peak, Jackson Hole and Zermatt. There's no score and no clock. You pick a run, take in the view, and ride the lift back up.

![The Matterhorn from above Trockener Steg at Zermatt](docs/pictures/zermatt.jpg)

![Sunrise from the top of Imperial at Breckenridge](docs/pictures/sunrise.jpg)

![Carving down Springmeier](docs/pictures/carving.jpg)

![Skiing Cashier with a ski school close behind](docs/pictures/company.jpg)

![Plowing through a lift line, with skiers and snowboards in the air](docs/pictures/pileup.jpg)

| Jackson Hole | Granite Peak |
| --- | --- |
| ![Dawn over the valley at Jackson Hole, with the red tram on its way up](docs/pictures/jackson-hole.jpg) | ![A busy morning on Exhibition at Granite Peak](docs/pictures/granite-peak.jpg) |

| Peak 8 base | You might run into someone |
| --- | --- |
| ![Lift line at the Peak 8 base](docs/pictures/peak-8-base.jpg) | ![A yeti standing on a groomed run](docs/pictures/yeti.jpg) |

## Play it

The whole game is one file: [`dist/skisim.html`](dist/skisim.html). Download it, then open it in a recent version of Chrome, Edge, Firefox or Safari. It's about 53 MB and works without an internet connection.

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

- Four real resorts, each with its own terrain, runs, lifts, village and painted trail map. Pick one when you start, or change resort from the menu.
  - Breckenridge, Colorado: five peaks, with bowls above the trees.
  - Granite Peak, Wisconsin: short, quick runs through bare maples.
  - Jackson Hole, Wyoming: steep and wild, with the red tram to the top.
  - Zermatt, Switzerland: long red runs, glaciers and the Matterhorn.
- Gondolas, chairlifts, T-bars, magic carpets and big cable cars. You can ride every one of them.
- Smooth groomed runs, half-groomed runs, bumps, and powder nobody has touched. Which runs are groomed is our best guess, not the resort's nightly report.
- Skis and snowboards, which handle differently, on powder, packed snow or hardpack.
- Rollers and bumps that send you flying if you hit them with some speed.
- People you can plow into. They scream, tumble, lose their skis and knock each other over, then get up and tell you what they think. You can turn this off in Settings.
- Lift ropes, signs, ski racks and snowmen that all come apart when you hit them, and trees that whip, crack and dump their snow on you.
- Sunrise to starlight, with weather you can change whenever you like.
- Plenty of other skiers and riders, ski school groups, lift crews, ski patrol, groomers and an avalanche dog.
- Foxes, snowshoe hares, mountain goats, moose, deer and a grizzly bear, depending on where you are.
- A yeti, an abominable snowman, Wisconsin's own Hodag and a few others. They're harmless, and they aren't always easy to find.
- A camera, instant replay, and a logbook that remembers where you've been.

## Build it yourself

You'll need [Node.js](https://nodejs.org).

```bash
npm install
```

```bash
npm run build
```

That writes `dist/skisim.html`. If you change any shaders, run `npm run check` afterwards. It needs [Playwright](https://playwright.dev), and it makes sure the game stays within what every graphics card supports. The mountain data is already in `data/pkg`, so there's nothing else to download. The scripts in `tools` are the ones used to prepare that data, sculpt the animals and riders, and test the game.

[`docs/original-prompt.md`](docs/original-prompt.md) is the description the game was built from.

## Credits

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
- Elevation and aerial photos from the U.S. Geological Survey's National Map
- Zermatt's elevation and aerial photos © [swisstopo](https://www.swisstopo.admin.ch)
- Distant mountains from Mapzen Terrain Tiles
- Textures from [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com)
- Built with [three.js](https://threejs.org)
- Voices, breaking branches and other knocks from [Freesound](https://freesound.org) and [OpenGameArt](https://opengameart.org), all in the public domain
- Fonts: National Park, Holtwood One SC, Nothing You Could Do and Caveat

The licenses for three.js and the fonts are in [`licenses`](licenses), along with a list of every recording and who made it.

This is a fan project. It isn't affiliated with or endorsed by any of the resorts in it. Don't use it to find your way around the real mountains.
