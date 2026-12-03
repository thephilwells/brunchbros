# Decisions Log

Short, dated records of engineering decisions actually made. Newest first.

---

## 2026-12-03 — ROMX bank 3 is reserved for Kitchen

**Decision:** The accepted Kitchen visual pilot satisfies the asset-review gate
for bank ownership. ROMX bank 3 is reserved for Kitchen presentation and
Kitchen-specific generation data. Actor/runtime code remains in bank 1 and
shared generation remains in bank 2.

**Why:** Reserving the bank now gives the reviewed biome a clear ownership
boundary without allocating banks to hypothetical future content. Kitchen's
permanent local BG IDs are recorded separately in its visual vocabulary.

**Status:** Reserved and empty. The production ROM still uses zero bytes in
bank 3.

## 2026-12-03 — Kitchen preserves shared structural geometry

**Decision:** Kitchen is a biome reskin over the established room topology and
full-solid floor and wall thickness. It keeps the existing room templates,
seams, traversal clearances, placement fitting, and reachability calculations.
Kitchen may change structural pixels, rear surfaces, optional furniture,
cosmetics, and encounter profiles without changing those geometric contracts.

**Why:** A distinct Kitchen presentation does not justify recalculating the
proven generation and traversal rules. Matching the existing tile thickness
also keeps cross-biome parity and validation meaningful.

**Status:** Accepted. ROMX bank 3 is reserved and the permanent Kitchen-local
BG allocation is recorded in `docs/KITCHEN_VISUAL_VOCABULARY.md`.

## 2026-11-18 — Patio host composition precedes the RGBDS port

**Decision:** Patio uses the shared 4×4 topology, reservations, traversal,
mob, and treasure contracts with Patio-specific structural ledges, furniture,
background fixtures, clouds, and a bottom-world shrub/fence horizon. Optional
furniture yields deterministically when a full furnishing set would prevent a
required mob or treasure population.

**Why:** The accepted Patio vocabulary can be reviewed across seeded worlds
without changing production or weakening hard encounter, key, heart, and
traversal guarantees.

**Status:** Complete. Host composition passes both Patio profiles across all
65,536 seeds. The RGBDS composer passes fixed-seed parity and now supplies the
production Patio levels with their accepted structural, furniture, background,
mob, and treasure placement rules.

## 2026-11-11 — Level progression and biome profiles are data-driven

**Decision:** `data/biomes.json` owns the ordered run queue, biome ownership,
visual/generation profile names, and level-specific mob eligibility. The first
implemented queue is Patio 1 → Patio 2 → Dining Room 1 → Dining Room 2. Patio
uses Dining Room presentation only as a temporary progression prototype.

**Why:** Level kinds need stable global identities before new biome assets are
banked. Keeping progression and encounter eligibility in one manifest prevents
runtime, host generation, and parity tooling from assigning different meanings
to the same level-kind index.

**Status:** Implemented. MBC5, the four-level progression queue, and Patio's
production presentation are active. Patio fit in ROM0 and the shared generation
bank, leaving the next ROMX bank unassigned until another biome has reviewed
assets.

## 2026-10-27 — Every level exit requires one egg-dropped key

**Decision:** Every generated level contains exactly one key-bearing treasure
egg. The other eggs keep the existing heart-or-empty roll, including the
separate guarantee that at least one egg contains a heart. Collecting the key
sets a level-local inventory flag and displays a fixed HUD icon. Down at the
exit only starts the descent while that flag is set; successful activation
consumes the key, and the next level begins without one.

**Why:** Requiring the key turns optional-room exploration into a required
level objective while preserving the critical route's geometric guarantees.
Making the key level-local ensures every generated layout must be explored and
prevents one pickup from bypassing later levels.

**Status:** Approved requirement; implementation pending.

---

## 2026-10-05 — Background fixtures are selected per visual chamber

Menu boards, mirrors, clocks, sconces, and serving hatches are placed as
passable wall fixtures. A single room is one visual chamber; a matched wide-seam
domino is one chamber spanning both room cells. Each eligible chamber receives
one composition, placed wholly inside its floor-bearing room cell or cells.
Every fixture bottom is two tiles above the chamber floor; vertical dominoes use
the lower cell's floor rather than their removed internal boundary. A sconce
composition is a symmetric pair at the one-third and two-thirds wall positions,
and is ineligible when either exact mounting point is obstructed.

