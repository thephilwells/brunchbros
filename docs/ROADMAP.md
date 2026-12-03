# Roadmap — Brunch Bros

Milestones, roughly in order. This sequence is expected to evolve as we
learn — it's a guide, not a locked contract. Completed items are checked;
everything else is upcoming.

## Milestones

- [x] ROM builds
- [x] ROM boots
- [x] Visible background
- [x] Input
- [x] Movable object
- [x] Player sprite
- [x] Movement
- [x] Player animation
- [x] Collision
- [x] Jumping
- [x] Camera / room traversal
- [x] Tileset backgrounds
- [ ] Player traversal baseline
- [ ] Level design rules
- [ ] Level generation
- [ ] Hazards
- [ ] Enemies
- [ ] Combat
- [ ] Loot and carried objects
- [ ] HUD
- [ ] Gameplay systems
- [ ] Inventory
- [ ] Additional areas
- [ ] Audio
- [ ] Title / menu / game-over flow
- [ ] Polish
- [ ] Complete game

## Milestone additions (2026-08-18)

Expanded from the original list — the back half was too coarse, leaving
several substantial, technically-distinct pieces buried inside vague
buckets. None of these are explained in detail yet; each gets covered when
we actually start on it.

- **Player animation** — right after Movement, since it only depends on
  movement existing, not on physics. General animation-timer mechanism,
  proven with the walk cycle (`gfx/ChefA1.png`, already on hand). Jump-
  specific animation frames get folded into the Jumping milestone itself
  rather than needing their own line.
- **Tileset backgrounds** — right before Level generation. Rolls up into
  "Visible background" only in that the tile/tilemap *mechanism* is already
  proven with the checkerboard; real diner art (via Tiled) is separate,
  substantial work, and its payoff is much bigger once Level generation
  actually needs tile variety to assemble rooms from.
- **Player traversal baseline** — fixes the Chef's terrain hitbox and adds
  ledge catch/jump/drop before generated-room reachability is defined. It also
  covers crouch/look poses and camera look-ahead because those are best
  evaluated against authored vertical geometry, though they do not increase
  jump reach.
- **Level design rules** — records the legal geometry, spawn/exit clearance,
  baseline traversal envelope, optional skill-gated paths, and biome
  parameters before code assembles rooms from them. Boss arenas remain
  curated exceptions rather than ordinary generated rooms.
- **Combat** — introduces the frying-pan attack, hit detection, and required
  attack poses before enemies depend on it.
- **Loot and carried objects** — introduces breakable loot eggs plus lifting,
  carrying, throwing, and their Chef poses. Inventory consequences remain a
  separate decision.
- **HUD** — moved ahead of enemy damage so health has a stable representation
  before combat consumes it. The first pass uses three fixed 8×8 sprites for
  full, half-full, and empty hearts; the Window-layer approach was rejected
  after its top-edge raster cutoff proved unsuitable for the current loop.
- **Inventory** — right after Gameplay systems, where "items or
  interactable objects" (see `docs/PROJECT.md`) already conceptually lives,
  but substantial enough to name explicitly rather than leave buried.
- **Title / menu / game-over flow** — closes a real gap: `docs/PROJECT.md`
  names this in the original vision, but it had no roadmap line at all.
  Placed late, near Polish, since it's most meaningful once there's an
  actual win/lose condition to bookend. Open question, not yet decided:
  title/game-over screens usually imply *some* game-state machine
  (title → playing → game-over), and the code is currently one linear
  `MainLoop` — whether to bake in minimal state-switching early or retrofit
  it once Hazards/Enemies give us a real "you died" condition is worth
  deciding deliberately when we get closer, not assumed now.

See `notes/2026-08-18-spelunky-design-principles.md` for design-research
notes (not yet authoritative) that informed some of this shape, particularly
around Hazards/Enemies/Additional areas content design later.

## Polish backlog

No current items. Add feel/tuning observations here rather than relying on
conversation history.

## Immediate next milestone

