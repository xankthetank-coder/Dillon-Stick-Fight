# Overnight improvements — for review

Everything here is on the branch `claude/magical-lovelace-1utda1` only. Nothing is merged into `main`, so the
live site is unchanged. Each improvement is its own commit, so you can keep or drop them one by one.

- **Keep all:** ask for a PR to `main` and merge it.
- **Keep some:** say which ones to drop; each gets a revert commit.

Each entry was checked before pushing: unit tests, type check, production build, and the phone-viewport e2e test.

## Morning summary

Five improvements are ready to review; two planned items were skipped, with the reasons in their entries
below. The live site is unchanged: everything is on `claude/magical-lovelace-1utda1`, and all unit tests,
the type check, the build and the phone-viewport e2e tests pass at the final commit.

| # | Change | Kind | Worth testing by hand? |
|---|---|---|---|
| 1 | "New version ready" banner with Refresh | quality of life | Only once it's live (needs a later deploy to see) |
| 2 | Updates download ~55 KB instead of ~375 KB | speed | No; invisible |
| 3 | Round-1 arrow + tip pointing to the nearest weapon (first 3 runs) | new-player help | Yes: Settings → Reset stats, start a game, wait 3 s |
| 4 | Gentle aim assist on the touch aim stick (Settings toggle, on by default) | **gameplay feel** | **Yes, the main one to judge** |
| 5 | Real weight-bench art in Birch Lane's gym | art | Optional (round 4+) |
| 6 | Pause screen after rotating | skipped | No bug found |
| 7 | Sprites for fire/smoke | skipped | Measured: no real gain |

**To review on your phone without touching the live site:** ask me for a preview build. I can publish this
branch somewhere temporary, or you can run `npm run dev` locally.

**To decide:** tell me which numbers to keep. For example, "keep all", or "keep 1, 2, 3, 5, drop 4".
Dropped items get revert commits. Then I open a PR to `main` and merge it when you say so.

## Plan (worked top to bottom, one about every 45 minutes)

1. **"Update available" prompt.** When a new version is deployed, show a small banner with a Refresh button,
   so you never need to clear site data to get updates.
2. **Faster updates.** Split Phaser (1.2 MB) into its own cached file, so a game update downloads only the
   game code.
3. **First-round hint.** In round 1, a gentle arrow points to the nearest weapon until you pick one up, plus a
   one-line tip. Helps first-time players on phones.
4. **Touch aim assist (setting, on by default, gentle).** The right stick slightly snaps toward a visible enemy
   near your aim line. Twin-stick aiming with a thumb is hard. Can be turned off in Settings.
5. **Gym benches.** Proper weight-bench art in Birch Lane's gym instead of reused workbenches.
6. **Pause screen behind-the-scenes fix.** The paused game re-lays out correctly when you rotate, so it
   doesn't sit shifted behind the pause menu.
7. **Smoother fire on phones.** Draw flames and smoke as batched sprites instead of vector circles, which is
   cheaper for the GPU.

## Done


### 1. "Update available" banner — `7d9602a`

- **What:** when a new version is deployed, a small "New version ready [Refresh] [×]" banner appears at the
  bottom of the screen.
- **When:** only on menu screens; it waits during a fight or the pause menu, because a refresh ends the run.
  An open tab checks for new versions every 30 minutes and whenever you come back to it.
- **Why:** before, getting an update could take closing tabs or clearing site data. Now one tap does it.
- **How to try it:** after this is live, leave the game open on the title screen while a later change
  deploys. Or come back to the tab after a deploy: the banner appears within a few seconds.
- **Tested:** unit tests for when it may show, plus a real service-worker update in Playwright. The banner
  was held during a fight, appeared on the title screen, Refresh reloaded the page, and it was gone after
  the reload.
- **Risk:** low. Dismissing with × hides it until the next update. If the service worker isn't available
  (private mode in some browsers), nothing happens.

### 2. Smaller downloads on updates — `a1dc0e3`

- **What:** the game engine (Phaser, 1.2 MB) is now a separate file from the game code (160 KB). The
  offline cache keeps unchanged engine files between versions instead of downloading everything again.
- **Why:** each update used to re-download about 375 KB (compressed). Now it's about 55 KB, roughly 7× less:
  faster updates on mobile data and less waiting after the "New version ready" banner.
- **How to try it:** nothing visible changes, which is the point. After the next update goes live, it just
  loads faster.
