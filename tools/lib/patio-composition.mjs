import { readFileSync } from 'node:fs';
import {
  LEVEL_HEIGHT,
  LEVEL_WIDTH,
  ROOM_HEIGHT,
  ROOM_WIDTH,
  TRAVERSAL_LEDGE_CATCH,
} from './level-generation.mjs';
import {
  RESERVATION_EXIT,
  RESERVATION_LEDGE_CATCH,
  RESERVATION_PORT,
  RESERVATION_SPAWN,
  RESERVATION_WIDE_SEAM,
  addDiningRoomMobs,
  addDiningRoomPlacementReservations,
  addDiningRoomTreasure,
  validateDiningRoomPlacementReservations,
} from './dining-room-composition.mjs';

const FURNITURE_MANIFEST = JSON.parse(readFileSync(new URL('../../data/patio-furniture.json', import.meta.url), 'utf8'));
const BACKGROUND_MANIFEST = JSON.parse(readFileSync(new URL('../../data/patio-background.json', import.meta.url), 'utf8'));
const LANDSCAPE_MANIFEST = JSON.parse(readFileSync(new URL('../../data/patio-landscape.json', import.meta.url), 'utf8'));
const BIOME_MANIFEST = JSON.parse(readFileSync(new URL('../../data/biomes.json', import.meta.url), 'utf8'));
const MOB_ROSTERS = new Map(BIOME_MANIFEST.biomes.flatMap(biome => biome.levelKinds.map(levelKind => [levelKind.id, levelKind.mobs])));
const FURNITURE_BY_ID = new Map(FURNITURE_MANIFEST.components.map(component => [component.id, component]));
const BACKGROUND_BY_ID = new Map(BACKGROUND_MANIFEST.components.map(component => [component.id, component]));
const BLOCKING_RESERVATIONS = RESERVATION_PORT | RESERVATION_WIDE_SEAM | RESERVATION_SPAWN | RESERVATION_EXIT | RESERVATION_LEDGE_CATCH;
const ONE_WAY_TILES = new Set(FURNITURE_MANIFEST.components.flatMap(component => {
  const variants = component.orientations ?? [{ tiles: component.tiles }];
  return variants.flatMap(variant => component.oneWayRows.flatMap(row => variant.tiles[row].filter(tile => tile !== FURNITURE_MANIFEST.backgroundTile)));
}));
function mixSelection(seed, room, salt) {
  let state = ((seed || 0xace1) ^ ((room + 1) * 0x9e37) ^ salt) & 0xffff;
  state = (state ^ state << 7) & 0xffff;
  state = (state ^ state >>> 9) & 0xffff;
  return (state ^ state << 8) & 0xffff;
}

function layouts(component) {
  return component.orientations ?? [{ id: 'default', tiles: component.tiles }];
}

function chooseLayout(component, position, structuralTiles) {
  const options = layouts(component);
  if (component.id !== 'patio_chair') return options[0];
  const row = position.y + component.height - 1;
  let leftDistance = 0;
  for (let x = position.x - 1; x >= 0; x--) {
    if (structuralTiles[row * LEVEL_WIDTH + x] >= 1 && structuralTiles[row * LEVEL_WIDTH + x] <= 16) break;
    leftDistance++;
  }
  let rightDistance = 0;
  for (let x = position.x + component.width; x < LEVEL_WIDTH; x++) {
    if (structuralTiles[row * LEVEL_WIDTH + x] >= 1 && structuralTiles[row * LEVEL_WIDTH + x] <= 16) break;
    rightDistance++;
  }
  return options.find(layout => layout.id === (leftDistance <= rightDistance ? 'back_left' : 'back_right'));
}

function stamp(tiles, matrix, x, y) {
  for (let row = 0; row < matrix.length; row++) {
    for (let column = 0; column < matrix[row].length; column++) tiles[(y + row) * LEVEL_WIDTH + x + column] = matrix[row][column];
  }
}

