# Build a skiing simulator set at Breckenridge

Build a skiing and snowboarding simulator that runs in a web browser from a single HTML file. The point is to enjoy being on a beautiful mountain: the light, the snow, the quiet of a chairlift, the feel of a good turn. It isn't a scored game. There are no points, no countdowns, no missions and no way to lose.

Two things matter more than everything else, in this order:

1. **It has to look stunning.** Someone who opens it should want to take a screenshot in the first ten seconds.
2. **Turning has to feel good.** Going down an empty groomed run should be satisfying with nothing else going on.

If time or performance forces a choice, protect those two and cut something else.

## The mountain

Use the real Breckenridge: all five peaks (6, 7, 8, 9 and 10), the town below, and the ranges around it. Build it from real data so that someone who has skied there recognizes it.

- **Ground shape:** U.S. Geological Survey elevation data (the 3DEP image service at `elevation.nationalmap.gov`). Use roughly 10-metre detail across the whole area and 1 to 3 metres on the ski terrain. For the far horizon, use coarser data reaching at least 40 km out, so the views from the top are right: Bald Mountain across the valley, Quandary Peak to the south, Lake Dillon to the north, Grays and Torreys to the east.
- **Lifts, runs, forest, roads and buildings:** OpenStreetMap. Download it in small boxes, because larger ones are refused. The west edge of this area includes part of Copper Mountain, so leave out Copper's lifts and runs.
- **Winter, not summer:** the elevation data shows bare summer ground. Lay a snowpack over it that fills gullies and softens rocks, with drifts on the sheltered sides of ridges and thin, scoured snow on the exposed sides.

The mountain should change as you go down: open, windblown bowls at the top, then small twisted trees at the treeline, then deep forest with runs cut through it, then the base villages and the town.

Keep all the Breckenridge data separate from the simulator itself. Breckenridge is the first mountain, and adding another should mean adding data, not rewriting code.

## How it should look

Aim for the look of a great ski film shot on a clear cold morning.

**Snow** fills most of the screen, so spend the most effort here.
- Shadows on snow are blue, not grey. Low sun should glow slightly through the edges of drifts and ridges.
- Fresh snow sparkles, and the sparkle shifts as you move without flickering or crawling.
- You can tell the kinds of snow apart by eye: fresh corduroy, deep powder, shiny wind-scraped ice, chopped-up afternoon snow, moguls, and wind ripples above the trees.
- Skis and boards leave real grooves with depth and lit edges. They stay for the whole session, so you can look up from the lift and find your own tracks.
- Hard turns throw up snow that catches the sun. Powder billows and hangs in the air.

**Light and sky**
- Put the sun where it really is for the date and time. These slopes face mostly east, so sunrise hits them head-on and turns them pink, and in the late afternoon the sun drops behind the peaks and their shadow slides down across the runs and the town. Get that right, because it's the best show on the mountain.
- The sky is a deep high-altitude blue. Distant ranges fade and turn blue with distance.
- Snow in full sun must keep its detail and never blow out to flat white.
- Shadows are crisp near you, and the big shadows of peaks and clouds move across the terrain.

**Weather and time of day**, which you can set yourself or leave to change slowly:
- Clear morning, sunrise, golden late afternoon, blue dusk with the town lights on, and a moonlit night with stars and groomers working the runs.
- Light snowfall, a proper storm with poor visibility, and the clear morning after a storm with every tree loaded with snow.
- A valley filled with cloud while you stand in sunshine above it.
- Snow blowing off the ridgelines in the wind, and on very cold mornings, tiny ice crystals glittering in the air.

**Trees:** hundreds of thousands of them, placed where the real forest is. Mix spruce, fir, lodgepole pine and bare aspens, in varied shapes and ages, with snow sitting on the branches. They sway, and drop snow when you brush past. They shouldn't visibly pop or change shape as you get closer.

**The rider** needs to look right, because you see them constantly. Give them natural proportions, real-looking winter clothing, a helmet and goggles. Knees, hips and shoulders should respond to the slope and the turn. Skis and boards should bend, tilt onto their edges, and sit in the snow, never floating above it or sinking through it.

**Avoid these common failures:** flat white ground, grey fog hiding the distance, identical cone-shaped trees, visibly repeating textures, plastic-looking people, a stiff rider sliding like a chess piece, and heavy glow or blur used to hide weak detail.

## How it should feel

Base the movement on real physics (gravity, edge grip, sidecut, snow drag and air resistance), then tune it until it's a pleasure. Relaxed turns on an intermediate run should be around 20 to 35 mph. Pointing it straight down should get properly fast, with wind and a little camera movement to sell it.

