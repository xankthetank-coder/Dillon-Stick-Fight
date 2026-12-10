# Overnight improvements — for review

Everything here is on the branch `claude/magical-lovelace-1utda1` only. Nothing is merged into `main`, so the
live site is unchanged. Each improvement is its own commit, so you can keep or drop them one by one.

- **Keep all:** ask for a PR to `main` and merge it.
- **Keep some:** say which ones to drop; each gets a revert commit.

Each entry was checked before pushing: unit tests, type check, production build, and the phone-viewport e2e test.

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
