# Architecture — Brunch Bros

Status: **authoritative**. This describes the architecture of the code that
actually exists in `src/main.asm` and `src/level_generation.asm` — never
speculative or planned architecture. Update it as real structure changes, not
before.

## Source layout

The runtime is split between `src/main.asm` and the included
`src/level_generation.asm`. Main-loop code and shared background data remain
in ROM0, most actor runtime and OBJ assets live in bank 1, and shared level
generation lives in bank 2:

- **WRAM0 state** — see Memory map below.
- **Entry point (`$100`)** — the fixed `jp Start` + header padding every GB
  ROM needs.
- **`Start`** — one-time boot setup: waits for VBlank, disables the LCD,
  loads the 128-slot dining-room atlas at `$9000`, all 18 Chef/pan animation
  composites at `$8010`, three HUD heart tiles at `$8490`, the 96-tile WEINER
  surface-crawl set at `$84C0`, the 12-tile cloudburst at `$8B00`, and the
  eight-tile BURGER set at `$8BC0`, the eight-tile PANCAKE set at `$8C40`, and
  the sixteen-tile FRIED_EGG review set at `$8CC0`. It then draws
  a BG-only title screen and waits for a fresh Start press while counting
  frames. Start timing and the divider register
  seed xorshift16; the selected state is preserved in `SelectedSeed`. Startup
  then calls `LoadCurrentLevel` before entering `MainLoop`.
- **`LoadCurrentLevel`** — waits for a safe LCD-disable point, enters bank 2
  through `GenerateLevelBanked`, generates the
  dining room, loads its first 32 columns into the background tile map, resets
  player, input-edge, camera, and streaming state, places the Chef at the
  generated spawn, and restores the LCD. Boot and exit descent share this path.
- **`GenerateLevel`** — runs in bank 2, reproduces the host xorshift16 draw
  order, builds the
  directed route and optional-room tree, computes a maximum matching of
  compatible horizontal and vertical domino seams, selects an eligible
  ledge-catch room, copies semantic room templates into WRAM, applies variants
  and protected endpoints, converts semantic solids to connectivity tile IDs,
  places the exit doorway, then composes wall fixtures, furniture, wallpaper,
  and two through four deterministic mixed WEINER/BURGER encounters.
  It consumes the xorshift state selected on the title screen.
- **`MainLoop`** — runs once per frame. Before its two-phase VBlank wait it
  derives the next camera state and composes every sprite into shadow OAM. At
  the start of VBlank it transfers all 40 entries with OAM DMA, streams one
  newly exposed or restored background column when needed, then commits the
  matching camera registers. It then reads the D-pad for animation state,
  drives idle/walk tile-swap animation, reads edge-detected action buttons for
  jumping and the frying-pan attack, applies horizontal movement with
  full-solid wall checks, applies gravity (velocity update, capped while
  falling, with tile-top swept landing checks and full-solid head-bump checks),
  clamps `PlayerX`/`PlayerY` to the world's bounds, picks a
  jump/ascent/crouch pose override when airborne or just landed, then loops.
  Gameplay changes become visible at the next VBlank.
- **Ledge catch** — while descending and holding toward a full-solid exposed
  upper corner, swept detection snaps the Chef into a hanging state. A jumps
  upward and away, while Down drops. One-way cells are never catchable.
- **Crouch** — holding Down while grounded selects the existing crouch frame
  and suppresses horizontal movement. The terrain hitbox stays 12×16.
- **One-way drop-through** — pressing A while holding Down first checks the
  three support probes. If any probe is full-solid, ordinary jump handling
  remains in force. Otherwise, one-way support moves the Chef's feet one pixel
  below the landing plane and resumes gravity, preventing immediate re-landing
  on the same tile top.
- **Frying-pan animation** — a fresh B press starts six frames each of wind-up,
  strike, and recovery while ordinary physics continues. Three 16×16 body
  poses and three separate 16×16 pan composites use eight OAM entries during
  the attack. Down blocks attack startup; ledge catch and exit descent cancel
  it. In the combat fixture, wind-up checks an overhead band while strike and
  recovery check full-height and waist-height forward bands. Its four
  shadow-OAM entries receive Y=0 whenever the attack is inactive.