Critical-route reservation alone does not block cosmetic wall art, but ports,
wide seams, spawn and exit envelopes, and ledge-catch rooms do. Selection uses
an independent chamber-local seed mix, so it cannot change topology or advance
the structural PRNG. Floor furniture yields when a wall fixture already owns a
candidate cell.

**Status:** Host gallery accepted. Implemented in RGBDS with complete-map parity
passing in SameBoy for seeds 0, 1, 77, `$1234`, and `$FFFF`. Phil's subsequent
SameBoy review accepted the dining-room result on 2026-10-05.

---

## 2026-10-04 — Orient dining chairs toward the nearest wall

Floor-placed dining chairs choose between authored left- and right-facing tile
layouts so the chair back faces the nearest full-solid wall along its seat row.
Ties face left. The mirrored layout uses separate tile IDs because the DMG
background map cannot flip individual tiles.

**Status:** Implemented in host composition, TMX/JSON export, and RGBDS runtime;
both orientations are covered by exhaustive host validation.

---

## 2026-10-04 — Optional-room furniture uses an independent deterministic selection

**Decision:** Enumerate floor-anchored table, chair, booth, and counter
positions only in optional rooms, excluding ledge-catch rooms and protected
cells. Place exactly one group in every room with candidates, selecting its
component and position from a seed/room-local mix that does not advance the
structural PRNG.

**Why:** Furniture should make branches worth inspecting without changing the
critical route or coupling later dressing changes to topology generation.
Keeping the random streams independent preserves a seed's structural layout
while furniture rules are tuned.

**Status:** Implemented in host composition and the RGBDS runtime. All 65,536
16-bit seeds pass host composition validation; fixed-seed SameBoy ROMs match
the complete host tilemap for seeds 0, 1, `$1234`, and `$FFFF`. See
`specs/dining-room-composition.md`.

---

## 2026-09-25 — Furniture dressing cannot carry the required route

**Decision:** Dining-room furniture is a deterministic pass after structural
route validation. Tables, chairs, booths, and counters must sit on continuous
full-solid floors outside protected traversal reservations. Removing all
furniture must leave the required route valid.

**Why:** Furniture provides biome identity and optional one-way surfaces, but
its later density and placement will change as enemies, loot, and other room
content arrive. Keeping structural reachability independent lets those systems
be tuned without reopening the generator's core movement proof.

**Status:** The four accepted furniture groups have a verified machine-readable
manifest. Conservative host-side reservations, seeded optional-room placement,
HTML/TMX gallery overlays, and matching runtime placement are implemented. See
`specs/dining-room-composition.md`.

---

## 2026-09-25 — Seeded room pairing uses compatible maximum matching

**Decision:** Pair rooms by computing a maximum matching over compatible edges
of the seeded 16-room connection tree. All horizontal edges are compatible. A
vertical edge is compatible only when its upper room is not the spawn room and
has no side port. Matching cardinality takes priority, then coverage of
multi-port rooms, with numeric room order resolving exact ties.

**Why:** Domino rooms should dominate without allowing a cell into two pairs.
Fully opening a vertical seam beneath an upper side doorway removes the floor
that makes that doorway traversable, while opening beneath the spawn conflicts
with its protected support. Keeping those seams standard preserves the already
validated room contracts.

**Status:** Implemented in the host generator and RGBDS runtime. All 1,024
topologies and 4,096 deterministic seeds pass host validation, producing four
to eight dominoes per level and both orientations across the seed set. Accepted
after manual multi-seed SameBoy review.

---

## 2026-09-25 — Vertical dominoes use structural ledges, not furniture stairs

**Decision:** Prototype a 10×16 vertical domino with an eight-tile open seam
and no one-way platforms. Its upward route begins with the accepted 32-pixel
ledge catch and continues across full-solid wall ledges. Dining tables,
benches, booths, and counters remain floor-level dressing by default.

