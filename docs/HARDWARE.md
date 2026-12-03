# Hardware Constraints — Game Boy

Status: **skeleton**. Categories are listed because they're already known to
matter for this project; concrete numbers get filled in (and verified,
where practical) as we actually reach the point of needing them, rather
than front-loading a full hardware manual before it's relevant.

## Categories we know we'll need to track

- Display: 160×144 resolution
- Tile architecture: 8×8 tiles
- Sprite limits (total and per-scanline)
- VRAM restrictions
- WRAM / HRAM limits
- ROM banking
- CPU timing
- VBlank timing
- Audio channels

## Filled in so far

- **Display: 160×144px, background tile map is a fixed 32×32 tiles
  (256×256px).** `SCX`/`SCY` (`$FF43`/`$FF42`) pick which 160×144 window of
  that map is shown; the map wraps at its edges. This is a hardware
  requirement, not a convention — there is no mode that gives a bigger
  background map. A world bigger than 256×256px needs tile-map *streaming*
  (rewriting map rows/columns near the scroll edges). Horizontal streaming is
  now implemented for the 320×256px fixture. See `docs/ARCHITECTURE.md`.
- **Tile data: 8×8 tiles, 2bpp planar** (16 bytes/tile: 2 bytes/row, low +
  high bit-plane as separate bytes, not interleaved per pixel). Tile data
  lives at `$8000`–`$97FF`; `LCDC` bit 4 picks unsigned (`$8000`-based) vs.
  signed (`$9000`-based) addressing for background/window tiles. **Sprite
  tiles always use unsigned `$8000` addressing**, regardless of that bit.
- **OAM (`$FE00`–`$FE9F`): 40 sprite slots, 4 bytes each** (`Y`, `X`, tile
  index, attributes). Not guaranteed zero at power-on — needs explicit
  clearing. CPU access is blocked during LCD modes 2 and 3. The runtime builds
  a 160-byte WRAM shadow and transfers it with `$FF46` OAM DMA at the start of
  VBlank; the DMA wait routine must execute from HRAM because the main bus is
  blocked during the transfer. Stored `Y`/`X` are offset (`Y = screen
  row + 16`, `X = screen column + 8`) so any position, including partially
  off-screen, is representable without negative numbers. **Sprite coordinates
  are always screen-space — sprites do not scroll with the background.** No
  native 16-pixel-wide sprite mode; a 16×16 character is 4 coordinated 8×8
  OAM entries. For sprites, color index 0 is unconditionally transparent
  regardless of palette, leaving exactly 3 opaque indices per tile.
- **Palettes: `BGP`/`OBP0`/`OBP1` (`$FF47`/`$FF48`/`$FF49`), 2 bits × 4
  entries each.** Sprites never read `BGP`. Only 4 physical gray shades
  exist on DMG hardware at all (not a software limit).
- **Joypad: `$FF00`/`P1`/`JOYP`, active-low and multiplexed.** `0` =
  pressed. Bit 5 selects the action group (A/B/Select/Start), bit 4 selects
  the direction group (Right/Left/Up/Down) — only one group readable at a
  time, and the register needs a settle read or two after switching which
  group is selected before it's trustworthy.
- **WRAM0: our own mutable state, uninitialized at power-on** — a bare `db`
  reserves a byte with no starting value; anything meaningful has to be set
  by code after boot. It now contains player/camera state and the complete
  current-biome logical tile map; no WRAM bank switching is used.
- **A generated 40×32-tile level fits in WRAM but not in one VRAM background
  map.** Its 1,280 one-byte tile IDs fit in the 4 KiB WRAM0 region alongside
  current state, leaving 2,800 bytes in the current linked build. The
  32×32 VRAM map can hold the full height but only 32 of the 40 columns, so the
  renderer must replace eight wrapped columns as the camera moves. A second
  VRAM background map cannot extend the first one horizontally; `LCDC` selects
  one whole map at a time. Bidirectional horizontal streaming is implemented
  for the static dining-room fixture.
- **MBC5 banking is active.** ROM0 owns bank switching and cross-bank entry
  points, bank 1 owns the actor/runtime baseline, and bank 2 owns shared level
  generation including Patio composition. Patio presentation data remains in
  ROM0. Bank 3 is reserved for Kitchen presentation and Kitchen-specific
  generation data but remains empty until those reviewed assets are built.
  Precise CPU/VBlank cycle timing and audio channels remain pending.