**Player traversal baseline** — the 12×16 terrain hitbox is implemented and
accepted after SameBoy edge-overhang review. Ledge catch/jump/drop and its
new hanging pose are accepted after SameBoy review. Grounded crouching is also
accepted with the 12×16 terrain hitbox unchanged. The tested three-tile
same-height gap is now the authoritative hard maximum. Two-tile minimum
platforms and the 24/32/64-pixel vertical transition limits are also accepted.
Spawn/exit safety envelopes and ordinary versus isolated boundary-case
tolerances are now defined. The common 40×32-tile level size and pre-generated
WRAM map with horizontal VRAM streaming are also settled. The static fixture
now implements 16-bit horizontal coordinates and bidirectional column
streaming, accepted after seamless SameBoy traversal across the X=256 seam and
back. The row-monotone 4×4 critical-route representation, fixed room ports,
template contract, and offline gallery/validation format are now defined. The
host-side route generator exhaustively validates all 1,024 macro topologies and
connects every room through optional branch trees before exporting seeded
HTML/TMX/JSON galleries. All 15 nonzero port masks now have authored templates
with tile-level mutual-port validation. Seed 0 was assembled with generated
spawn coordinates and the shared exit doorway, then accepted as playable in
SameBoy. A focused fixture proves that a six-row seam makes paired cells read as
one large room and that a one-way-free 32-pixel rise makes ledge catch useful.
Seeded selection now computes a maximum matching of compatible horizontal and
vertical domino seams and, when eligible, one ledge-catch boundary room;
validation rejects non-maximum or overlapping matchings, seam mismatches, and
consecutive critical-route boundary rooms. Revised seed 0 is accepted in
SameBoy. Assembly
now enforces the protected spawn and exit geometry across every topology, and
validation keeps boundary traversal out of the ordinary first and final route
transitions. Every critical-route room now also proves a directed path matching
its declared ordinary or ledge-catch class. The assembly generator's seed-0
output is accepted in SameBoy. A minimal Press Start screen now derives a
runtime seed from input timing and the divider register, and the production ROM
no longer embeds the seed-0 oracle. Complete-map fixed-seed parity is now
verified as recorded below. Directional look poses and camera look-ahead can ship in
the same milestone but are not blockers for procedural generation. See
`notes/2026-09-21-player-abilities-and-generation-prerequisites.md`.

The vertical 10×16 domino is accepted in SameBoy. Its focused ROM uses a fully
open seam, solid wall ledges, two-tile jump-away channels, and three-row cubby
clearance rather than free-floating one-way stairs. Compatible seeded
maximum-matching domino selection is implemented in both host tooling and the
runtime and accepted after manual random-seed SameBoy review. Dining-room
composition now has a machine-readable table, chair, booth, and counter
manifest. Conservative host-side reservations protect complete critical-route
rooms plus optional-room ports and seams. Deterministic host placement furnishes
eligible optional rooms without consuming the structural PRNG, exports its
choices to JSON/TMX and the HTML gallery, and passes all 65,536 seeds. Gallery
review is accepted. The RGBDS runtime now produces byte-identical furnished
maps for four fixed parity seeds spanning zero, ordinary, mixed-bit, and maximum
16-bit values. Floor furniture has passed SameBoy review. Host-side wall
fixture placement now treats each wide-seam domino as one visual chamber and
places one floor-relative menu board, mirror, clock, serving hatch, or evenly
spaced sconce pair per eligible chamber. All 65,536 host seeds pass and gallery
review is accepted. The RGBDS port passes complete decorated-map parity in
SameBoy for seeds 0, 1, 77, `$1234`, and `$FFFF`; Phil accepted the in-game result
on 2026-10-05.

## Next development round — proposed order (2026-10-05)

The runtime background port is committed. Resume from this accepted dining-room
baseline; the following steps are planned, not implemented or approved as one
combined change. Keep the gallery → review → runtime → parity → playtest cadence.