**Why:** The free-floating one-way platforms used to measure movement will not
represent most finished dining rooms. High ceilings therefore need viable
structural traversal before furniture is placed, making ledge catch a useful
part of ordinary room composition.

**Status:** Accepted in SameBoy after establishing two-tile horizontal channels
between opposing catch ledges and three empty rows above the final cubby
landing. Its geometry now participates in compatible seeded maximum matching.

---

## 2026-09-24 — Start timing selects the runtime level seed

**Decision:** The title screen increments a 16-bit frame counter while waiting
for a fresh Start press. Startup mixes that counter with the divider register,
normalizes the all-zero xorshift state to `$ACE1`, advances xorshift once, and
preserves the result in `SelectedSeed` before generating the level.

**Why:** Human timing provides enough variation for this single-player Game Boy
game without persistent storage or a platform entropy source. Preserving the
chosen seed makes future reproduction and diagnostics possible.

**Status:** Implemented. The production ROM no longer carries the seed-0 parity
oracle; deterministic seed 0 remains available to host generation tools.

---

## 2026-09-23 — Runtime generation begins with an embedded parity oracle

**Decision:** The first RGBDS generator runs seed 0 during boot and compares
all 1,280 generated tile bytes against the host-generated seed-0 map still
embedded in ROM. A mismatch stops before the LCD is enabled. The oracle remains
temporary while several fixed seeds are checked, then leaves the production
ROM once runtime parity is established.

**Why:** A successful build only proves assembly syntax. Comparing inside the
Game Boy execution path catches PRNG, draw-order, template transformation, and
tile-connectivity differences before changing how seeds are selected.

**Status:** Seed-0 runtime output was accepted in SameBoy. The embedded oracle
was removed when title-screen seed selection shipped; external dumps for
multiple golden seeds remain pending. See `specs/level-generation.md`.

---

## 2026-09-23 — Seeded variants use reciprocal seams and traversal classes

**Decision:** Each seeded level initially selects one horizontal wide seam,
recorded as reciprocal port bits on its paired rooms. Eligible rooms may receive
the `ledge_catch` traversal class, which materializes the accepted four-tile
solid rise. Boundary-class rooms cannot be consecutive on the critical route.

**Why:** Keeping seam shape and traversal character separate from the 15 base
port masks adds meaningful spatial variation without multiplying every topology
template. Reciprocal and sequencing validation prevents incompatible room edges
and clusters of maximum-tolerance traversal.

**Status:** Superseded by the 2026-09-25 compatible maximum-matching selector.
The original matched wide seam and generated ledge-catch room were accepted in
SameBoy as revised seed 0.

---

## 2026-09-23 — Prototype wide seams and required ledge-catch rooms separately

**Decision:** Before expanding seeded template selection, test two experimental
variants in one focused fixture: a matched six-row horizontal seam that merges
two subrooms visually and a sparse room whose 32-pixel solid rise requires
ledge catch. The prototype remains separate from the accepted 15-mask library.

**Why:** Seed 0 proved the placement pipeline but exposed two content problems:
fixed narrow seams make every grid cell read as a separate room, while repeated
one-way staircases make the accepted ledge ability unnecessary.

**Status:** Accepted in SameBoy. The six-row seam reads as one large chamber,
and the one-way-free 32-pixel rise successfully requires ledge catch. See
`data/room-templates/dining-room-prototypes.json`.

---

## 2026-09-23 — Upward one-way landings require jump headroom

**Decision:** A required one-way landing under a full-solid ceiling needs at
least three empty tile rows between the platform surface and ceiling.

**Why:** Two rows exactly fit the Chef's 16-pixel standing hitbox but leave no
room for the upward arc and horizontal alignment needed to land from below.
SameBoy review exposed this in the initial N|S room playtest.

**Status:** Implemented in the semantic-template validator and representative
vertical rooms. See `specs/level-design-rules.md`.

---

## 2026-09-23 — Baseline room templates certify all declared ports

**Decision:** Room templates use 10×8 semantic grids containing empty,
full-solid, and one-way cells. A baseline template matches one exact nonzero
port mask and must eventually certify bidirectional traversal between every
declared port, rather than multiplying templates by directed entry/exit pairs.

