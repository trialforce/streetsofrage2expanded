# Streets of Rage 2 Expanded

V 1.0 - Jan 1, 2027

## General

- Added the Expanded logo, version number and release date to the title screen.
- Unlocked Very Easy, Mania and stage select in the Options menu.
- Both players can choose the same character. Player 2 uses alternate colors when both players pick the same fighter.
- Disabled friendly fire in co-op, including thrown weapons and enemies. Players can still grab and throw each other without taking landing damage. Duel mode retains its original damage rules.

## Movement

- Axel, Blaze and Max now cast a shadow at their feet while running.

- Increased walking speed by approximately 30% for all four characters and adjusted their walking animations to match.
- Added running animations for Axel, Blaze and Max, including weapon positioning. Max runs more slowly than Axel and Blaze. Only Skate retains the original running sound.
- Extended the double-tap window to 22 frames for running and Blitz attacks. Players can enter the command during a combo.
- Double-tap up or down to run vertically without changing your facing direction. Hold two directions to run diagonally.
- Reverse direction while running without another double tap. The game allows up to 4 neutral frames when changing direction.
- Resume running after a running jump by holding a direction on landing, even after an aerial attack.

## Jumping

- Running jumps reach up to 50% more horizontal speed after a 16-pixel run-up.
- Release C during the first 4 startup frames for a short hop at half the normal jump height. Hold C through startup for a full jump.
- Added vertical jumps with Up + C and Down + C.
- Added 20% air control until the first aerial attack. Horizontal jumps allow left and right adjustments. Vertical jumps allow adjustments on both axes. Steering preserves jump height and facing direction.
- Land a jumping knee (Down + B) on an enemy, then tap B again to follow up with a flying kick. All four fighters can hang in the air for up to 8 extra frames on hit. You can keep holding Down. A missed knee leaves the jump unchanged.

## Combat

- Fixed Blaze’s moving jump kick hitting the same enemy repeatedly. It can still hit multiple enemies, including after a jumping knee.

- Doubled enemy health on every difficulty, including bosses. Five or more reserve bars are shown as a number.

- Basic combos now continue even when attacks miss.
- Reduced hitstop by roughly half when hitting enemies.
- Reduced the movement lockout after the first two light punches from 15 frames to 4.
- Grounded basic attacks can be canceled into a jump, Blitz attack or special move, even on a miss.
- Added a 6-frame input buffer for attacks, jumps, Blitz attacks and specials. Each player can queue one command.
- Reduced the charge time for a strong attack from 60 to 36 frames (0.6 seconds at 60 Hz).
- Added air juggling. Enemies can be hit again while airborne but cannot be grabbed during a fall.
- Airborne enemies now keep their full hurtbox height against strikes and thrown weapons, making follow-up hits easier to land. Both players retain the original half-height airborne hurtbox, including in Duel mode.
- Removed the extra 20 or 30 frames of invincibility some enemies had after getting up. They can be hit as soon as the recovery animation ends.
- Added one off-the-ground (OTG) hit per knockdown, shared by both players. Axel and Max can use their Blitz attacks, Blaze can use her back sweep, and Skate can use his defensive special. The hit deals damage without relaunching a surviving enemy.
- Unarmed knockdowns launch grounded enemies to 140% of the original height and 30% of the original horizontal distance. Follow-up hits on airborne enemies add 30% of the original height and distance. Finishing blows use the same trajectory. Weapons and throws retain their original behavior.

## Special moves

- Offensive and defensive specials are available while running or holding an enemy from the front or back.
- Added an independent special meter for each player. It fully recharges in 4.9 seconds at 60 Hz. The health cost drops from 8 to 6, 4, 2 and finally 0 HP.
- A star appears below the lives counter and the fighter flashes white for 4 frames when the meter fills.
- Special charge fills a blue strip inside the health bar up to 100%, leaving the lives counter’s × visible.
- Using a special resets the meter. A defensive special that misses still costs no health.

## Six-button controls

- **Y** performs the charged attack instantly.
- **Z** performs a back attack or throws the equipped weapon.
- Press **Y** or **Z** while holding an enemy from the front or behind to release them and immediately perform the corresponding move.
- Three-button controllers remain supported.