export function retilePatioStructure(level) {
  const tiles = [...level.tiles];
  for (let y = 0; y < LEVEL_HEIGHT; y++) {
    for (let x = 0; x < LEVEL_WIDTH;) {
      if (tiles[y * LEVEL_WIDTH + x] !== 50) {
        x++;
        continue;
      }
      let end = x;
      while (end < LEVEL_WIDTH && tiles[y * LEVEL_WIDTH + end] === 50) end++;
      const length = end - x;
      for (let offset = 0; offset < length; offset++) {
        tiles[y * LEVEL_WIDTH + x + offset] = length === 1 ? 44 : offset === 0 ? 43 : offset === length - 1 ? 45 : 44;
      }
      x = end;
    }
  }
  return { ...level, tiles, oneWayTileIds: [...ONE_WAY_TILES] };
}

function componentCandidates(level, component, sourceTiles) {
  const candidates = [];
  for (let room = 0; room < 16; room++) {
    if (room === level.exitRoom) continue;
    const roomX = room % 4 * ROOM_WIDTH;
    const roomY = Math.floor(room / 4) * ROOM_HEIGHT;
    const y = component.ceilingAnchored ? roomY + 1 : roomY + ROOM_HEIGHT - 1 - component.floorClearance - component.height;
    for (let x = roomX + 1; x + component.width < roomX + ROOM_WIDTH; x++) {
      let valid = true;
      for (let row = 0; row < component.height; row++) {
        for (let column = 0; column < component.width; column++) {
          const index = (y + row) * LEVEL_WIDTH + x + column;
          if (sourceTiles[index] !== BACKGROUND_MANIFEST.backgroundTile || level.placementReservationMask[index] & BLOCKING_RESERVATIONS) valid = false;
        }
      }
      if (valid) candidates.push({ room, x, y });
    }
  }
  return candidates;
}

export function addPatioBackground(level) {
  const structuralTiles = [...level.tiles];
  const tiles = [...level.tiles];
  const backgroundPlacements = [];
  const roomBackgroundCandidateCounts = Array(16).fill(0);
  const awning = BACKGROUND_MANIFEST.components.find(component => component.exitAnchored);
  const awningX = level.exitDoor.x - 1;
  const awningY = level.exitDoor.y - 2;
  stamp(tiles, awning.tiles, awningX, awningY);
  backgroundPlacements.push({ room: level.exitRoom, rooms: [level.exitRoom], chamber: level.exitRoom, component: awning.id, instance: 0, instances: 1, x: awningX, y: awningY, width: awning.width, height: awning.height });

  const regular = BACKGROUND_MANIFEST.components.filter(component => !component.exitAnchored);
  const candidatesByComponent = regular.map(component => ({ component, candidates: componentCandidates({ ...level, tiles }, component, tiles) }));
  for (const { candidates } of candidatesByComponent) for (const candidate of candidates) roomBackgroundCandidateCounts[candidate.room]++;
  for (let room = 0; room < 16; room++) {
    const groups = candidatesByComponent.map(group => ({ component: group.component, candidates: group.candidates.filter(candidate => candidate.room === room) })).filter(group => group.candidates.length);
    if (!groups.length || mixSelection(level.seed, room, 0x97b3) % 3 === 0) continue;
    const group = groups[mixSelection(level.seed, room, 0x51d9) % groups.length];
    const position = group.candidates[mixSelection(level.seed, room, 0x6e27) % group.candidates.length];
    stamp(tiles, group.component.tiles, position.x, position.y);
    backgroundPlacements.push({ room, rooms: [room], chamber: room, component: group.component.id, instance: 0, instances: 1, x: position.x, y: position.y, width: group.component.width, height: group.component.height });
  }
  return { ...level, tiles, structuralTiles, backgroundSourceTiles: structuralTiles, roomBackgroundCandidateCounts, backgroundPlacements };
}

