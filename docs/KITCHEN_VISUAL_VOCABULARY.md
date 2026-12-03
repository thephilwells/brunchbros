# Kitchen visual vocabulary

Status: **accepted visual pilot; permanent atlas allocation recorded**

Kitchen is a presentation reskin over the shared 4×4 topology and structural
geometry. Tile meanings, floor and wall thickness, room templates, seams,
traversal clearances, placement fitting, locked exit behavior, and Treasure Egg
behavior remain unchanged.

Its identity comes from glazed subway-tile rear walls, heavier square-tile
structure, stainless work surfaces, rectilinear equipment, and sparse
wall-mounted tools. The accepted native-resolution pilot is
`gfx/kitchen_visual_pilot.png`.

## Traversable furniture

| Family | Footprint | Collision | Visual language |
|---|---:|---|---|
| Prep table | 5×3 | One-way worktop | Thin stainless rim, open legs, low shelf |
| Range | 4×4 | One-way stovetop | Dark burners, compact controls, inset oven |
| Sink counter | 6×4 | One-way countertop | Recessed basin, short faucet, cabinet body |

Furniture remains optional traversal. Placement cannot alter required routes or
occupy room ports, seams, catch ledges, spawn, exit, mobs, or Treasure Eggs.

## Rear cosmetics

| Family | Footprint | Placement | Visual language |
|---|---:|---|---|
| Vent hood | 4×3 | High wall | Stepped stainless canopy and narrow vent stack |
| Order-ticket rail | 5×2 | High wall | Dark rail with irregular pale tickets |
| Utensil rail | 5×2 | High wall | Sparse hanging pan, ladle, tongs, and spatula silhouettes |

Rear cosmetics are passable and replace rear-wall cells. They remain above
ordinary actor traffic and sparse enough to preserve Chef, mob, egg, heart, and
key readability.

## Permanent atlas allocation

| IDs | Owner | Count |
|---|---|---:|
| 0–16 | Kitchen structural variants; shared neighbor-mask meanings | 17 |
| 17–24 | Kitchen rear surfaces and trim; shared semantic roles | 8 |
| 25–30 | Shared closed exit; unchanged | 6 |
| 31 | Shared reserved slot | 1 |
| 32–38 | Prep table | 7 |
| 39–51 | Range | 13 |
| 52–66 | Sink counter | 15 |
| 67–74 | Vent hood | 8 |
| 75–80 | Order-ticket rail | 6 |
| 81–86 | Shared open exit; unchanged | 6 |
| 87–94 | Utensil rail | 8 |
| 95–115 | Kitchen growth reserve | 21 |
| 116–127 | Shared title and Game Over font; unchanged | 12 |

Component matrices may repeat their assigned tiles and use rear tile 17 for
empty footprint cells. No component may borrow from another owner's range.
These IDs must not move when `gfx/kitchen.png`, TSX metadata, collision data,
and manifests are implemented.

## Implementation boundary

This allocation reserves local BG IDs, not art bytes or placement rules. The
Kitchen sheet will load one 128-tile atlas at a time, so these IDs do not consume
OBJ VRAM. ROMX bank 3 owns the future Kitchen presentation and Kitchen-specific
generation data.