- **Health HUD** — `CurrentHealth` stores zero through six half-heart units.
  Three fixed screen-space sprites select full, half-full, or empty 8×8 heart
  tiles and remain independent of the scrolling camera. New runs start at six;
  level transitions preserve the value. In the combat fixture, WEINER contact
  removes one unit, applies four solid-aware knockback steps, and starts 60
  frames of four-frame-block flicker. Zero health freezes gameplay and runs a
  60-frame wide-eyed hold and screen-space death arc before loading Game Over.
  Healing does not exist yet.
- **Combat fixture** — defining `COMBAT_PLAYTEST` loads a compact closed-loop
  chamber and adds a 16×16 WEINER. Its world coordinates identify the
  composite's top-left pixel. Full-solid forward and support probes select
  straight motion, an inward turn, or an exposed-edge wrap while keeping the
  attached surface on the WEINER's right. Exposed-edge wraps measure the
  remaining supported depth and re-anchor once after an eight-frame turn beat,
  including consecutive wraps around one-tile-thick ledges. One pan overlap
  immediately stops the WEINER's movement and collision and starts a 12-frame
  cloudburst in its four shadow-OAM entries before hiding them.
- **Exit descent** — Down while grounded at the closed exit takes priority over
  crouch and Down+A. The runtime swaps the 2×3 doorway to its open tiles,
  centers the Chef at the threshold, and advances the existing right-facing
  walk frames diagonally for 32 frames. OAM background priority lets nonzero
  doorway pixels mask the Chef while the color-0 opening remains transparent.
  The finished state hides the Chef. The next frame advances the xorshift state
  and `LevelProgressionIndex`, loads the corresponding `CurrentLevelKind` and
  `CurrentBiome`, and
  calls `LoadCurrentLevel`. The current progression table alternates
  `PATIO_1`, `PATIO_2`, `DINING_ROOM_1`, and `DINING_ROOM_2`. Production Patio
  levels still use the Dining Room runtime composer while selecting their own
  encounter rosters; the host composer now owns the approved Patio profile.
- **`UpdateSprites`** — projects `PlayerX`/`PlayerY` (world coordinates)
  into the four shadow-OAM entries that make up the 16×16 player and, while attacking,
  the adjacent four-entry pan composite, converting to
  screen coordinates by subtracting the current `SCX`/`SCY` (sprites don't
  scroll with the background on real hardware — this subtraction is what
  makes them track it anyway). Has a normal-facing block and a `.flipped`
  block (horizontal-flip attribute bit set, left/right tile quadrants
  swapped) selected by `FacingFlip`.
- **`ReadLevelTile` / `CollisionAt`** — map a world-space pixel (`D`=Y,
  `C:E`=16-bit X) to the 40-wide WRAM level's tile ID, then use that ID to
  read its generated collision type. Collision never reads the wrapped VRAM
  view. `IsWall` tests full solid only; `IsSupport` accepts full solid and
  one-way top surfaces. Rising and side movement use `IsWall`, while grounded
  and falling checks use `IsSupport`.
- **`TryDropThrough`** — distinguishes collision type 2 from full-solid support
  across the complete terrain hitbox and reports a successful Down+A drop in
  the carry flag.
- **`UpdateStreaming` / `StreamColumn`** — treat `$9800–$9BFF` as a horizontal
  ring buffer. As `CameraX` passes eight-pixel boundaries, logical columns
  32–39 replace physical columns 0–7 after those columns leave the viewport;
  moving left restores logical columns 0–7 before they reappear.
- **Player terrain hitbox** — 12×16 pixels centered on `PlayerX`, with
  `PlayerY` as its feet line. The 16×16 sprite extends two pixels beyond the
  hitbox on each side. Horizontal edges use top/middle/bottom probes and
  vertical edges use left/center/right probes so an isolated 8×8 solid tile
  cannot fall between corner-only samples.
- **Tile/map data** (`TileData`, `RoomTemplateData`, `CollisionTypes`,
  `ChefFrames`) — `INCBIN`s of the atlas `.2bpp`, semantic room-template table,
  collision `.bin`, and chef frame `.2bpp` files.
  `tools/generate-structural-pilot.mjs` generates the base atlas and test
  map. `tools/generate-dining-room.mjs` extends that atlas with rear and
  dining tiles, then generates its TSX, fixture TMX, raw tile map, and
  128-byte collision-type table. `tools/generate-room-template-playtest.mjs`
  retains the accepted three-room regression map.
  `tools/generate-seeded-level.mjs` emits the seed-0 parity map, semantic room
  template table, and generated metadata.
  `tools/generate-room-variant-playtest.mjs` retains the focused regression
  fixture. Defining `ROOM_VARIANT_PLAYTEST` assembles that fixture into a
  separate ROM while the default build keeps runtime generation. Host
  validation classifies support-to-support moves and checks the
  ordered passage through every critical-route room against its ordinary or
  ledge-catch class. `rgbgfx` converts the dining PNG to 2bpp.