**Why:** The same room can safely appear on the critical route or an optional
branch, and branch traversal cannot strand the player based on which doorway
was used. Semantic cells keep collision geometry independent from biome art.

**Status:** Implemented for all 15 nonzero port masks. The validator certifies
fixed boundaries, support surfaces, traversal limits, and directed reachability
between every declared port. See `specs/level-generation.md`.

---

## 2026-09-23 — Every ordinary room is reachable

**Decision:** After creating the guaranteed critical route, generation adds
seeded reciprocal connections from the connected graph to one unconnected
neighbor at a time until all 16 rooms are reachable. The initial optional-room
graph is a tree: dead ends are allowed, sealed filler rooms and loops are not.

**Why:** Every generated room should be explorable even when it is not needed
to reach the exit. Growing outward from the already-valid critical route adds
optional branches without weakening or rerouting the solution path.

**Status:** Implemented in the host generator and build-time seeded ROM map.
Runtime assembly generation remains pending. See `specs/level-generation.md`.

---

## 2026-09-23 — Critical routes use one directed horizontal run per row

**Decision:** A seeded route starts in any top-row room. On each of the first
three rows it makes one non-reversing horizontal run to a selected descent
column, then moves south. On the bottom row it makes one horizontal run to the
exit. The ordered route contains 4–16 unique room indices; reciprocal port bits
use west/east/north/south in the low nibble of a 16-byte room table.

**Why:** This retains horizontal and downward layout variety while guaranteeing
termination, staying in bounds, and avoiding revisited rooms without repair
logic. The ordered sequence records critical direction independently from any
later optional connections.

**Status:** Implemented in the host generator with authored templates selected
by exact port mask. The runtime assembly port remains pending. See
`specs/level-generation.md`.

---

## 2026-09-23 — Generated levels have offline galleries and batch validation

**Decision:** A host-side generator will export each seed as TMX and JSON plus
an HTML contact-sheet gallery and aggregate summary. It validates topology,
ports, clearances, transition limits, and tile-level spawn-to-exit reachability.
The host and assembly generators use the same deterministic contract and are
compared byte-for-byte on golden seeds.

**Why:** Reviewing hundreds of labeled layouts together reveals repetition and
corner cases much faster than playing every seed. Machine validation rejects
structural failures, while retained seeds and SameBoy sampling still test real
physics, feel, and hardware timing.

**Status:** Implemented for macro topology, authored-template assembly,
per-template port reachability, and seeded TMX/JSON output. Protected-clearance
validation, transition classification, and runtime parity remain pending. See
`specs/level-generation.md`.

---

## 2026-09-21 — Biome levels use a pre-generated 40×32 logical map

**Decision:** Every biome uses a 4×4 grid of 10×8-tile subrooms, producing a
40×32-tile (320×256-pixel) level. The complete current biome is generated up
front into a 1,280-byte WRAM tile buffer. Collision and generation use that
logical map, while the 32×32 VRAM background map acts as a horizontal ring
buffer. Only logical columns 32–39 require streaming into wrapped physical
columns 0–7. Logical X coordinates become 16-bit; Y remains eight-bit.

**Why:** The full generated map fits comfortably in WRAM0, so there is no need
to generate rooms during play or discard off-screen structure. It cannot be
displayed as one static hardware map because the Game Boy background is fixed
at 32×32 tiles. Separating the authoritative logical map from its streamed VRAM
view preserves deterministic collision and backtracking.

**Status:** Implemented and accepted in SameBoy, including seamless forward
streaming and restoration while backtracking. See
`specs/level-design-rules.md`.

---

## 2026-09-21 — Generation separates ordinary transitions from boundary cases

**Decision:** The critical route defaults to three-tile-or-wider destinations,
gaps and rises of at most two tiles, and drops of at most four tiles. The
accepted hard limits remain available as isolated boundary cases: two-tile
landings, three-tile gaps or rises, four-tile ledge catches, and five-to-eight-
tile drops. Boundary transitions cannot be consecutive and cannot combine a
narrow destination with a maximum gap, catch, or long drop.

