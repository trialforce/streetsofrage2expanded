# Streets of Rage 2 Expanded

**A gameplay overhaul for the Sega Genesis / Mega Drive** · v1.0 · January 1, 2027

[Apply the IPS online](#apply-the-ips-online) · [What’s new](#whats-new-in-v10) · [Controls](#controls) · [Build the ROM](#build-the-rom) · [English changelog](changelog-en.md) · [Histórico em português](changelog-pt.md)

Cancel a jab into a short hop, land a knee, then tap attack again for a flying kick. All four fighters can pull it off.

Expanded aims to make *Streets of Rage 2* faster and more responsive while keeping the weight of each hit and the differences between Axel, Blaze, Max and Skate. You have more ways to extend a combo, but spacing and timing still matter. Miss that knee and you’ll land without the follow-up.

## Apply the IPS online

1. Download the [Expanded v1.0 IPS patch](releases/Streets%20of%20Rage%202%20Expanded%20v1.0.ips) using GitHub’s **Download raw file** button.
2. Open [Rom Patcher JS](https://www.marcrobledo.com/RomPatcher.js/) and select your original US `.bin` file under **ROM file**.
3. Check that the original ROM’s CRC32 is **E01FA526** (2 MiB). IPS does not verify the input ROM. Start from a clean copy each time.
4. Select the `.ips` under **Patch file**, click **Apply patch**, then open the downloaded ROM in your emulator.

The patched ROM should be **3 MiB** with CRC32 **B2F49D47**. You only need Node.js if you want to build from source.

## What’s new in v1.0

### Movement and combat

- **Run in eight directions.** Walk about 30% faster, reverse a sprint without another double tap and carry speed into a running jump. Hold a direction on landing to resume the sprint. Axel, Blaze and Max have new running animations.
- **Change your mind mid-combo.** Cancel a basic attack into a jump, Blitz or special, even on a miss. A six-frame input buffer lets you queue the next move.
- **Keep enemies in the air.** Launch an enemy, follow up before they land, then use one ground hit per knockdown. In co-op, both players share that last hit.
- **Take on tougher enemies.** Regular enemies and bosses have twice their original health on every difficulty.

| Fighter | Move that hits a downed enemy |
| --- | --- |
| Axel | Blitz |
| Blaze | Back sweep |
| Max | Blitz |
| Skate | Defensive special |

### Specials and co-op

The blue strip inside your health bar tracks your special charge. As it fills, the cost drops from 8 HP to 6, 4, 2 and finally **0 HP**. After 4.9 seconds at 60 Hz, your fighter flashes white and a star appears below the lives counter. Using a special restarts the charge.

Both players can pick the same fighter. Player 2 gets alternate colors, and each player has a separate special meter. Friendly fire is off in co-op, so you can throw a partner into a crowd without hurting them. Duel keeps its original damage rules.

**Very Easy, Mania and stage select** are available in Options from the start.

For the full list, including frame counts, launch distances and fixes, see the [English changelog](changelog-en.md) or [Portuguese changelog](changelog-pt.md).

## Controls

The original three-button controller still works. Six-button pads add two shortcuts.

| Move | Default input |
| --- | --- |
| Run | Double-tap a direction. Hold two directions to run diagonally. |
| Blitz | Double-tap forward and press **B**. |
| Short hop | Tap **C** and release within the first 4 frames for half height. |
| Full jump | Hold **C** through startup. Use **↑** or **↓** to jump along the street’s depth. |
| Knee → flying kick | Press **↓ + B** in the air. On hit, tap **B** again within 8 frames after hitstop. You can keep holding **↓**. |
| Strong attack | Hold **B** for 0.6 seconds at 60 Hz, then release, or tap **Y**. |
| Back attack / weapon throw | Press **B + C** or tap **Z**. |
| Special | Press **A** for defense or **forward + A** for offense. Both work while running or holding an enemy. |

During a grab, **Y** or **Z** releases the enemy and immediately performs the corresponding attack. **X** is unassigned. See the [six-button reference](references/six-button-controls.md) for emulator keys and implementation notes.

## Build the ROM

You’ll need **Node.js 18 or newer** and your own unmodified US copy of *Streets of Rage 2* (MK-1054-00, 2 MiB). No npm packages are required. The repository contains the patch scripts and running sprites. ROMs, build output and the emulator stay local.

1. Create a `roms` folder in the project root and place your original ROM at `roms/sor2.bin`.
2. From the project root, run `node build.js`.
3. Open `build/Streets of Rage 2 Expanded v1.0.bin` in your emulator.

The build verifies the input ROM, applies the patches in memory and updates the Genesis checksum. Your original file stays untouched.

<details>
<summary>Expected SHA-256 of the original US ROM</summary>

```text
4a314edbfee92282850fe95c4c764921916efd9d3c2277fdec2581279b1369b1
```

</details>

On Windows, place BlastEm at `blastem/blastem.exe` and run `node build.js --play` to build and launch in one step.

Every build also generates the IPS patch in `releases/`. Before writing either file, the build applies the patch to the original ROM in memory and checks every byte against the new ROM.

## Why the ROM grew from 2 MiB to 3 MiB

Almost half of the extra 1 MiB goes to Player 2’s alternate colors. In co-op, enemies already use the palette that Duel assigns to the second fighter. To let both players pick the same fighter, the build stores recolored copies of all four fighters’ sprites using the existing player palette.

| Use | Approximate size in v1.0 |
| --- | ---: |
| Recolored fighter sprites and graphics transfer data for Player 2 | 468 KiB |
| Lookup table for the white flash when special charge fills | 128 KiB |
| Running animations for Axel, Blaze and Max, including alternate colors | 55 KiB |
| Additional code and other data | 13 KiB |
| Unused space and alignment gaps | 360 KiB |
| **Total expansion** | **1,024 KiB** |

The white flash uses a different approach. The game converts only the current pose in RAM using the lookup table, so it needs no permanent set of white sprites. The unused space is spread across several regions of the ROM.

## Inside the project

Start with [the build script](build.js) and [patch order](patches/index.js). The [technical guide](PATCHES.md) covers individual patches, ROM offsets and testing. The [test scripts](tests/) run against the generated ROM. Some also require BlastEm on Windows.
