# Streets of Rage 2 Expanded · Patch guide

V 1.0 - Jan 1, 2027

## Build and verify

Use Node.js 18 or later. No external packages are required. Place the original US ROM (MK-1054-00, 2 MiB) at `roms/sor2.bin`. Run `node build.js` to create the ROM in `build/` and the IPS patch in `releases/`. On Windows, `node build.js --play` also launches `blastem/blastem.exe`.

The build checks the source SHA-256, runs [the patch list](patches/index.js) in order and updates the Genesis checksum. It applies the IPS to the original ROM in memory and verifies the result byte for byte before writing either file.

Run the tests from the project root after rebuilding. For example, `node tests/otg.js` uses BlastEm to check collisions, grabs, aerial attacks, the HUD, enemy health and running shadows. Test filenames below are relative to `tests/`.

## Movement

- [walking.js](patches/walking.js) increases both walking speeds by about 30% for all four fighters. The table at `0xC0EA` uses 1/256 pixel per frame. Divide the six `ani_Walk` durations by the same factor and round cumulative transitions. Jumping uses a separate routine.
- [running.js](patches/running.js) unlocks running for Max, Axel and Blaze. Max moves at 2.5 pixels per frame with five frames per pose. Axel and Blaze move at 3.25 with four frames per pose. Only Skate keeps the running sound. The three new runs use the original ground shadow routine.
- [run-sheet.js](patches/run-sheet.js) reads poses 1, 3, 5, 7, 9 and 11 from each indexed PNG in `Sprites/`, left to right. It skips the last row. Preserve the dimensions and palette when editing.
- The running patch modifies `Init_Run` at `0xBEA8` and selects animations at `0x20E94`. Data starts at `0x280000`, expanding the ROM to 3 MiB. The routine at `0x11078` reads weapon positions and angles from `hands`. Coordinates are relative to the feet when facing right. The game mirrors them when facing left. Test with `running.js`.
- [run-input.js](patches/run-input.js) uses `interval` to allow 22 frames between taps in the same direction for runs and Blitz attacks. Turning preserves the first tap. Hold the second tap during a combo to run after the attack. The hook at `0x820` uses `0x290000` after the running patch expands the ROM.
- [diagonal-run.js](patches/diagonal-run.js) starts a vertical run when the player double-taps up or down and holds the second tap. Facing stays fixed. Add a horizontal direction for diagonal movement or release one axis to keep running on the other. Vertical speed is half horizontal speed. Hooks at `0xBEEC`, `0xBF30` and `0xBF3A` use routines at `0x290200` and `0x290240`.
- [resume-run.js](patches/resume-run.js) resumes a running jump after landing if a direction is held, including after aerial attacks. Reversals allow up to four neutral frames. Adjust `gracePeriod` and test with `running.js`.

## Jumping