export function addPatioFurniture(level) {
  const furnitureSourceTiles = [...level.tiles];
  const tiles = [...furnitureSourceTiles];
  const furniturePlacements = [];
  const roomFurnitureCandidateCounts = Array(16).fill(0);
  const actorCells = placementCells([...(level.mobPlacements ?? []), ...(level.treasurePlacements ?? [])]);
  for (let room = 0; room < 16; room++) {
    if (level.criticalRoute.includes(room) || level.roomTraversalClasses[room] === TRAVERSAL_LEDGE_CATCH) continue;
    const roomX = room % 4 * ROOM_WIDTH;
    const roomY = Math.floor(room / 4) * ROOM_HEIGHT;
    const floorY = roomY + ROOM_HEIGHT - 1;
    const groups = [];
    for (const component of FURNITURE_MANIFEST.components) {
      if (component.oneWayAnchored) {
        const candidates = [];
        for (let platformY = roomY + 1; platformY < roomY + ROOM_HEIGHT - 1; platformY++) {
          const y = platformY - component.height + 1;
          for (let x = roomX + 1; x + component.width < roomX + ROOM_WIDTH; x++) {
            let valid = true;
            let replacedTiles = 0;
            for (let row = 0; row < component.height; row++) {
              for (let column = 0; column < component.width; column++) {
                const index = (y + row) * LEVEL_WIDTH + x + column;
                const tile = level.structuralTiles[index];
                if (level.placementReservationMask[index] || actorCells.has(index)) valid = false;
                if (row === component.height - 1 && ONE_WAY_TILES.has(tile)) replacedTiles++;
                else if (tile !== FURNITURE_MANIFEST.backgroundTile) valid = false;
              }
            }
            if (!replacedTiles) valid = false;
            if (ONE_WAY_TILES.has(level.structuralTiles[platformY * LEVEL_WIDTH + x - 1]) || ONE_WAY_TILES.has(level.structuralTiles[platformY * LEVEL_WIDTH + x + component.width])) valid = false;
            if (valid) candidates.push({ x, y, floorY: platformY });
          }
        }
        roomFurnitureCandidateCounts[room] += candidates.length;
        if (candidates.length) groups.push({ component, candidates });
        continue;
      }
      const y = floorY - component.height;
      const candidates = [];
      for (let x = roomX; x + component.width <= roomX + ROOM_WIDTH; x++) {
        let valid = true;
        for (let column = 0; column < component.width; column++) {
          const support = level.structuralTiles[floorY * LEVEL_WIDTH + x + column];
          if (support < 1 || support > 16) valid = false;
        }
        for (let row = 0; row < component.height; row++) {
          for (let column = 0; column < component.width; column++) {
            const index = (y + row) * LEVEL_WIDTH + x + column;
            if (tiles[index] !== FURNITURE_MANIFEST.backgroundTile || level.placementReservationMask[index] || actorCells.has(index)) valid = false;
          }
        }
        if (valid) candidates.push({ x, y, floorY });
      }
      roomFurnitureCandidateCounts[room] += candidates.length;
      if (candidates.length) groups.push({ component, candidates });
    }
    if (!groups.length) continue;
    const group = groups[mixSelection(level.seed, room, 0xc16f) % groups.length];
    const position = group.candidates[mixSelection(level.seed, room, 0x4ab7) % group.candidates.length];
    const layout = chooseLayout(group.component, position, level.structuralTiles);
    stamp(tiles, layout.tiles, position.x, position.y);
    furniturePlacements.push({ room, component: group.component.id, orientation: layout.id, x: position.x, y: position.y, width: group.component.width, height: group.component.height, floorY: position.floorY });
  }
  return { ...level, tiles, furnitureSourceTiles, roomFurnitureCandidateCounts, furniturePlacements };
}

function applyFurnitureSubset(level, furniturePlacements) {
  const tiles = [...level.furnitureSourceTiles];
  for (const placement of furniturePlacements) {
    const component = FURNITURE_BY_ID.get(placement.component);
    const layout = layouts(component).find(candidate => candidate.id === placement.orientation);
    stamp(tiles, layout.tiles, placement.x, placement.y);
  }
  return { ...level, tiles, furniturePlacements };
}