1. **Finish subtle rear-wall dressing.** Start with a small host-side wallpaper
   motif pass using the existing atlas. Use a consistent chamber-relative grid
   and restrained density; preserve wall fixtures, furniture, structural tiles,
   and protected clearances. Make this the final cosmetic pass for now. Review
   a 256-seed gallery and representative Tiled maps, validate all 65,536 seeds,
   then port accepted rules to RGBDS and repeat decorated-map parity. Avoid
   adding new assets or changing room geometry in this step.
   The host pass is implemented with tile 80 on a fixed chamber lattice: one
   motif per ordinary chamber and two per domino where legal. All 65,536 seeds
   pass and the 256-seed gallery is accepted. The RGBDS port now matches the
   complete host map for seeds 0, 1, 77, `$1234`, and `$FFFF`; production-ROM
   review is accepted.
2. **Make the exit functional.** Define Down-at-door activation and a minimal
   descent/reload state before implementation. Initially prove generation of a
   fresh dining-room map and complete player/camera/streaming reset. Keep the
   planned Patio → Dining Room → Kitchen → Freezer chain explicit; reusing the
   dining room is a test of transitions, not a change to biome progression.
   The diagonal stair animation and right-jamb masking are accepted. After the
   Chef disappears, the runtime advances to a fresh seed and immediately uses
   a shared boot/transition load path to regenerate the dining room and reset
   player, input, camera, and streaming state. Fixed- and fresh-seed diagnostics
   pass, and hands-on production traversal accepted the fresh-level spawn.
3. **Build the first gameplay interaction.** Specify and implement the frying-pan
   attack and its sprite poses in a focused fixture, then introduce one enemy
   and the minimum damage/recovery rules needed to test combat. Review these as
   separate steps before adding encounter placement to generated rooms. The
   B-button wind-up/strike/recovery animation and separate pan composite are
   implemented and accepted in a fixed-seed fixture. The three-heart HUD and
   transient-pan cleanup are also accepted. The WEINER's four-pose horizontal
   cycle and synchronized rightward floor crawl are accepted in the focused
   enemy fixture. Its four poses now have calibrated 14-pixel-wide contact
   bounds with pose-specific heights that follow the changing body mass while
   excluding the narrow arch crown. Pan overlap now resolves in world space
   against those bounds, permits only one hit per enemy per swing, and despawns
   the one-health fixture WEINER. WEINER contact now removes a half-heart,
   pushes the Chef four solid-aware pixels, and grants 60 frames of flickering
   invulnerability. Zero health now freezes gameplay, launches the wide-eyed
   Chef through a collision-free death arc, and ends at a Game Over screen whose
   Start prompt returns to the title for a fresh run. Sprite composition now
   uses a 160-byte WRAM shadow buffer and one early-VBlank OAM DMA; hands-on
   scrolling and animation stress testing confirmed that the prior blanking and
   ghosting are gone. Pan art and damage reach are capped at one 8-pixel tile beyond the
   Chef's visual edge and terrain hitbox respectively. The same 18-frame swing
   travels from an overhead opening capable of catching a flying enemy one tile
   above, through a forward slash, to the accepted waist-height finish.
   Host and RGBDS dining-room population now uses level-specific rosters.
   Dining Room 1 guarantees WEINER, PANCAKE, and FRIED_EGG populations; Dining
   Room 2 guarantees BURGER, PANCAKE, FRIED_EGG, and ICE_CUBE populations.
   DISCO_FRY is reserved for a later Kitchen roster. Species-specific candidates
   allow WEINER floor, ceiling, and wall starts plus supported starts for the
   other grounded mobs. JSON/TMX spawn
   metadata and gallery overlays expose every placement; exhaustive host
   validation covers all 65,536 seeds. Additional weighted slots remain a
   later density-tuning pass.