**Why:** Physical reachability alone is too weak a generation rule. Keeping
ordinary geometry comfortably inside the measured envelope creates variation
without making every route a traversal test, while explicit boundary cases
preserve occasional “just made it” moments under validator control.

**Status:** Implemented in host validation. Every ordered critical-route room
must provide a directed passage matching its declared class. The initial
generated ledge-catch class is limited to one isolated interior route room,
must genuinely require a catch in at least one direction, and leaves ordinary
endpoint transitions. See `specs/level-design-rules.md`.

---

## 2026-09-21 — Spawn and exit use protected safety envelopes

**Decision:** Spawn uses a full-solid platform at least three tiles wide with a
three-by-six-tile clear volume and an ordinary first transition. The 2×3 exit
uses a full-solid threshold, a two-tile approach apron on at least one side,
three clear rows across the combined four-tile span, and an ordinary final
transition. Both envelopes exclude hazards, enemies, furniture, and objects.

**Why:** The run must begin with room to understand and control the Chef, and
must end without random geometry or encounter placement obstructing the
deliberate Down interaction. Reserving these cells before dressing makes the
guarantee independently verifiable.

**Status:** Implemented in host assembly and exhaustive validation. Future
dressing and object passes must preserve the protected cells. See
`specs/level-design-rules.md`.

---

## 2026-09-21 — Required vertical transitions use 24/32/64-pixel limits

**Decision:** Required routes may rise at most three tiles (24 pixels) to an
ordinary landing or four tiles (32 pixels) to an exposed, full-solid ledge
catch. Required drops may descend at most eight tiles (64 pixels), keeping the
landing's first tile row visible at the normal camera offset. Downward landings
remain at least two tiles wide.

**Why:** SameBoy testing confirms both upward limits with the fixture's
two-tile landing and opposite-side ledge catch. The downward limit follows the
current 72-pixel player screen position: a surface 64 pixels lower begins at
screen Y=136, leaving its full eight-pixel tile row visible in the 144-pixel
viewport. Deeper mandatory drops should wait for look-down camera review.

**Status:** Accepted. See `specs/level-design-rules.md`.

---

## 2026-09-21 — Required-route platforms are at least two tiles wide

**Decision:** Mandatory landing surfaces are at least two tiles, or 16 pixels,
wide. One-tile platforms may be optional precision footholds but cannot be
required landings or spawn surfaces.

**Why:** The 12-pixel terrain hitbox cannot fit completely on an eight-pixel
tile. A two-tile surface leaves four pixels of total fit tolerance and was easy
to land on from either direction in SameBoy.

**Status:** Accepted. See `specs/level-design-rules.md`.

---

## 2026-09-21 — Three tiles is the maximum same-height required-route gap

**Decision:** A same-height required-route gap may span at most three empty
8-pixel columns, or 24 pixels. Three-tile gaps must end at an exposed
full-solid upper corner so ledge catch can recover a short landing. A one-way
surface cannot provide that recovery edge. Wider gaps require a later ability
and an explicitly capability-gated route.

**Why:** SameBoy testing confirmed that the Chef just clears the three-tile
fixture gap and that ledge catch provides meaningful recovery. This matches the
calculated 25-pixel absolute limit and leaves only two pixels of landing
overlap, so three tiles is suitable as a hard limit rather than a routine gap.

**Status:** Accepted. See `specs/level-design-rules.md`.

---

## 2026-09-21 — Crouching preserves the standing terrain hitbox

**Decision:** Holding Down while grounded gives the Chef the existing crouch
pose and suppresses horizontal movement. His terrain collision remains 12×16;
crouching does not permit shorter passages or change structural reachability.
Landing squash reuses the same pose. Exit descent and Down+A one-way
drop-through take priority over ordinary crouching.

**Why:** A pose-only terrain rule prevents generated rooms from depending on
crouch tunnels while leaving room for a shorter combat or hazard hurtbox once
those systems exist.

**Status:** Implemented and accepted in SameBoy on full-solid and one-way
support.

---

## 2026-09-21 — Ledge catch uses held direction and exposed solid corners