## Memory map

WRAM0 is uninitialized at power-on and set explicitly during startup:

| Symbol | Meaning |
|---|---|
| `PlayerY` / `PlayerX` | Authoritative feet line and horizontal center of the 12×16 terrain hitbox, in **world coordinates**; X is 16-bit and Y is 8-bit |
| `CameraX` / `CameraY` | Prepared logical camera position committed with the next shadow-OAM frame |
| `StreamedColumns` | Number of wrapped columns currently representing logical columns 32–39 |
| `PlayerTileBase` | Index of the current animation frame's first tile (idle/walk/jump/ascent/crouch/ledge/attack all reuse this one mechanism) |
| `AnimTimer` | Frame counter gating animation speed, decoupled from the 60fps loop |
| `FacingFlip` | `0` or `$20` (the OAM horizontal-flip attribute bit), selects which `UpdateSprites` block runs |
| `PlayerSpriteAttributes` | OAM attributes shared by all four Chef tiles; currently used for the exit animation's background-priority bit |
| `PlayerVelY` | Signed (two's-complement) vertical velocity; gravity increments it, capped at 16 while falling |
| `PrevButtons` | Previous frame's action-button state, for edge-detecting A, B, and Start presses |
| `LandTimer` | Frames remaining to hold the landing-squash pose after a hard enough landing |
| `CurrentDpad` | Active-low directional input retained for ledge detection after physics reuses registers |
| `LedgeSide` | `0` when free, `1` while hanging from a wall on the right, `2` for a wall on the left |
| `LedgeTop` | Scratch world Y coordinate for the tile top currently considered by swept ledge detection |
| `PlayerGrounded` | `1` after support collision resolves a landing; cleared before airborne physics |
| `FallingPastWorld` | Marks a tentative falling Y past 255 so swept support checks run before a world-bottom clamp |
| `ExitAnimationTimer` | `0` when inactive, a 32-frame descent countdown while active, and `$FF` after the Chef is hidden |
| `AttackTimer` / `AttackPanTileBase` | Remaining frying-pan animation time and the active pan composite's first OBJ tile |
| `CurrentHealth` | Health in half-heart units from zero through six |
| `PlayerInvulnerabilityTimer` | Remaining contact-damage immunity frames; also drives four-frame flicker blocks |
| `PlayerKnockbackRemaining` / `PlayerKnockbackDirection` | Remaining one-pixel solid-aware push steps and signed horizontal direction |
| `DeathState` / `DeathHoldTimer` / `DeathScreenY` / `DeathVelocity` | Death/Game Over phase, stare hold, and collision-free 16-bit screen-space death arc |
| `LevelProgressionIndex` / `CurrentLevelKind` / `CurrentBiome` | Position in the ordered level-kind queue, current level identity, and owning biome |
| `WeinerY` / `WeinerX` | Active-record WEINER top-left position in world coordinates |
| `WeinerAnimTimer` / `WeinerTileBase` | Eight-frame motion or four-frame cloudburst cadence and the active four-tile pose |
| `WeinerActive` / `WeinerHitThisSwing` | Inactive, live, or bursting state and per-swing repeat-hit latch |
| `WeinerDirection` / `WeinerTurnKind` / `WeinerTurnTimer` / `WeinerCornerDistance` | Surface heading, active corner transition, and measured exposed-edge support depth |
| `WeinerRecords` / `WeinerCount` | Up to four live WEINER state records and their active count |
| `BurgerY` / `BurgerX` / `BurgerVelY` / `BurgerVelX` | Active-record BURGER world position and signed airborne velocity |
| `BurgerState` / `BurgerTimer` / `BurgerTileBase` | Idle, wind-up, airborne, landing, or burst phase and its timing/art state |
| `BurgerHealth` / `BurgerHitThisSwing` / `BurgerHitFlashTimer` | Two-hit health, per-swing repeat-hit latch, and first-hit feedback |
| `BurgerRecords` / `BurgerCount` | Up to four live BURGER state records and their active count |
| `PancakeRecords` / `PancakeCount` | Up to two live PANCAKE state records and their active count |
| `FriedEggY` / `FriedEggX` / `FriedEggVelY` | Active-record FRIED_EGG feet line, left edge, and signed vertical velocity |
| `FriedEggState` / `FriedEggTimer` / `FriedEggAnimTimer` / `FriedEggTileBase` | Grounded, airborne, landing, or burst phase and its timing/art state |
| `FriedEggRecords` / `FriedEggCount` | Up to two live FRIED_EGG state records and their active count |
| `TitleSeedCounter` / `SelectedSeed` | 16-bit title timing counter and preserved runtime level seed |
| `LevelMap` | Complete 40×32 logical tile map, 1,280 bytes in row-major order |
| `ShadowOAM` | 160-byte, 256-byte-aligned buffer containing the next complete 40-entry sprite frame |
| `hOAMDMA` | Ten-byte HRAM routine that transfers `ShadowOAM` while the main bus is blocked |
| Generation state | PRNG/shift words, route columns and descriptors, connected-room and frontier work lists, generated spawn/exit coordinates, and loop scratch used during boot |

Hardware registers in active use: `$FF40` (`LCDC`), `$FF42`/`$FF43`
(`SCY`/`SCX`), `$FF44` (`LY`), `$FF47`/`$FF48` (`BGP`/`OBP0`), `$FF00`
(joypad), `$FF46` (OAM DMA), OAM (`$FE00`–`$FE9F`), background tile map
(`$9800`–`$9BFF`), sprite tile data (`$8000` up), and background tile data
(`$9000` up).

The Chef and frying pan use sprite tile indices 1–72 in `$8010–$848F`; HUD
hearts use sprite indices 73–75 in `$8490–$84BF`; the WEINER surface-crawl set
uses indices 76–171 in `$84C0–$8ABF`; the death frame uses indices 172–175 in
`$8AC0–$8AFF`; the cloudburst uses indices 176–187 in `$8B00–$8BBF`; and the
BURGER uses indices 188–195 in `$8BC0–$8C3F`, PANCAKE uses indices 196–203 in
`$8C40–$8CBF`, FRIED_EGG uses indices 204–219 in `$8CC0–$8DBF`, and treasure
eggs use indices 220–227 in `$8DC0–$8E3F`. Signed background
addressing maps BG/Window IDs 0–127 to `$9000–$97FF`; the dining sheet loads
all 128 slots there, with IDs 0–30, 32–75, 80–86, and 112–127 authored. IDs
116–127 form the shared title font. The selected runtime level lives in
`LevelMap`; `$9800–$9BFF` contains its streamed 32-column view. The map includes
a maximum compatible matching of reciprocal horizontal and vertical domino
seams, at most one generated ledge-catch room, and the shared descent exit.
Exit descent reloads a freshly seeded level through the shared level-load path.
`data/biomes.json` owns the ordered queue, biome profiles, and level-specific
encounter eligibility. Generated `LevelProgression` and
`LevelMobRosterPointers` tables map each global level kind to its biome and
encounter roster. The host-side Patio composer retiles structural one-way
ledges, applies Patio furniture and background manifests, adds its outdoor
landscape, and preserves the shared reservation, mob, treasure, and traversal
contracts. Production still dispatches Patio to the shared Dining Room runtime
generator until the RGBDS composition port. See
`notes/2026-11-11-biome-architecture-budget.md` for the current bank budget.

## World vs. screen coordinates

`PlayerX`/`PlayerY` and all collision checks operate in **world space** over
the 320×256px logical level. `SCX`/`SCY` pick the 160×144 hardware view;
horizontal streaming keeps its wrapped tile columns synchronized with the
logical map. Because OAM sprite coordinates are always screen-space on real
hardware, `UpdateSprites` derives the on-screen position every frame as
`world − camera` before writing shadow OAM. The low-byte subtraction remains
correct across X=256 because the visible difference is always less than 256
pixels.

## Not yet in place

- External runtime dumps for multiple golden seeds remain pending. Kitchen,
  patio, and deep-freezer art remain unstarted.
- Audio, collectible items, and non-dining biomes remain unimplemented.
