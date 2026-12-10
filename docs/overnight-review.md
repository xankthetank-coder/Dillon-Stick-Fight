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

_Nothing yet: entries are added here as each one lands._
