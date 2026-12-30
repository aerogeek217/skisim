# Tests

These scripts check that the game still works after a change. Each one opens the game in a hidden browser, plays it with a computer-controlled skier and prints what happened. They were written while the game was being built and saved here as they were.

Most of them print results for you to read instead of saying "passed" or "failed". There's no command yet that runs them all.

## Run them

You need [Node.js](https://nodejs.org), Bash and [Playwright](https://playwright.dev) with its Chromium browser. Playwright isn't in `package.json`. If it's installed globally, run `export NODE_PATH=$(npm root -g)` first.

Build the test version of the game:

```bash
node build.mjs --dev --entry=src/gamedev.js --out=dist/g.html
```

Run one test at one resort:

```bash
tests/t.sh breckenridge lift4
```

The resorts are `breckenridge`, `granite-peak`, `jackson-hole` and `zermatt`. Allow up to two minutes for each test, and run no more than two at once. The full output goes in `tests/out`, which git ignores.

## What each one checks

| Tests | What they check |
| --- | --- |
| `lift2` to `lift5` | Getting on, riding, skipping and getting off the lifts |
| `trap1a` to `trap6f` | Booby traps, and whether they catch you too |
| `br_p1`, `br_p2`, `br_f1`, `flee` | Fighting ski patrol, or getting away |
| `br_s1`, `br_s2` | Fighting other skiers |
| `bs_a1`, `bs_y2`, `bs_d1`, `bs_h1`, `raid1`, `raid2`, `raid2d` | Creatures that charge at you |
| `beast1`, `eagle1`, `eagle2` | Riding creatures and the eagle |
| `job1`, `job2`, `job3` | The three jobs |
| `race1`, `race2` | Races |
| `mash3`, `bmash`, `chase` | Pressing things at random, and running from a mob |
| `loot1a` to `loot3` | Stealing vehicles and gear |
| `fun1a`, `fun1b`, `fun2`, `perch1` | Avalanches, snow guns, trail signs and climbing trees |
| `av1` to `av3_2`, `yod` | What an avalanche does to you |
| `fall1`, `fall2`, `joint`, `rail`, `thaw1`, `polecheck` | Falling, movement, rails, snow and trail markers |
| `just` | Just ski stays free of fights, chases and charging creatures |

`brawlT.js` and `beastT.js` are the templates the fight and creature tests were made from. They don't run by themselves.

## Real clicks and the finished file

`clicks.cjs` sets every trap with a mouse, a finger or the keyboard. It needs a different build:

```bash
node build.mjs --entry=src/main.js --out=dist/m.html
```

```bash
node tests/clicks.cjs breckenridge mouse
```

Use `tap` or `keys` in place of `mouse` for the other two. `final.cjs` opens the finished `dist/skisim.html` and lists any errors:

```bash
node tests/final.cjs zermatt
```

The `pictures` folder has the scripts that take pictures of lift rides, fights and creatures.

## Known problem

`eagle2` fails now and then because of a small fault in the game. If an eagle dropping hits a patroller on a snowmobile and they lose the snowmobile within the next second, the game skips one frame.