4. **Reward exploration.** Introduce a collectible and optional-room placement,
   followed by breakable eggs and lifting/throwing. Prefer better treasure farther
   from the critical route, while keeping nearby side rooms worthwhile. Tune the
   reward rule once actual items exist. Host composition now places two to four
   breakable eggs, prefers rooms farthest from the critical route, rolls heart
   contents at 50 percent, and guarantees at least one heart-bearing egg. The
   RGBDS port mirrors placement and contents selection and passes fixed-seed
   parity for seeds 0, 1, 77, `$1234`, and `$FFFF`. Next, add exactly one
   deterministic key-bearing egg per level, its pickup and HUD icon, and require
   and consume that level-local key when activating the exit.
5. **Expand the biome vocabulary.** Reuse the proven generation/composition
   contracts for Patio, Kitchen, and Freezer, reviewing assets in small groups.
   Freezer sliding, boss-arena exceptions, and the final boss remain explicit
   later work. The runtime queue now begins Patio 1 → Patio 2 → Dining Room 1 →
   Dining Room 2, with generated biome and roster profiles sourced from
   `data/biomes.json`. The approved Patio atlas, fixture vocabulary, host-side
   seeded composer, 256-seed gallery, exhaustive validation, RGBDS composer,
   fixed-seed parity, and production presentation are complete. Patio furniture,
   mobs, and treasure eggs now retain their required clearances and distribute
   eggs across distinct rooms where the generated layout permits. The
   post-Patio bank and runtime budgets are recorded, and the production build,
   all active focused fixtures, and the full host verification suite pass.
   A review-only Kitchen pilot now tests glazed rear tile, heavier tiled
   structure, stainless work surfaces, and sparse wall-mounted equipment at
   native resolution. The visual direction is accepted and ROMX bank 3 is now
   reserved for Kitchen. Permanent Kitchen-local BG IDs are allocated with 21
   growth slots while preserving the shared structural, exit, and font ranges.
   The base `gfx/kitchen.png` sheet, TSX metadata, and collision table now
   implement the accepted structural/rear reskin and preserve shared exit/font
   tiles byte-for-byte. A focused Kitchen fixture now proves identical solid
   occupancy, floor and wall thickness, seams, and exit collision against the
   accepted Patio reference. Next, add Kitchen furniture incrementally.

Do not replace free-floating traversal platforms wholesale while dressing rooms.
Floor-level furniture cannot supply the same ascent routes; replacing those
platforms requires new structural ledges/templates and renewed traversal proof.
Look-up art and held Up/Down camera inspection remain useful independent player
polish, but are not prerequisites for the next cosmetic pass.

## Completed

- **2026-09-21 — Tileset backgrounds (first-biome baseline).** Completed a
  128-tile dining-room atlas with structural connectivity variants, rear
  surfaces and trim, passable wall details, one-way table/chair/booth/counter
  furniture, and the shared descent doorway. PNG, TSX, TMX, raw tilemap,
  collision table, build wiring, and SameBoy review are all in place. The
  other biome tilesets remain under Additional areas; level generation can
  now use Dining Room as its first complete visual test vocabulary.

- **2026-08-27 — Camera / room traversal.** Explicit `SCX`/`SCY` init at
  boot (closing a long-standing "never set, happens to read 0" gap), then
  a `UpdateSprites` refactor to split world coordinates (`PlayerX`/
  `PlayerY`, used as-is for collision) from screen coordinates (derived as
  `world − scroll` right before writing OAM) — necessary because sprites
  don't scroll with the background on real hardware. Horizontal
  camera-follow shipped first (widened world, centered/clamped `SCX`, a
  far-right landmark block to confirm scrolling), then vertical
  camera-follow (`SCY`, same pattern) after a deliberate scope discussion:
  Spelunky's real world is ~4 screens per axis, far beyond the hardware's
  fixed 32×32-tile (256×256px) map ceiling, so true bigger-than-one-map
  worlds need tile-map *streaming* — explicitly deferred to pair with the
  future Level generation milestone, once there's real content to stream.
  Extending the world's height ahead of that also resurfaced a dormant
  8-bit overflow risk in long falls (`PlayerY + PlayerVelY` past 255),
  fixed with a falling-only velocity cap plus a carry-flag-based overflow
  check verified against `man 7 gbz80`'s per-instruction flag semantics.
  See `docs/LEARNING.md` for the new concepts.