**Decision:** While descending, the Chef catches an exposed upper corner of a
full-solid tile only while the player holds toward it. Catch detection sweeps
every crossed 8-pixel boundary so terminal fall speed cannot skip a ledge.
One-way surfaces cannot be caught. While hanging, A jumps upward and one pixel
away from the wall, Down drops, and releasing the held direction does not
release the catch. One right-facing 16×16 pose at sprite indices 45–48 is
mirrored in OAM for left-facing hangs.

**Why:** Held direction makes catches intentional, while persistent hanging
avoids demanding continuous input after a successful catch. Requiring empty
space above and beside the solid tile limits the mechanic to true exposed
upper corners rather than arbitrary wall faces or interior seams.

**Status:** Implemented and accepted in SameBoy, including the mirrored catch
and revised hanging sprite.

---

## 2026-09-21 — Down+A drops through one-way surfaces

**Decision:** While standing on a one-way tabletop, seat, counter, or other
one-way surface, pressing Down+A will make the Chef pass downward through it.
The input never permits passage through full-solid structural tiles.

**Why:** One-way furniture should support intentional downward traversal
without weakening the collision contract of opaque walls and floors.

**Status:** Implemented and accepted in the vertical-room SameBoy playtest.
The Chef can traverse from the start to the summit and return. Full-solid
support takes priority if the hitbox overlaps both kinds.

---

## 2026-09-21 — Standing terrain hitbox is 12×16 pixels

**Decision:** Keep the Chef's visible sprite at 16×16 pixels but use a
12×16 terrain hitbox centered on `PlayerX` and ending at the `PlayerY` feet
line. Collision probes are two pixels inset from each visual side. Each
collision edge samples its two ends and center; world-edge clamps continue
to keep the full visible sprite inside the map.

**Why:** The original full-sprite box made the Chef visibly hang too far over
platform edges. A horizontal inset better matches the drawn silhouette and
gives ledge-catching a stable body width. Center probes prevent isolated
8×8 blocks from slipping between the hitbox's corner samples.

**Status:** Implemented and accepted after SameBoy edge-overhang review.

---

## 2026-09-21 — Traversal baseline precedes procedural reachability

**Decision:** Finalize the Chef's terrain hitbox and upper-corner ledge
catch/jump/drop mechanic before defining generated-room reachability. The
first generator uses a shared seeded architecture with biome parameters;
normal critical paths require only baseline abilities, while boss arenas
are curated modules. Crouch/look camera behavior may ship with the traversal
work but does not block generation if it leaves terrain reach unchanged.
Ledge catch is a baseline ability, so a critical route may include measured,
forgiving gaps whose successful traversal ends in a ledge catch rather than
a standing landing.

**Why:** Ledge catching and collision-box dimensions change which gaps,
ledges, passages, and landing areas are valid. Building a reachability
validator against temporary movement rules would encode incorrect level
constraints and force avoidable rework.

**Status:** Hitbox, ledge mechanics, crouch semantics, and the initial
traversal envelope are implemented and accepted. Generated-room rules now live
in `specs/level-design-rules.md` and `specs/level-generation.md`.

---

## 2026-09-21 — Runs descend through four ordered biomes

**Decision:** Normal progression is Patio → Dining Room → Kitchen → Deep
Freezer. Patio, Dining Room, and Kitchen end at the same recognizable 2×3
descent doorway using shared IDs 25–30. The chef enters each biome at its
configured spawn point, so no entrance asset is required. The doorway is
passable and will activate when the overlapping player presses Down. The
Deep Freezer contains the final boss; its completion flow is a later boss
design decision.

**Why:** A repeated portal gives procedural rooms a clear, consistent goal
without spending biome-specific tile budgets or requiring matching entrance
art. Explicit input prevents accidental transitions while passing the door.

**Status:** Doorway art and Tiled metadata implemented in the dining-room
fixture. Runtime biome transitions await additional biome maps and level
generation.

---

## 2026-09-18 — Counter extends the initial dining-room fixture allocation

**Decision:** Assign dining-counter tiles to IDs 112–115 in the existing
128-tile sheet. The counter is four tiles wide and two high, with a one-way
top row and passable front row. IDs 116–127 were later assigned to the shared
title font.

