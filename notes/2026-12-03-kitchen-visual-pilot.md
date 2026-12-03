# Kitchen visual pilot

Status: **visual direction accepted; promoted to authoritative vocabulary**

Kitchen keeps the shared topology, structural collision, one-way traversal,
locked exit, and Treasure Egg behavior. This pilot tests a commercial-kitchen
language before permanent atlas IDs are assigned. The accepted pilot reserves
ROMX bank 3 for Kitchen presentation and Kitchen-specific generation data.

Kitchen is a biome reskin, not a new structural-generation model. Full-solid
floors and walls retain the same tile thickness as Patio and Dining Room, and
the existing room templates, seams, traversal clearances, placement fitting,
and reachability calculations remain unchanged. Kitchen-specific variation is
limited to presentation, optional furniture and cosmetics, and encounter
profiles.

## Proposed language

- Glazed subway tile forms the quiet rear wall.
- Heavier square tile with a dark contact edge distinguishes solid structure.
- Stainless work surfaces use a dark landing edge and narrow pale highlight.
- Large equipment stays rectilinear and denser than Patio furniture.
- Wall cosmetics hang high and remain sparse enough for actor readability.

## Pilot vocabulary

| Family | Footprint | Proposed behavior |
|---|---:|---|
| Prep table | 5×3 | One-way worktop |
| Range | 4×4 | One-way stovetop |
| Sink counter | 6×4 | One-way countertop |
| Vent hood | 4×3 | Passable wall cosmetic |
| Order-ticket rail | 5×2 | Passable high-wall cosmetic |
| Utensil rail | 5×2 | Passable high-wall cosmetic |

`gfx/kitchen_visual_pilot.png` presents the vocabulary at native 160×144
resolution. The accepted geometry, footprints, and permanent local BG IDs now
live in `docs/KITCHEN_VISUAL_VOCABULARY.md`. Atlas art, manifests, and fixtures
remain ahead of populating the reserved bank.