- [running-jump.js](patches/running-jump.js) follows [US SOR3](https://github.com/gsaurus/sor-disassemblies) routines `$89F0` and `$90D8`. After a 16-pixel horizontal run, hold the direction and jump to boost speed from 2 to 3 pixels per frame. Normal jumps cap at 2. Height and gravity stay unchanged. Code starts at `0x290300`. P1 and P2 starting X coordinates use `$FD16` and `$FD18`. Test with `running-jump.js`.
- [short-hop.js](patches/short-hop.js) sets height to 50% when C is released during the four startup frames. Hold C for full height. Set `heightPercent` from 1 to 100. Horizontal speed stays constant, so less airtime reduces range. Test with `running-jump.js`.
- [air-control.js](patches/air-control.js) adds horizontal steering until the first aerial attack. Holding left or right adds 20% of maximum jump speed (0.4 pixel per frame normally, 0.6 with a boost). Releasing the direction removes the adjustment. Height and facing stay fixed. The hook at `0xC1B0` passes through `0x290500` before returning to the running jump routine.
- [vertical-jump.js](patches/vertical-jump.js) adds Up + C and Down + C jumps at 1 pixel per frame. Vertical jumps allow 20% steering on both axes until the first attack. Horizontal jumps allow lateral steering only. Horizontal input takes priority on diagonal takeoff. Down + B still performs a knee. This patch uses `0xC122` and `0xC1B0` after air control.
- [knee-to-kick.js](patches/knee-to-kick.js) lets players tap B after landing an airborne Down + B knee. Down may stay held. On hit, `hangFrames` adds up to eight frames after hitstop. The kick ends suspension immediately. A miss leaves the jump unchanged. Test with `otg.js`.
- [blaze-flying-kick.js](patches/blaze-flying-kick.js) tracks enemies already hit by Blaze’s directional flying kick until the next animation. Test with `otg.js`.

## Controls and attacks

- [six-button-controls.js](patches/six-button-controls.js) reads both ports at `0x19F8` and handles attacks at `0xBD2A`. Y instantly performs charged B. Z uses the B+C back attack or weapon throw. X is unassigned. BlastEm defaults to W and E for P1. See the [controller reference](references/six-button-controls.md) and test with `six-button-controls.js`.
- [charge-time.js](patches/charge-time.js) reduces B charge from 60 to 36 frames (0.6 seconds at 60 Hz). Adjust `frames` to change the threshold. Release B to attack. Y remains immediate.
- [input-buffer.js](patches/input-buffer.js) stores each player’s latest B, C, Blitz or A input during attacks and jumps. Set `bufferFrames` to adjust the six-frame window for all commands or to zero to disable it. Test with `input-buffer.js`.
- [combo.js](patches/combo.js) allows repeated B presses to advance the basic combo even on a miss. The hook at `0xC496` accepts animations `0x3A` through `0x40` without requiring a collision. The combo window and final reset stay unchanged.
- [jab-recovery.js](patches/jab-recovery.js) restores walking after the first two jabs. Set `lockout` from 0 (immediate movement after the animation) to 15 (original). The default is 4. The combo window stays unchanged. Load after running.js frees space at `0xBEAA`.
- [attack-cancels.js](patches/attack-cancels.js) allows cancels from all four grounded basic attacks, even on a miss. C jumps without turning, double-tap plus B starts Blitz and A selects a special based on horizontal input. Special costs apply. Pending damage takes priority. Test with `attack-cancels.js`.
- [hit-stop.js](patches/hit-stop.js) shortens the impact pause for both attacker and enemy. The call at `0x4DF4` in `Chk_EnemyCollision` uses `0x200040`. Pauses of 4, 5, 6, 7 and 8 frames become 2, 2, 3, 3 and 4. Player-versus-player timing stays unchanged.

## Specials and grabs

- [special-meter.js](patches/special-meter.js) recharges each player’s special in 294 frames (4.9 seconds at 60 Hz). A two-pixel blue strip fills the 13 health blocks, leaving the × visible. At full charge a star appears below the lives counter. Cost falls from 8 to 6, 4, 2 and 0 HP. Starting any special resets charge. A missed defensive special still costs no health.
- The four-frame flash converts the current pose in RAM (`$FFD000` and `$FFDC00`) through a lookup table at `0x2A0000`. Pending decompression skips conversion. Test with `special-meter.js` and `otg.js`.
- [running-special.js](patches/running-special.js) lets A interrupt running. Hold left or right for offense, including diagonals. Without horizontal input, A triggers defense even during a vertical run. The hook at `0xBE0E` calls the original check at `0xADB0` through `0x290400`. Jump and Blitz keep priority.
- [grab-special.js](patches/grab-special.js) routes rear grabs at `0xCC68` through the front grab selection. Press A alone for defense or left/right + A for offense in that direction. HP checks and partner grabs retain the original rules.
- [grab-shortcuts.js](patches/grab-shortcuts.js) releases an enemy from a front or rear grab and performs the usual Y or Z action. Test with `otg.js`.

## Enemies and knockback

- [enemy-health.js](patches/enemy-health.js) doubles total enemy HP after difficulty scaling. The HUD shows a number for more than four reserve bars. Test with `otg.js`.
- [juggle.js](patches/juggle.js) implements the [Air Combo Guide](https://www.romhacking.net/documents/805/) by Dha Lau Hoo. Enemies can take follow-up hits in the air but cannot be grabbed while falling. Grounded enemies remain protected except against OTG moves. The patch covers throws, Rocketman, Zamza, Robot and Shiva. Routines start at `0x1F4BC0`.
- [gravity.js](patches/gravity.js) is optional and disabled by default. Edit the per-enemy settings and uncomment the entry after juggle in `patches/index.js`. Lower values than the original `0x4000` extend airtime. Original horizontal recoil is 2. Rebuild and run `juggle.js` with juggling enabled.
- [knockback.js](patches/knockback.js) adjusts added height and horizontal distance up to the first landing after a direct knockdown. The `ground` settings use 140% height and 30% range. The `air` settings use 30% for both. Gravity stays unchanged. Fatal blows follow the same arc. Weapons, throws and player targets retain their original routines. Test with `knockback.js` and `knockback-blastem.js`.
- [airborne-collision.js](patches/airborne-collision.js) preserves full enemy hurtbox height against strikes and thrown weapons in the air. Both players retain the original reduction, including in Duel.
- [wake-up-vulnerability.js](patches/wake-up-vulnerability.js) removes the extra 20 or 30 invulnerable frames after an enemy stands up. Protection during the animation and the single OTG limit remain.
- [otg.js](patches/otg.js) allows one ground hit per knockdown shared by both players. Eligible low frames include Axel’s and Max’s Blitz attacks, Blaze’s back sweep and Skate’s defensive special. Surviving targets stay down. Test all three collision changes with `otg.js`.

## Co-op and menus

- [same-character.js](patches/same-character.js) enables duplicate picks at `0x434`. For matching fighters, P2 graphics loading at `0x55C` uses recolored copies in the 2.5 MiB expansion. These approximate the Duel colors while leaving the enemy palette free. Duel retains its original palette.
- [no-friendly-fire.js](patches/no-friendly-fire.js) disables friendly fire in co-op without a menu toggle. Strikes, thrown weapons and thrown enemies skip the partner. Players can still grab and throw each other without landing damage. Duel keeps its original rules. Test with `no-friendly-fire.js`.
- [hidden-options.js](patches/hidden-options.js) unlocks Very Easy, Mania and stages 1 through 8 in Options. At `0xFC58`, replace `08 38` with `60 16` to branch to `0xFC70`.
- [title.js](patches/title.js) writes the international title and edition to the header. The title screen shows **EXPANDED** under the logo and the version and date below PRESS START. Edit `version.js` to change the edition and output filename.

## Adding a patch

Create one module per change in `patches/` and register it in `patches/index.js`. Export a function that takes the ROM Buffer. Return a new Buffer if the patch expands the ROM. Document offsets, verify the expected bytes before writing and use big-endian words for the 68000.

For local reference, save [gsaurus’s US disassembly](https://raw.githubusercontent.com/gsaurus/sor-disassemblies/4dd719f3ed5c24c86deee616b56cea885e3113d7/Assemblies/Streets%20of%20Rage%202%20%28U%29%20%5B%21%5D.asm) as `references/sor2-us.asm`. Check offsets against the ROM before editing. Git ignores local ROMs, the emulator, external references and build output. The IPS in `releases/` is tracked.