**Why:** The 32–63 fixture band is full, but the first sheet still has
unassigned slots. Using four of them keeps the landmark, rear, and detail
budgets intact without changing the ROM's tile loader or collision-table
size.

**Status:** Implemented and reviewed in SameBoy. See
`specs/background-tile-manifest.md`.

---

## 2026-09-18 — Furniture uses one-way seat and top surfaces

**Decision:** Booths, chairs, tables, and counters will be passable from
below and from either side, but will catch a descending chef at their
designated top surface. For booths and chairs, that surface is the seat;
backs and legs remain passable. A generated per-tile collision table uses
`0=empty`, `1=full solid`, and `2=one-way top`. ID 50 is a repeatable test
surface in the current dining-room fixture; IDs 51–55 form the dining
table, IDs 56–58 form the chair, IDs 59–63 form the booth, and IDs
112–115 form the counter. Down+A drops the Chef through these surfaces without
permitting passage through full-solid tiles.

**Why:** The existing full-solid structural tiles block all directions.
Distinct collision types keep visual furniture parts separate from the
surface the chef can stand on. Checking every crossed tile top avoids
skipping an 8-pixel surface during a 16-pixel fall.

**Status:** Mechanic, test surface, table, chair, booth, and counter
confirmed in SameBoy. See `specs/background-assets.md` and
`specs/background-tile-manifest.md`.

---

## 2026-09-18 — Adopt collaborative implementation with stepwise review

**Decision:** Phil approves each meaningful step, and the assistant may edit
code, assets, and documentation within that scope. The assistant builds and
checks its work, then leaves the changes uncommitted for Phil to review.
Commits and pushes require explicit requests. This supersedes the 2026-08-17
Navigator Mode agreement below; manual line-number guidance still applies
when Phil chooses to type a change himself.

**Why:** Phil now prefers reviewing small implemented changes to transcribing
every line, while retaining the learning value of hardware explanations and
stepwise approval.

**Status:** Active. See `AGENTS.md`.

---

## 2026-09-18 — Structural pilot uses signed BG addressing and fixed tile IDs

**Decision:** The first tileset pilot reserves BG IDs 0–127 at `$9000` with
signed BG addressing and keeps chef sprite IDs 1–44 at `$8010`. BG IDs 1–16
are full-solid 8×8 cells chosen from a four-neighbor mask; ID 0 is empty.
The remaining pilot slots stay reserved. `BGP=$E4` gives backgrounds four
distinct shades while `OBP0=$E0` preserves the chef's appearance. Tiled
local IDs match BG map bytes through the generated fixture map, but its
GIDs are converted rather than copied into the ROM.

**Why:** The Game Boy offers a separate physical 128-tile block at `$9000`
for signed BG IDs 0–127, so the pilot can grow without overwriting the
existing chef tiles. Fixed IDs and explicit collision semantics let a later
room generator select connecting shapes without inferring gameplay from
pixels. The art is intentionally a geometry/contrast pilot; biome fixtures
and their behavior still need individual review.

**Status:** Implemented for the structural pilot. See
`specs/background-assets.md` and `specs/background-tile-manifest.md`.

---

## 2026-08-18 — Working agreement: line-number anchors must still be written unambiguously

**Decision:** Citing line numbers (per the 2026-08-17 agreement below) isn't
sufficient on its own — a GUIDE step naming *two different* line numbers in
one sentence is just as ambiguous as the original repeated-text problem it
was meant to fix. Each insertion/move instruction should identify exactly
one unambiguous destination, stated plainly, not woven into a sentence that
also mentions a different line for context.

**Why:** A step said to insert a new subroutine "right after line 342...
i.e. leave `UpdateSprites` alone and instead add this after line 389" — two
line numbers, one sentence. The code landed after line 342 (the first one
named), splitting `UpdateSprites` in half: a new global label ended up
between its normal-facing block and its `.flipped` local label, which
silently rescoped `.flipped` to the new label instead of `UpdateSprites`.
`rgblink` caught it (`Undefined symbol UpdateSprites.flipped`), but only
after a full edit-and-build cycle — the rule was followed to the letter and
still produced an ambiguous instruction.