- **2026-08-18 — Jumping.** Gravity (WRAM `PlayerVelY`, a signed
  two's-complement value, incremented every frame) plus an edge-detected
  A-button jump trigger, generalized to work from any grounded height (true
  ground *or* standing on a solid tile — not just the screen-bottom
  clamp). Vertical collision built symmetrically: `.checkRising` (head-bump,
  checking top-edge points) mirrors the existing falling/landing check
  (bottom-edge points), both converging on a shared `.applyFall`. Full
  squash/stretch/settle animation — jump/ascent/crouch poses reusing the
  same tile-swap mechanism as idle/walk, gated by velocity sign/magnitude
  and a landing timer. Two second platform test tiles added for verifying
  landing, head-bump, and platform-to-platform jumping together. Hit and
  fixed three real bugs along the way: two register-clobbering bugs (`B`
  holding the D-pad reading, `C` holding a tentative position, both
  clobbered by unaccounted-for `IsWall` calls), and a bug where the
  walk-cycle animation's range check didn't validate its upper bound,
  letting a leftover jump-pose value be misread as "continuing the walk
  cycle" and corrupted into the wall tile's own index. See
  `docs/LEARNING.md` for the new concepts.
- **2026-08-18 — Collision.** Two layers: screen-boundary clamping
  (`PlayerX`/`PlayerY` snapped to valid ranges after movement, so the
  player can no longer walk off any edge or wrap via 8-bit overflow), and
  real tile-based wall collision against a hand-authored placeholder wall
  tile (solid `$FF`, tile index 33) arranged as a 4×4 test block via a new
  `IsWall` subroutine — converts a pixel coordinate to a tile-map address
  (`SRL` ×3 for ÷8, `ADD HL,HL` ×5 for ×32) and compares against the wall
  tile index, returning its answer in the zero flag. Checked from two
  corners per direction (since the 16×16 sprite spans 2 tile rows/columns),
  wired into all four movement directions. **The 4×4 black test block is
  an arbitrary placeholder** — expect it to be removed or replaced once
  real level content exists; it did its job proving the collision
  mechanism works, nothing more. Hit a real linker error mid-step from an
  ambiguously-worded GUIDE instruction (two line numbers named in one
  sentence); see `docs/DECISIONS.md`. See `docs/LEARNING.md` for the new
  concepts.
- **2026-08-18 — Player animation.** Full idle/walk animation, built in four
  stages: bulk-loaded all 8 frames (`gfx/ChefA1.png`, cropped to individual
  frames) into VRAM in one combined `INCBIN`+nested-loop pass; added a
  WRAM frame-timer to alternate the 2-frame idle "bop" (decoupling
  animation speed from the 60fps loop); switched to the 6-frame walk cycle
  while any direction is held, with explicit transition-snapping between
  the idle/walk tile ranges; added horizontal flip (`OAM` attribute bit 5)
  for left-facing movement, which required swapping *which* quadrant each
  tile renders in, not just setting the flip bit. `UpdateSprites` now reads
  a dynamic `PlayerTileBase` instead of hardcoded literals. Hit a real `jr`
  range-limit error as `MainLoop` grew (fixed with `jp`), and a missed
  `ld a, 1` that left `PlayerTileBase` briefly wrong at boot (self-masked
  by the transition logic, but fixed properly anyway). See
  `docs/LEARNING.md` for the new concepts.
- **2026-08-18 — Player sprite, Movement.** Replaced the reused checkerboard
  placeholder with a real 16×16 chef, composed of 4 hardware sprites (8×8
  each, since the Game Boy has no native 16×16 sprite mode) driven by one
  WRAM-backed authoritative position (`PlayerY`/`PlayerX`) and a shared
  `UpdateSprites` subroutine (first use of `CALL`/`RET` and the stack).
  Built a real asset pipeline: Aseprite → grayscale/no-alpha PNG →
  `rgbgfx -c dmg=E4` → `INCBIN`, replacing hand-typed tile bytes. D-pad
  movement is direct 1px/frame WRAM increment/decrement — checking all 4
  direction bits independently, so diagonals work as a side effect of the
  design, not extra code. **This is not final movement or a final look**:
  no animation yet (a walk-cycle spritesheet, `gfx/ChefA1.png`, is already
  on hand for later), and no platformer physics — jumping, falling/gravity,
  climbing, ducking, punching are all still ahead, most immediately under
  the "Jumping" milestone below. See `docs/LEARNING.md` for the new
  concepts (WRAM, `CALL`/`RET`, the DMG-transparency-vs-alpha gotcha, the
  multi-sprite composite pattern).
- **2026-08-17 — Movable object.** Cleared all 40 OAM slots (`$FE00`–`$FE9F`)
  before writing one sprite's 4 bytes, to avoid stray garbage sprites from
  undefined power-on OAM contents. Set `LCDC` bit 1 (object display) and
  gave the sprite its own palette (`OBP0`, deliberately different from
  `BGP`, since sprites don't use the background palette — a fact made very
  visible by two back-to-back rendering surprises, see `docs/LEARNING.md`).
  Read the D-pad each frame and adjusted the sprite's OAM `Y`/`X` bytes
  directly (no separate WRAM copy needed yet). Hit two real bugs: an `h1`
  typo for the `hl` register, and — more instructively — a GUIDE step that
  said "insert between X and Y" where X appeared twice in the file, landing
  the movement code in one-time setup instead of the per-frame loop. That
  one produced a new working agreement: GUIDE steps anchor with line
  numbers now, see `AGENTS.md` and `docs/DECISIONS.md`.
- **2026-08-17 — Input.** Restructured `Start:`'s dead-end hang loop into a
  real `MainLoop:` that synchronizes to VBlank once per frame (a two-phase
  wait — waiting out any current VBlank before waiting for the next one —
  since a single-phase check would fall through immediately on a repeat
  visit). Reads the joypad (`$FF00`) and inverts `BGP` while A is held.
  Hit two real bugs along the way: a `jr nc`/`jr c` mixup that broke the
  frame-pacing wait, and a joypad select-bit transposition that made "A"
  actually respond to "Right." Both found and fixed by reasoning through
  the logic, not just by the assembler. See `docs/LEARNING.md`.
- **2026-08-17 — Visible background.** Extended `src/main.asm`'s `Start:`
  routine: wrote a checkerboard tile into VRAM tile data (`$8000`), cleared
  and filled the whole 32×32 background tile map (`$9800`) with that tile's
  index, set `BGP` (`$FF47`) to the standard identity palette (`$E4`), and
  re-enabled the LCD via `LCDC` (`$FF40`) with the matching tile-data/tile-map
  addressing bits set. Confirmed in SameBoy: full-screen checkerboard,
  verified both by hand-decoding the built ROM's bytes against the linker
  map and by visual confirmation. See `docs/LEARNING.md` for the new
  concepts (tile format, `LCDC`/`BGP`, 16-bit vs. 8-bit `inc`/`dec`).
- **2026-08-17 — ROM builds, ROM boots.** Hand-wrote the smallest possible
  ROM (`src/main.asm`): fixed-address entry-point jump at `$100`, header
  padding via `ds`/`@`, and an infinite loop at `$150`. Assembled, linked,
  and fixed with `rgbasm`/`rgblink`/`rgbfix -v -p 0xFF`. Confirmed booting
  in SameBoy: logo/chime plays, then holds a stable frame — expected, since
  the PPU keeps redrawing whatever's in VRAM and our loop never touches it.
  See `docs/LEARNING.md` for the `rgbfix` padding gotcha hit along the way.