**Skis:** clean carved turns, skidded turns, a snowplow at low speed, hockey stops, tucking, skating across flat spots, and skiing backwards.

**Snowboard:** it should feel like a different sport, not a different costume. Include heel and toe edges, regular or goofy stance, riding switch, slower and deeper changes from edge to edge, a surfy float in powder, and one foot unstrapped to get on and off lifts. Flat trails really are a nuisance on a board, so give riders a push or a hop to get through them.

**Snow changes the ride.** Corduroy grips, powder floats and slows you, ice slips, moguls make you absorb them, and slush drags.

**Jumping:** rollers, natural drops and a small terrain park. Include simple spins and grabs, just for fun.

**Falling is gentle.** You go down in a puff of snow, get up, and carry on. If you clip a tree you glance off. There's always a key to stand up again right where you are.

**Two levels of help:** an easy setting that helps with balance and speed so a first-timer can enjoy the view, and a full-control setting for people who know how to ski.

## Lifts

Riding up is half the experience, so treat it as scenery time and not a loading screen.

- Include every lift on the current map, in its real place, going to its real stations. That's the BreckConnect Gondola, the Horseshoe Bowl T-Bar, and these chairs: Independence, Freedom, Kensho, Zendo, Imperial, Colorado, Rocky Mountain, Rip's Ride, 6-Chair, FIVE, Peak 8 SuperConnect, Snowflake, QuickSilver, Beaver Run, Mercury, A-Chair, C-Chair, E-Chair and Falcon. Add the beginner carpets and platters too.
- Let the map data decide the list. Peak 9 has changes planned, so it should be easy to swap a lift later.
- Chairs have the right number of seats and run at believable speeds. Fast chairs slow down in the station and slow ones don't. The T-bar pulls you along the snow. In the gondola you sit inside a cabin and look out.
- Ski up to the loading line, sit down, lower the bar, look around freely, and ski off at the top. Chairs swing a little, rattle over the towers and pass over people skiing below.
- Real rides last between about 3 and 12 minutes. Offer the full ride, a shorter version, or a skip to the top, and let people switch partway up.

## Getting around

- **Trail map:** a beautiful 3D map of the mountain with real run names and the usual green, blue and black markings. Click any run or lift to go straight there.
- **Signs** with real run names at the junctions on the mountain.
- **"Take me down":** pick a difficulty and the simulator lightly shows a route to the bottom. It should never nag.
- **"Just watch":** the rider skis by themselves while the camera finds good angles. This should be lovely to leave running on a big screen.

## Cameras and photos

- A smooth follow camera, a first-person view through goggles, and a drone-style camera.
- **Photo mode:** freeze the moment, move the camera anywhere, change the time of day, zoom and focus, then save a full-resolution picture.
- **Replay** of your last run from film-style camera angles.

## Sound

Make all the sound in code. The edge should bite on hard snow, hiss on corduroy and hush in powder. Wind rises with speed. Lifts hum, towers clatter, trees creak, and now and then a bird calls. Fresh snow should make the world noticeably quieter. Music is optional, soft, and off to begin with.

## Life on the mountain

- Other skiers and snowboarders of different abilities who make believable turns, ride the lifts and stay out of your way. Let people choose how many, including an empty mountain.
- Groomers at dusk, smoke from chimneys, ski patrol, warming huts, and the odd fox or snowshoe hare.
- Choose skis or a snowboard and the colors of clothing and gear. Switch between skis and board at any time.
- A small logbook with runs you've skied, lifts you've ridden and distance descended. It only appears if you open it, and it never congratulates you or sets targets.

## Menus and controls that belong on the mountain

Design every menu and control for this simulator. I don't want the usual web interface: no stock sliders, drop-downs, checkboxes or toggle switches, no frosted-glass panels, no rounded cards floating over the view, no gradient buttons and no emoji for icons. Wherever possible, a control should be a real thing you'd find on a ski day, and it should move and sound like that thing.