function addPatioActors(level, levelKind) {
  const compose = furniturePlacements => addDiningRoomTreasure(addDiningRoomMobs(applyFurnitureSubset(level, furniturePlacements), levelKind));
  const full = compose(level.furniturePlacements);
  if (full.mobPlacements.length === full.mobPopulationTarget && full.treasurePlacements.length === full.treasurePopulationTarget) return full;
  const masks = Array.from({ length: 1 << level.furniturePlacements.length }, (_, mask) => mask)
    .sort((left, right) => right.toString(2).replaceAll('0', '').length - left.toString(2).replaceAll('0', '').length || right - left);
  for (const mask of masks) {
    const selected = level.furniturePlacements.filter((_, index) => mask & 1 << index);
    const composed = compose(selected);
    if (composed.mobPlacements.length === composed.mobPopulationTarget && composed.treasurePlacements.length === composed.treasurePopulationTarget) return composed;
  }
  return full;
}

export function addPatioLandscape(level) {
  const tiles = [...level.tiles];
  const landscapePlacements = [];
  const fixtureCells = placementCells([...(level.backgroundPlacements ?? []), ...(level.furniturePlacements ?? [])]);
  const cloud = LANDSCAPE_MANIFEST.cloud;
  for (let room = 0; room < 12; room++) {
    if (mixSelection(level.seed, room, cloud.selectionSalt) % 3 !== 0) continue;
    const roomX = room % 4 * ROOM_WIDTH;
    const roomY = Math.floor(room / 4) * ROOM_HEIGHT;
    const y = roomY + 2 + mixSelection(level.seed, room, cloud.selectionSalt ^ 0x334d) % 2;
    const positions = [];
    for (let x = roomX + 1; x + cloud.width < roomX + ROOM_WIDTH; x++) {
      if (cloud.tiles[0].every((_, column) => {
        const index = y * LEVEL_WIDTH + x + column;
        return tiles[index] === LANDSCAPE_MANIFEST.backgroundTile && !fixtureCells.has(index);
      })) positions.push(x);
    }
    if (!positions.length) continue;
    const x = positions[mixSelection(level.seed, room, cloud.selectionSalt ^ 0x8ca1) % positions.length];
    stamp(tiles, cloud.tiles, x, y);
    landscapePlacements.push({ room, component: 'patio_cloud', x, y, width: cloud.width, height: cloud.height });
  }

  const horizon = LANDSCAPE_MANIFEST.horizon;
  for (let x = 0; x < LEVEL_WIDTH; x++) {
    const post = x % horizon.postStride === 0;
    const divot = x % horizon.divotStride === Math.floor(horizon.divotStride / 2);
    const topTile = divot ? horizon.divotTile : post ? horizon.postTopTile : horizon.railTopTile;
    const fillTile = post ? horizon.postFillTile : horizon.railFillTile;
    const topIndex = 29 * LEVEL_WIDTH + x;
    const fillIndex = 30 * LEVEL_WIDTH + x;
    if (tiles[topIndex] === LANDSCAPE_MANIFEST.backgroundTile && !fixtureCells.has(topIndex)) tiles[topIndex] = topTile;
    if (tiles[fillIndex] === LANDSCAPE_MANIFEST.backgroundTile && !fixtureCells.has(fillIndex)) tiles[fillIndex] = fillTile;
  }
  landscapePlacements.push({ room: 12, component: 'patio_horizon', x: 0, y: 29, width: LEVEL_WIDTH, height: 2 });
  return { ...level, tiles, landscapePlacements };
}

function placementCells(placements) {
  const cells = new Set();
  for (const placement of placements) {
    for (let y = placement.y; y < placement.y + placement.height; y++) {
      for (let x = placement.x; x < placement.x + placement.width; x++) cells.add(y * LEVEL_WIDTH + x);
    }
  }
  return cells;
}

