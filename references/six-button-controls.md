# Six-button controls in Streets of Rage 2 Expanded

## Controls

| Button | Action | Default BlastEm key for P1 |
| --- | --- | --- |
| X | Unassigned | Q |
| Y | Perform the charged B attack immediately | W |
| Z | Attack behind you or throw the equipped weapon, as with B+C | E |

Y and Z trigger once per press. Z takes priority when both are pressed together. During a front or rear grab, either button releases the enemy and performs the corresponding move.

The [US Streets of Rage 3 manual](https://www.sega.jp/genesismini2/assets/manual/pdf/US_Streets-of-Rage-3.pdf) describes the original Y and Z actions and button configuration.

## Implementation

- [Controller patch](../patches/six-button-controls.js) extends the shared input routine at `0x19F8`. It checks the [six-button protocol](https://www.raspberryfield.life/2019/03/25/sega-mega-drive-genesis-6-button-xyz-controller/) independently on each port and preserves the original directional, A, B, C and Start inputs.
- The first byte in each pair stores held buttons and the second stores new presses. P1 uses `$FD2A–$FD2B` and P2 uses `$FD2C–$FD2D`. Bit 0 represents Z and bit 1 represents Y.
- In `Obj_Standing`, the hook at `0xBD2A` routes Z to the B+C logic at `0xBD36` and Y to the charged attack at `0xBD90`. Demos follow the original input path.
- [Grab patch](../patches/grab-shortcuts.js) handles Y and Z during grabs.

## Regression checklist

Run `node tests/six-button-controls.js` and `node tests/otg.js` from the project root after building the ROM.

- Test two three-button pads, two six-button pads and mixed pairs in both port orders. Check for unintended input after reconnecting a pad, switching modes, pausing or entering a demo.
- Try all four fighters with and without weapons. Check direction changes, running, combos, jumping, grabs, Duel and simultaneous two-player input.
- Compare Y with charged B and Z with B+C. Verify that forward, forward + B still triggers Blitz.
- Check whether repeated Y attacks can juggle an enemy indefinitely. Compare damage and recovery with charged B.