- **Trail map:** a folded paper map that comes out of your jacket and opens up. It has creases and printed ink, and the mountain rises off the paper in 3D.
- **Time of day:** take hold of the sun and drag it along its real path across the sky. The light on the mountain changes as you move it. After sunset, it's the moon.
- **Weather:** the snow report board at the lift shack. Pick today's conditions and the hand-painted tiles flip over.
- **Gear and clothing:** the rack in a warming hut. Lift skis or a board off the wall, and see jackets on your rider in the mirror before you head out.
- **Choosing a lift ride:** talk to the liftie at the loading line, whose sign offers the full ride, a shorter one, or straight to the top.
- **Sound:** the knobs on a small radio clipped to your chest strap.
- **Logbook:** a worn pocket notebook with your runs penciled in.
- **Photo mode:** a real camera in your gloves, with a focus ring, a zoom ring and a shutter button.
- **Everything else in settings:** a trail sign at the edge of the run, with one wooden board for each choice.

Give it one consistent look, drawn from the place: carved wooden trail signs, enamel lift tower numbers, printed lift tickets, and the lettering of an old Colorado mining town. Choose the lettering, colors and icons for this project, and carry them through to the loading screen, the hints and the credits.

It still has to be easy to use. These are rules, not suggestions:

- Anyone can tell what a control does at a glance, and each one has a short, plain label.
- Everything opens in under half a second, and nobody has to sit through an animation twice.
- Everything works with a keyboard, a controller, a mouse and touch, and the text is easy to read against bright snow.
- Screen readers can use every control, however unusual it looks.
- If a themed idea makes something slower or more confusing, simplify it, but keep it in the same style.

## Controls and comfort

- Keyboard, mouse, game controller and touch. The basics are steer, brake, tuck and jump, and someone should be able to work them out without instructions.
- Settings for less camera movement, wider or narrower view, volume, changing the keys, and larger text.
- Keep the screen almost empty while skiing. Hints show once and go away.
- Write every label the way a person would say it. Keep them short and use contractions.
- Remember gear, settings, the logbook and the last location between visits.

## The opening

There's no title screen in front of a static picture. The page opens live, near the top of the Imperial SuperChair at sunrise, with snow blowing off the ridge and the whole valley below. The rider is already standing there. The only thing to press is a small carved trail sign beside them that says "Ski".

## Technical requirements

- Deliver **one HTML file** that works offline by double-clicking it. Include the code, terrain, textures and sound inside it. Aim for under 25 MB.
- It should work in current Chrome, Edge, Safari and Firefox.
- Use three.js on WebGL 2 with custom shaders. One graphics path that works everywhere is better than two that each half work.
- Show something beautiful within about 5 seconds on an ordinary laptop, and load the finer detail afterwards.
- Aim for 60 frames per second on a normal recent laptop at medium quality. Choose the quality automatically, let people change it, and save an ultra setting for powerful graphics cards. Lower quality should still look good, not broken.
- Keep the source in sensible separate files with a build step that produces the single HTML file.
- Credit OpenStreetMap contributors and the U.S. Geological Survey on a small credits screen. Don't use the resort's logos or trail map artwork, and don't suggest that the resort is involved.

## Build it in this order

Finish each stage properly before starting the next, and show me screenshots at the end of each one.

1. **The view.** The real terrain, snow, sky, light and trees, seen from the top of Imperial at sunrise. Don't move on until it's stunning.
2. **One great run.** Top of Imperial down to the Peak 8 base on skis, with snow spray, tracks, sound and the follow camera. Design the look of the menus here too, with the opening sign, the trail map and the sun control working. Keep tuning until it's fun for its own sake.
3. **Snowboard and lifts.** The board with its own feel, then the Imperial and Colorado chairs, so you can lap the mountain.
4. **The whole resort.** All five peaks, every lift, the trail map, signs and the town.
5. **Weather, time of day, photo mode and replay.**
6. **Other people, "Just watch", the logbook, controller and touch, and final polish.**

## Check your own work

- After every meaningful change, open it in a real browser, take screenshots from the same set of viewpoints in different light, and look at them critically. Compare them with real photographs of Breckenridge in winter. Fix what looks fake before adding anything new.
- Test the skiing with an automated rider going down several real runs on both skis and board. Check that it never gets stuck, falls through the ground or reaches silly speeds.
- Ride every lift from bottom to top and check that you can get on, get off and ski away.
- Check that the lifts and runs line up with the ground. Imperial's top station should be at about 12,840 feet.
- Take screenshots of every menu too. If one could be dropped into any other app without looking out of place, redesign it.
- Watch short clips as well as still images, because flicker, popping and stiff movement don't show up in a screenshot.
- Tell me honestly what isn't good enough yet. If you can't measure real performance on the machine you're using, say so and don't guess.

## Leave out

Scores, races, timers, unlocks, in-game money, accounts, online multiplayer, and anything that interrupts someone enjoying the mountain.