- **Tested:** in Playwright, a simulated deploy that changed only game code. The browser downloaded just the
  new service worker and the new game file; the engine file was reused. The old cache was cleaned up, and
  after reloading the new version ran.
- **Risk:** low. Only files with a content hash in their name (`assets/name-HASH.js`) are reused; the page
  itself, the icons and the manifest are always fetched fresh.

### 3. Round-1 hint for new players — `0cc8940`

- **What:** after 3 seconds in round 1's calm opening, a pulsing yellow arrow circles your stick figure,
  pointing at the nearest weapon. A tip under the round counter reads "Walk over a weapon to grab it — the
  fight starts when you do". The desktop version mentions WASD.
- **When it goes away:** the moment you pick up a weapon. It only appears for your first 3 runs, so you won't
  see it again after that.
- **Why:** round 1 starts quiet, and a new player may not realize the fight begins when they grab something.
- **How to try it:** reset stats (Settings → Reset stats) to count as new, then start a game and wait 3
  seconds.
- **Tested:** unit tests for when it shows and for picking the nearest weapon. Screenshots on desktop and a
  Pixel-sized phone; it disappears after picking up a weapon.
- **Risk:** low. The settings are in `HINTS` in `src/config/game.ts`, if you want a different delay or run
  count.

### 4. Gentle aim assist on touch — `59891ae`

- **What:** when you aim with the right thumbstick, your aim bends slightly toward an enemy you can see if
  they're within about 14° of where you're pointing and within 520px. It closes up to 55% of the gap for
  someone nearly on target, fading to nothing at the edge of that 14° cone, so it nudges rather than snaps.
- **What it never does:** pull toward enemies hidden in the dark; affect mouse aiming on desktop; aim at
  someone you aren't already roughly pointing at.
- **Setting:** Settings → "Aim assist (touch)", On by default. The Touch controls row now has a small
  "Auto = sticks on touch screens" note under its label to make room.
- **Why:** aiming precisely with a thumb on a small screen is the hardest part of twin-stick games on phones.
- **How to try it:** play on your phone and aim roughly at a bot. Then turn it off in Settings and compare.
- **Tested:** 6 unit tests for the aim math and the setting. In a Pixel-sized emulator, with the stick held
  straight right and an enemy 8° off the line, the player faced 1.89° with assist on (exactly the designed
  nudge) and 0.00° after switching it off through the Settings screen.
- **Risk:** this is a gameplay-feel change, so it's the item most worth testing by hand. The strength,
  cone and range are in `AIM_ASSIST` in `src/config/game.ts` if it feels too weak or too strong.

### 5. Weight benches in Birch Lane's gym — `da39604`

- **What:** the two gym "benches" now look like weight benches, each a padded seat (one red, one blue) on a
  steel frame with a barbell and plates across the head end. Before, they reused the workshop's workbench
  drawing.
- **Why:** it was a placeholder noted in the Milestone 9 changelog. The gym now reads as a gym.
- **How to try it:** reach round 4 (or use the debug overlay's round buttons). The gym is the left-middle
  room of Birch Lane.
- **Tested:** rendered and checked by eye; map tests still pass (same collision boxes as before), and
  the full unit and e2e suites pass.
- **Risk:** none for gameplay; it's art only. The bench is a new furniture kind (`bench`) other maps can use.

### 6. Pause screen after rotating — skipped (no bug found)

- **Checked:** both ways of pausing on an emulated Pixel phone (tapping ‖, and turning to portrait mid-game,
  which pauses automatically), then rotating portrait ↔ landscape.
- **Result:** the paused game behind the menu was laid out identically before and after rotating, in both
  cases, with no errors. What I'd taken for a shift in an earlier screenshot was just the frozen frame under
  the darkness layer.
- **Decision:** nothing to change, so no commit. Working code isn't touched for a problem that doesn't
  reproduce.

### 7. Sprites for fire and smoke — skipped (not worth it)

- **Measured first:** the worst case in Playwright, with two flamethrowers firing and an explosion every
  half second, over 300 frames: drawing flames took **0.008 ms** per frame, and all particles, smoke and
  sparks (up to 83 at once) took **0.035 ms**.
- **Decision:** that's under 1% of a phone's 16.7 ms frame budget, and the shapes are already batched on
  the GPU. Rewriting them as sprites would add code and risk the fire looking different, for no
  measurable gain, so it isn't worth doing.
