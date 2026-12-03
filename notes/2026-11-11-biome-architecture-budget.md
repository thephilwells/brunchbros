# Biome architecture and bank budget

The production queue is now data-driven and begins:

`PATIO_1 → PATIO_2 → DINING_ROOM_1 → DINING_ROOM_2`

Both Patio levels now use the accepted Patio presentation and runtime composer
over the shared 4×4 generation profile. Their encounter profiles remain
distinct: Patio 1 uses WEINER, while Patio 2 uses WEINER and BURGER.

## Budget after the architecture pass

- ROM0: 14,868 bytes used, 1,516 free
- ROMX bank 1: 16,143 bytes used, 241 free
- WRAM0: 2,733 bytes used, 1,363 free
- HRAM: 10 bytes used, 117 free
- OBJ VRAM: one unused tile index
- Shadow OAM: 12 reserved entries and 28 dynamic entries

Bank 1 is frozen except for fixes to code already resident there. New biome
content must not be appended to it.

## MBC5 migration

The cartridge now uses MBC5 without external RAM. ROM0 owns bank switching,
interrupts, the main loop, transitions, and cross-bank entry trampolines.
`GenerateLevelBanked` restores the previously selected bank before returning.
Generation-specific actor trampolines temporarily select bank 1 and restore
bank 2.

- Bank 1 contains the accepted actor/runtime baseline.
- Bank 2 contains shared level-generation code and generated room/template
  data.
- Patio presentation data fit in ROM0 and Patio composition fit in the shared
  generation bank 2.
- Bank 3 is reserved for Kitchen presentation and Kitchen-specific generation
  data after approval of the visual pilot.
- Later biome banks are assigned only when their reviewed assets exist.

The physical ROM is 64 KiB because Game Boy ROM sizes are powers of two; the
reserved Kitchen bank fits in the existing expansion.

## Budget after migration

- ROM0: 10,030 bytes used, 6,354 free
- ROMX bank 1: 13,673 bytes used, 2,711 free
- ROMX bank 2: 7,453 bytes used, 8,931 free
- ROMX bank 3: 0 bytes used, 16,384 free
- WRAM0: 2,734 bytes used, 1,362 free
- HRAM: 10 bytes used, 117 free

## Post-Patio production checkpoint — 2026-12-03

| Resource | Used | Free |
|---|---:|---:|
| ROM0 | 12,260 bytes | 4,124 bytes |
| ROMX bank 1 | 13,673 bytes | 2,711 bytes |
| ROMX bank 2 | 8,837 bytes | 7,547 bytes |
| ROMX bank 3 | 0 bytes | 16,384 bytes |
| WRAM0 | 2,866 bytes | 1,230 bytes |
| HRAM | 10 bytes | 117 bytes |
| OBJ tile indices | 255 of 256 | 1 |
| Shadow OAM entries | 12 reserved | 28 dynamic |

Bank 3 is reserved for Kitchen and remains empty. The 12 reserved OAM entries
are four Chef entries, four pan entries, three heart entries, and one key entry.
Dynamic actors share the remaining 28 entries; the DMG ten-sprites-per-scanline
limit still applies.

Production and all 13 active focused fixtures assemble, link, and pass
`rgbfix`. The full host verification suite passes, including both Patio
profiles and Dining Room composition across all 65,536 seeds.