**Status:** Active. Supplements the 2026-08-17 entry below and
`AGENTS.md`'s Interaction loop section.

---

## 2026-08-17 — Working agreement: line-number anchors for GUIDE steps

**Decision:** When telling Phil where to insert or move code, use line
numbers as the anchor, not just surrounding source text.

**Why:** A GUIDE step said to insert a block "between `ldh [$ff47], a` and
`jr MainLoop`" — but `ldh [$ff47], a` appeared twice (once in `Start:`'s
one-time setup, once in `MainLoop:`). The D-pad-handling code landed in
`Start:`, ran exactly once at boot, and never moved the sprite again. The
code was typed correctly; the instruction was just ambiguous. Line numbers
don't have this failure mode the way repeated text does.

**Status:** Active. See `AGENTS.md`'s Interaction loop section.

---

## 2026-08-17 — Working agreement: skip sibling review branches

**Decision:** Since Brunch Bros is a solo project, background/agent sessions
no longer hand off worktree changes via a distinct sibling branch off
`main`. Once isolated in a worktree (still required by the session
harness), changes get copied directly onto `main` as uncommitted files for
Phil to review and commit, and the worktree gets removed afterward. This
supersedes the branch-per-handoff approach used earlier the same day (see
the now-merged, now-deleted `docs/dev-machine-retrofit` branch).

**Why:** the extra branch-off-main step exists to protect against other
collaborators or parallel agents reviewing/working against a repo at the
same time; neither applies here. As long as `main` has commit history, the
worktree tool can always branch from it, so this only works post-bootstrap.

**Status:** Active.

---

## 2026-08-17 — Dev machine retrofit

**Decision:** Development moves from the machine originally described in the
founding prompt (2015 11-inch MacBook Air, Intel i5, 8 GB RAM, macOS
Monterey 12) to Phil's current machine: MacBook Pro 18,2 (Apple M1 Max,
arm64), 64 GB RAM, macOS 26.6.1 (Tahoe). This supersedes the "Dev machine"
section previously recorded in `docs/PROJECT.md`.

Re-verified on the new machine:
```
rgbasm v1.0.1 / rgblink v1.0.1 / rgbfix v1.0.1 / rgbgfx v1.0.1  (Homebrew, arm64_tahoe bottle)
GNU Make 3.81
git 2.50.1 (Apple Git-155)
SameBoy.app present at /Users/phil.wells/Downloads/SameBoy.app
```
SameBoy is not yet on `PATH`, not installed via Homebrew, and not moved into
`/Applications` — still sitting where it was downloaded to. Fine for manual
launch; worth relocating/aliasing before we lean on scripted emulator runs.

**Why:** The original MacBook Air became prohibitively slow for running
LLM CLI agents, which this project's workflow depends on.

**Status:** Active. Supersedes the machine described in the original
2026-08-17 bootstrap entry below and in `docs/PROJECT.md`'s original "Dev
machine (as described by Phil)" section.

---

## 2026-08-17 — Bootstrap: adopt Navigator Mode and this doc structure

**Decision:** This repository is operated in Navigator Mode by default (see
`AGENTS.md`) for all future AI-assisted sessions, until Phil explicitly says
otherwise. Documentation lives in `docs/`, `specs/`, and `notes/` per the
structure described there.

**Why:** Phil is deliberately building Brunch Bros to learn Game Boy
development hands-on; the point of the project is understanding, not output.
This needs to survive across sessions/tools (Codex, Claude Code, etc.), so
it's encoded in the repo rather than left as conversational context.

**Status:** Superseded by the 2026-09-18 collaborative implementation decision.

---

## 2026-08-17 — Target hardware baseline

**Decision:** Primary target is original Game Boy / DMG. GBC-only features
are avoided unless a future decision explicitly says otherwise (to be
recorded here if it happens). Implementation language is RGBDS assembly;
no other engine/framework/runtime without discussion first.

**Why:** Stated directly in the project's founding prompt; keeps scope
honest to "real Game Boy hardware," which is a core goal of the project.

**Status:** Active.
