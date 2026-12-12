# Dillon's Stick Game

A top-down stick-figure brawler for the browser, built for phones held sideways and just as playable on a
desktop. You only see what's inside your vision cone, and so do the bots. Grab whatever's lying around the
house, from frying pans to flamethrowers, and survive round after round.

- Phaser 3 + TypeScript (strict) + Vite, unit tests with Vitest, a Playwright smoke test.
- All art is drawn in code and every sound is synthesized with Web Audio. The repo has no image or audio
  assets apart from the app icon.
- An installable PWA that works offline after the first visit.
- Deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`.

## Playing

| | Phone (landscape) | Desktop |
|---|---|---|
| Move | Left thumb anywhere on the left half (floating stick) | `WASD` / arrow keys |
| Aim | Right thumb anywhere on the right half | Mouse |
| Attack | Push the right stick past its inner ring (auto-attacks while held) | Left click (hold for automatic weapons) |
| Grenade distance | How far you push the right stick | Distance from you to the cursor |
| Pick up | Walk over a weapon: automatic when your hands are empty or it's a better weapon | same |
| Swap to a weaker weapon | **Swap** button | `E` |
| Pause | ‖ button (top right) | `Esc` / `P` |
| Debug overlay | Three-finger tap | `` ` `` (backtick) |

**Rules of the house**
- Round 1 starts calm: the bots wander until you pick up your first weapon. Then it's **FIGHT!**
- Only your kills count toward the round's target (`Kills x/y`). Bots respawn somewhere you can't see.
- Clear the round to keep your weapon (refilled) for the next one. Later rounds open with a countdown.
- Health kits heal +40 and come back 30 seconds after they're used.
- Guns, chainsaws and explosions are loud, so bots come to investigate. Knives and fists are quiet.
- Sounds you hear but can't see show up as arrows at the edge of the screen.
- The house changes every 3 rounds.

## Developing

```bash
npm install
npm run dev          # local dev server
npm test             # unit tests (Vitest)
npm run build        # type-check + production build into dist/
npm run test:e2e     # builds, serves and runs the phone-viewport smoke test (screenshots in test-results/)
```

Playwright needs a Chromium. In CI, `npx playwright install --with-deps chromium` sets one up.

### Project layout

```
src/
  config/    every gameplay number: game.ts (display, player, vision, input, audio, juice, perf),
             weapons.ts, difficulty.ts, rounds.ts
  maps/      house data files + loader (obstacles, vision segments, room lookup)
  sim/       pure game logic, no Phaser: world, characters, combat, projectiles, explosives, flames,
             pickups, round rules
  systems/   geometry, collision, visibility (vision cones), nav grid, A*, bot AI
  render/    everything drawn: stick figures, weapon art, map baking, fog/lighting, effects, HUD, menus
  audio/     Web Audio engine, synthesized sound library, game-event-to-sound bridge
  input/     floating twin sticks, keyboard/mouse, merged input frame, vibration
  stats/     versioned localStorage: settings, run stats, lifetime stats, high scores
  scenes/    Boot, Title, Game, Pause, RoundClear, GameOver, Settings, Stats, HighScores, HowToPlay
tests/       unit tests (+ tests/e2e for Playwright, tests/sim for whole-round soak tests)
```

The simulation in `src/sim` never imports Phaser. It emits events (`shot`, `hit`, `death`, `explosion`,
...), and the Game scene turns those into visuals, sounds, stats and screen shake. That separation is why
most of the game can be unit tested.

## Adding a map

1. Create `src/maps/myhouse.ts` exporting a `MapDef` (see `house2.ts` for a complete example):
   - `rooms`: named rectangles with a floor color and pattern (`wood`, `tile`, `carpet`, `concrete`,
     `checker`, `stripes`, `plain`). Every spawn must be inside a room.
   - `walls`: build them with `hWall(y, x1, x2, doors)` and `vWall(x, y1, y2, doors)` from `builders.ts`.
     A door is `[centre, width]`; 72 is a comfortable doorway.
   - `furniture`: `{ kind, rect, blocksVision }`. Tall things (`blocksVision: true`: bookcases, fridges,
     wardrobes, hedges, cars) block sight and bullets. Low things (tables, beds, couches) only block movement.
   - `playerSpawn`, 8+ `botSpawns`, 8+ `weaponSpawns` with allowed `tiers` (put tiers 3–4 in the riskiest
     spots), and a few `healthSpawns`.
2. Add it to the `MAPS` array in `src/maps/index.ts`. Houses rotate every `ROUNDS.mapRotationEvery` rounds in
   list order.
3. Run `npm test`. `tests/maps.test.ts` checks every map automatically:
   - spawns don't sit inside walls or furniture;
   - spawns are inside rooms;
   - every spawn and room can be reached on foot from the player spawn.
4. Use the debug overlay (backtick) with **See all** and **Nav grid** to eyeball sightlines and walkable space.

## Adding a weapon

1. **Stats:** add an id to `WeaponId` and an entry to `WEAPONS` in `src/config/weapons.ts`. The `WeaponDef`
   fields are documented inline:
   - `type`: melee, ranged or special;
   - `damage`, `range`, `cooldown`, `knockback`;
   - `noiseRadius`: how far bots hear it;
   - `maxAmmo`;
   - `projectile` / `grenade` / `flame` / `continuous` specs;
   - `hitstop` and `shake` for feel;
   - `preferredRange`: how far bots like to stand when using it;
   - `tier` (1–4): which spawn points can roll it.
2. **Art:** add a `case` to `drawWeaponArt` in `src/render/weaponArt.ts` and its length to `ART_LENGTH`. The
   art is drawn pointing right, from the grip at (0, 0). Give it a distinct silhouette, because it has to read
   at phone size.
3. **Sound:** for a gun, map it to a sound in `SHOT_SOUND` in `src/audio/gameAudio.ts`. To give it a new
   sound, add a synth function to `SFX` in `src/audio/sfx.ts`. Melee weapons get swing and hit sounds
   automatically.
4. Run `npm test`. `tests/arsenal.test.ts` checks every weapon has sane stats, and the soak test makes sure
   bots still arm up and fight.

The existing systems handle the rest automatically: spawning by tier, bot use (by `type` and
`preferredRange`), HUD icon and ammo, kill feed, stats and the How to Play icons.

## Performance notes

Target: 60 fps on a mid-range phone with 8 bots, a flamethrower going and an explosion on screen.

- The render resolution is capped at 2× device pixels. MSAA is off on dense screens.
- The darkness layer renders at reduced resolution relative to CSS pixels, and fog-of-war memory is a
  quarter-resolution texture that only repaints when your view changes.
- Particles, flames, projectiles and limbs use fixed-size object pools.
- Bots think 8 times a second and share a pathfinding budget of 3 A* searches per tick.
- If the frame rate stays under 48 fps during a fight, quality steps down automatically:
  - first: fewer particles and softer fog;
  - then: a lower render resolution, applied between rounds.
- The debug overlay shows FPS, the current quality level and the DPR.