export function validatePatioComposition(level) {
  const errors = [...validateDiningRoomPlacementReservations(level).errors];
  if (!MOB_ROSTERS.has(level.levelKind) || !level.levelKind.startsWith('patio_')) errors.push(`unknown Patio level kind ${level.levelKind}`);
  if (!Array.isArray(level.structuralTiles) || level.structuralTiles.length !== LEVEL_WIDTH * LEVEL_HEIGHT) errors.push('structural tile snapshot must contain 1,280 cells');
  if (!Array.isArray(level.roomBackgroundCandidateCounts) || level.roomBackgroundCandidateCounts.length !== 16) errors.push('room background candidate counts must contain 16 entries');
  if (!Array.isArray(level.roomFurnitureCandidateCounts) || level.roomFurnitureCandidateCounts.length !== 16) errors.push('room furniture candidate counts must contain 16 entries');
  if (!Array.isArray(level.wallpaperPlacements) || level.wallpaperPlacements.length) errors.push('Patio must not contain wallpaper motifs');
  if (errors.length) return { valid: false, errors };

  const occupied = new Set();
  const awnings = level.backgroundPlacements.filter(placement => placement.component === 'patio_exit_awning');
  if (awnings.length !== 1) errors.push('Patio must contain exactly one exit awning');
  for (const placement of level.backgroundPlacements) {
    const component = BACKGROUND_BY_ID.get(placement.component);
    if (!component) {
      errors.push(`unknown Patio background ${placement.component}`);
      continue;
    }
    if (placement.width !== component.width || placement.height !== component.height) errors.push(`${component.id} metadata is inconsistent`);
    if (component.exitAnchored && (placement.x !== level.exitDoor.x - 1 || placement.y !== level.exitDoor.y - 2 || placement.room !== level.exitRoom)) errors.push('exit awning is not anchored to the exit');
    for (let row = 0; row < component.height; row++) {
      for (let column = 0; column < component.width; column++) {
        const x = placement.x + column;
        const y = placement.y + row;
        const index = y * LEVEL_WIDTH + x;
        if (occupied.has(index)) errors.push(`${component.id} overlaps another fixture at ${x},${y}`);
        occupied.add(index);
        if (!component.exitAnchored && level.placementReservationMask[index] & BLOCKING_RESERVATIONS) errors.push(`${component.id} occupies protected cell ${x},${y}`);
        if (!component.exitAnchored && level.structuralTiles[index] !== BACKGROUND_MANIFEST.backgroundTile) errors.push(`${component.id} replaces structural tile ${x},${y}`);
        if (level.tiles[index] !== component.tiles[row][column]) errors.push(`${component.id} has the wrong tile at ${x},${y}`);
      }
    }
  }

  const furnitureRooms = new Set();
  for (const placement of level.furniturePlacements) {
    const component = FURNITURE_BY_ID.get(placement.component);
    if (!component) {
      errors.push(`unknown Patio furniture ${placement.component}`);
      continue;
    }
    const layout = layouts(component).find(candidate => candidate.id === placement.orientation);
    if (!layout) {
      errors.push(`${component.id} has unknown orientation ${placement.orientation}`);
      continue;
    }
    if (furnitureRooms.has(placement.room)) errors.push(`room ${placement.room} contains multiple furniture groups`);
    furnitureRooms.add(placement.room);
    if (level.criticalRoute.includes(placement.room) || level.roomTraversalClasses[placement.room] === TRAVERSAL_LEDGE_CATCH) errors.push(`protected room ${placement.room} contains furniture`);
    if (component.oneWayAnchored) {
      const support = level.structuralTiles.slice(placement.floorY * LEVEL_WIDTH + placement.x, placement.floorY * LEVEL_WIDTH + placement.x + component.width);
      if (!support.some(tile => ONE_WAY_TILES.has(tile))) errors.push(`${component.id} lacks one-way support`);
    } else {
      for (let column = 0; column < component.width; column++) {
        const support = level.structuralTiles[placement.floorY * LEVEL_WIDTH + placement.x + column];
        if (support < 1 || support > 16) errors.push(`${component.id} lacks floor support`);
      }
    }
    for (let row = 0; row < component.height; row++) {
      for (let column = 0; column < component.width; column++) {
        const x = placement.x + column;
        const y = placement.y + row;
        const index = y * LEVEL_WIDTH + x;
        if (occupied.has(index)) errors.push(`${component.id} overlaps another fixture at ${x},${y}`);
        occupied.add(index);
        if (level.placementReservationMask[index]) errors.push(`${component.id} occupies reserved cell ${x},${y}`);
        if (level.tiles[index] !== layout.tiles[row][column]) errors.push(`${component.id} has the wrong tile at ${x},${y}`);
      }
    }
  }
  for (let room = 0; room < 16; room++) {
    if (furnitureRooms.has(room) && level.roomFurnitureCandidateCounts[room] <= 0) errors.push(`room ${room} furniture eligibility is inconsistent`);
  }

  const actorCells = placementCells([...(level.furniturePlacements ?? [])]);
  const eligibleMobs = new Set(MOB_ROSTERS.get(level.levelKind) ?? []);
  if (level.mobPlacements.length !== level.mobPopulationTarget) errors.push('Patio mob population missed its target');
  for (const placement of level.mobPlacements) {
    if (!eligibleMobs.has(placement.mob)) errors.push(`${placement.mob} is not eligible for ${level.levelKind}`);
    for (let y = placement.y; y < placement.y + placement.height; y++) {
      for (let x = placement.x; x < placement.x + placement.width; x++) {
        const index = y * LEVEL_WIDTH + x;
        if (actorCells.has(index)) errors.push(`${placement.mob} overlaps another placement at ${x},${y}`);
        actorCells.add(index);
        if (level.placementReservationMask[index] & BLOCKING_RESERVATIONS) errors.push(`${placement.mob} occupies protected cell ${x},${y}`);
      }
    }
  }
  if (level.treasurePlacements.length !== level.treasurePopulationTarget) errors.push('Patio treasure population missed its target');
  if (!level.treasurePlacements.some(placement => placement.contents === 'heart')) errors.push('Patio has no heart-bearing egg');
  if (level.treasurePlacements.filter(placement => placement.contents === 'key').length !== 1) errors.push('Patio must contain exactly one key-bearing egg');
  for (const placement of level.treasurePlacements) {
    for (let y = placement.y; y < placement.y + placement.height; y++) {
      for (let x = placement.x; x < placement.x + placement.width; x++) {
        const index = y * LEVEL_WIDTH + x;
        if (actorCells.has(index)) errors.push(`treasure overlaps another placement at ${x},${y}`);
        actorCells.add(index);
        if (level.placementReservationMask[index] & BLOCKING_RESERVATIONS) errors.push(`treasure occupies protected cell ${x},${y}`);
      }
    }
  }
  for (let index = 0; index < level.structuralTiles.length; index++) {
    if (level.structuralTiles[index] === 50) errors.push(`Dining Room one-way tile remains at ${index % LEVEL_WIDTH},${Math.floor(index / LEVEL_WIDTH)}`);
  }
  return { valid: errors.length === 0, errors };
}

export function composePatio(level, levelKind = 'patio_1') {
  let composed = addDiningRoomPlacementReservations(retilePatioStructure(level));
  composed = addPatioBackground(composed);
  composed = addPatioFurniture(composed);
  composed = addPatioActors(composed, levelKind);
  composed = { ...composed, wallpaperSourceTiles: [...composed.tiles], roomWallpaperCandidateCounts: Array(16).fill(0), wallpaperPlacements: [] };
  composed = addPatioLandscape(composed);
  composed.presentationProfile = 'patio';
  composed.compositionValidation = validatePatioComposition(composed);
  return composed;
}
