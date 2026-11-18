import {
  loadRoomTemplateSet,
  ROOM_ANCHOR_EXIT,
  ROOM_ANCHOR_SPAWN,
  semanticCellsToTileIds,
  validateRoomTemplateSet,
  validateRoomTemplatePassage,
  validateRoomTemplateReachability,
} from './room-templates.mjs';

export const GRID_WIDTH = 4;
export const GRID_HEIGHT = 4;
export const ROOM_WIDTH = 10;
export const ROOM_HEIGHT = 8;
export const LEVEL_WIDTH = GRID_WIDTH * ROOM_WIDTH;
export const LEVEL_HEIGHT = GRID_HEIGHT * ROOM_HEIGHT;

export const PORT_WEST = 0x01;
export const PORT_EAST = 0x02;
export const PORT_NORTH = 0x04;
export const PORT_SOUTH = 0x08;
export const TRAVERSAL_ORDINARY = 'ordinary';
export const TRAVERSAL_LEDGE_CATCH = 'ledge_catch';

const ROOM_TEMPLATE_SET = loadRoomTemplateSet(new URL('../../data/room-templates/dining-room.json', import.meta.url));
const templateErrors = validateRoomTemplateSet(ROOM_TEMPLATE_SET);
if (templateErrors.length) throw new Error(templateErrors.join('\n'));
const TEMPLATE_BY_MASK = new Map(ROOM_TEMPLATE_SET.templates.map((template, index) => [template.portMask, { ...template, numericId: index + 1 }]));

function nextRandom(state) {
  state = (state ^ (state << 7)) & 0xffff;
  state = (state ^ (state >>> 9)) & 0xffff;
  return (state ^ (state << 8)) & 0xffff;
}

export function routeFromColumns(columns, seed = null, randomState = 0xace1) {
  if (columns.length !== 5 || columns.some(column => !Number.isInteger(column) || column < 0 || column >= GRID_WIDTH)) {
    throw new Error('Route columns must contain five values from 0 through 3');
  }

  const criticalRoute = [columns[0]];
  let column = columns[0];

  for (let row = 0; row < GRID_HEIGHT - 1; row++) {
    const target = columns[row + 1];
    const direction = Math.sign(target - column);
    while (column !== target) {
      column += direction;
      criticalRoute.push(row * GRID_WIDTH + column);
    }
    criticalRoute.push((row + 1) * GRID_WIDTH + column);
  }

  const exitColumn = columns[4];
  const direction = Math.sign(exitColumn - column);
  while (column !== exitColumn) {
    column += direction;
    criticalRoute.push((GRID_HEIGHT - 1) * GRID_WIDTH + column);
  }

  const roomPorts = Array(GRID_WIDTH * GRID_HEIGHT).fill(0);
  for (let index = 1; index < criticalRoute.length; index++) {
    const from = criticalRoute[index - 1];
    const to = criticalRoute[index];
    const delta = to - from;
    if (delta === 1) {
      roomPorts[from] |= PORT_EAST;
      roomPorts[to] |= PORT_WEST;
    } else if (delta === -1) {
      roomPorts[from] |= PORT_WEST;
      roomPorts[to] |= PORT_EAST;
    } else if (delta === GRID_WIDTH) {
      roomPorts[from] |= PORT_SOUTH;
      roomPorts[to] |= PORT_NORTH;
    } else {
      throw new Error(`Non-adjacent route rooms ${from} and ${to}`);
    }
  }

  const branchResult = connectRemainingRooms(roomPorts, criticalRoute, randomState);

  const selectedTemplates = roomPorts.map(mask => TEMPLATE_BY_MASK.get(mask));
  const variants = selectRoomVariants(roomPorts, criticalRoute, branchResult.randomState);

  const level = {
    version: 2,
    seed,
    columns: [...columns],
    criticalRouteLength: criticalRoute.length,
    criticalRoute,
    criticalRouteStorage: [...criticalRoute, ...Array(16 - criticalRoute.length).fill(0xff)],
    roomPorts,
    branchEdges: branchResult.edges,
    roomTemplates: selectedTemplates.map(template => template.numericId),
    roomTemplateNames: selectedTemplates.map(template => template.id),
    roomWidePorts: variants.roomWidePorts,
    roomSeamProfiles: roomPorts.map((ports, room) => describeSeams(ports, variants.roomWidePorts[room])),
    roomTraversalClasses: variants.roomTraversalClasses,
    spawnRoom: criticalRoute[0],
    exitRoom: criticalRoute.at(-1),
    finalRandomState: branchResult.randomState,
  };
  const assembled = assembleTemplateLevel(level, selectedTemplates);
  level.tiles = assembled.tiles;
  level.spawnPosition = assembled.spawnPosition;
  level.exitDoor = assembled.exitDoor;
  level.validation = validateLevel(level);
  return level;
}

export function generateLevel(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffff) throw new Error('Seed must be an integer from 0 through 65535');
  let state = seed === 0 ? 0xace1 : seed;
  const columns = [];
  for (let index = 0; index < 5; index++) {
    state = nextRandom(state);
    columns.push(state & 3);
  }
  return routeFromColumns(columns, seed, state);
}

function connectRemainingRooms(roomPorts, criticalRoute, randomState) {
  const connected = new Set(criticalRoute);
  const edges = [];

  while (connected.size < GRID_WIDTH * GRID_HEIGHT) {
    const frontier = [];
    for (const room of connected) {
      const row = Math.floor(room / GRID_WIDTH);
      const column = room % GRID_WIDTH;
      if (column > 0 && !connected.has(room - 1)) frontier.push([room, room - 1]);
      if (column < GRID_WIDTH - 1 && !connected.has(room + 1)) frontier.push([room, room + 1]);
      if (row > 0 && !connected.has(room - GRID_WIDTH)) frontier.push([room, room - GRID_WIDTH]);
      if (row < GRID_HEIGHT - 1 && !connected.has(room + GRID_WIDTH)) frontier.push([room, room + GRID_WIDTH]);
    }

    randomState = nextRandom(randomState);
    const edge = frontier[randomState % frontier.length];
    const [from, to] = edge;
    roomPorts[from] |= portFromRoomToRoom(from, to);
    roomPorts[to] |= portFromRoomToRoom(to, from);
    connected.add(to);
    edges.push(edge);
  }

  return { edges, randomState };
}

function portFromRoomToRoom(from, to) {
  const delta = to - from;
  if (delta === -1) return PORT_WEST;
  if (delta === 1) return PORT_EAST;
  if (delta === -GRID_WIDTH) return PORT_NORTH;
  if (delta === GRID_WIDTH) return PORT_SOUTH;
  throw new Error(`Rooms ${from} and ${to} are not adjacent`);
}

function roomNeighbors(roomPorts, room) {
  const ports = roomPorts[room];
  return [
    ...(ports & PORT_WEST ? [room - 1] : []),
    ...(ports & PORT_EAST ? [room + 1] : []),
    ...(ports & PORT_NORTH ? [room - GRID_WIDTH] : []),
    ...(ports & PORT_SOUTH ? [room + GRID_WIDTH] : []),
  ];
}

function portCount(ports) {
  let count = 0;
  for (; ports; ports &= ports - 1) count++;
  return count;
}

function dominoEdgeEligible(roomPorts, spawnRoom, room, neighbor) {
  if (Math.abs(room - neighbor) !== GRID_WIDTH) return true;
  const upper = Math.min(room, neighbor);
  return upper !== spawnRoom && !(roomPorts[upper] & (PORT_WEST | PORT_EAST));
}

function selectDominoMatching(roomPorts, spawnRoom) {
  const parent = Array(GRID_WIDTH * GRID_HEIGHT).fill(-2);
  const order = [0];
  parent[0] = -1;
  for (const room of order) {
    for (const neighbor of roomNeighbors(roomPorts, room)) {
      if (neighbor === parent[room] || parent[neighbor] !== -2) continue;
      parent[neighbor] = room;
      order.push(neighbor);
    }
  }

  const freeScore = Array(16).fill(0);
  const parentScore = Array(16).fill(0);
  const chosenChild = Array(16).fill(-1);
  for (const room of [...order].reverse()) {
    const children = roomNeighbors(roomPorts, room).filter(neighbor => parent[neighbor] === room).sort((a, b) => a - b);
    const base = children.reduce((total, child) => total + freeScore[child], 0);
    parentScore[room] = base;
    freeScore[room] = base;
    for (const child of children) {
      if (!dominoEdgeEligible(roomPorts, spawnRoom, room, child)) continue;
      const internalCoverage = Number(portCount(roomPorts[room]) > 1) + Number(portCount(roomPorts[child]) > 1);
      const score = base - freeScore[child] + parentScore[child] + 17 + internalCoverage;
      if (score > freeScore[room]) {
        freeScore[room] = score;
        chosenChild[room] = child;
      }
    }
  }

  const roomWidePorts = Array(16).fill(0);
  const matchedToParent = Array(16).fill(false);
  for (const room of order) {
    if (matchedToParent[room] || chosenChild[room] < 0) continue;
    const child = chosenChild[room];
    roomWidePorts[room] |= portFromRoomToRoom(room, child);
    roomWidePorts[child] |= portFromRoomToRoom(child, room);
    matchedToParent[child] = true;
  }
  return roomWidePorts;
}

function selectRoomVariants(roomPorts, criticalRoute, randomState) {
  const roomWidePorts = selectDominoMatching(roomPorts, criticalRoute[0]);
  const roomTraversalClasses = Array(GRID_WIDTH * GRID_HEIGHT).fill(TRAVERSAL_ORDINARY);
  const candidates = criticalRoute.flatMap((room, index) =>
    index >= 2 && index <= criticalRoute.length - 3 && criticalRoute[index - 1] === room - GRID_WIDTH &&
      Math.abs(criticalRoute[index + 1] - room) === 1 && !(roomPorts[room] & PORT_SOUTH) &&
      roomWidePorts[room] & portFromRoomToRoom(room, criticalRoute[index + 1]) ? [room] : []);

  if (candidates.length) roomTraversalClasses[candidates[randomState % candidates.length]] = TRAVERSAL_LEDGE_CATCH;
  return { roomWidePorts, roomTraversalClasses };
}

function describeSeams(ports, widePorts) {
  return {
    west: !(ports & PORT_WEST) ? 'closed' : widePorts & PORT_WEST ? 'wide' : 'standard',
    east: !(ports & PORT_EAST) ? 'closed' : widePorts & PORT_EAST ? 'wide' : 'standard',
    north: !(ports & PORT_NORTH) ? 'closed' : widePorts & PORT_NORTH ? 'wide' : 'standard',
    south: !(ports & PORT_SOUTH) ? 'closed' : widePorts & PORT_SOUTH ? 'wide' : 'standard',
  };
}

function materializeTemplate(template, traversalClass, widePorts, protectedRole = null) {
  const rows = template.rows.map(row => [...row]);
  if (traversalClass === TRAVERSAL_LEDGE_CATCH) {
    for (let y = 1; y <= 6; y++) {
      for (let x = 1; x <= 8; x++) rows[y][x] = '.';
    }
    for (let x = 4; x <= 6; x++) rows[1][x] = '=';
    if (widePorts & PORT_WEST) {
      for (let x = 6; x <= 8; x++) rows[3][x] = '#';
    } else {
      for (let x = 1; x <= 3; x++) rows[3][x] = '#';
    }
  }
  if (widePorts & PORT_WEST) for (let y = 1; y <= 6; y++) rows[y][0] = '.';
  if (widePorts & PORT_EAST) for (let y = 1; y <= 6; y++) rows[y][9] = '.';
  if (widePorts & PORT_NORTH) for (let x = 1; x <= 8; x++) rows[0][x] = '.';
  if (widePorts & PORT_SOUTH) for (let x = 1; x <= 8; x++) rows[7][x] = '.';
  if (protectedRole === ROOM_ANCHOR_SPAWN) {
    for (let x = 1; x <= 3; x++) {
      for (let y = 1; y <= 6; y++) rows[y][x] = '.';
      rows[7][x] = '#';
    }
  }
  if (protectedRole === ROOM_ANCHOR_EXIT) {
    for (let x = 1; x <= 4; x++) {
      for (let y = 1; y <= 6; y++) rows[y][x] = '.';
      rows[7][x] = '#';
    }
    if (template.portMask & PORT_NORTH) {
      for (let x = 5; x <= 7; x++) rows[4][x] = '=';
    }
  }
  return { ...template, traversalClass, rows: rows.map(row => row.join('')) };
}

function assembleTemplateLevel(level, selectedTemplates) {
  const cells = Array.from({ length: LEVEL_HEIGHT }, () => Array(LEVEL_WIDTH).fill('.'));
  for (let room = 0; room < selectedTemplates.length; room++) {
    const protectedRole = room === level.spawnRoom ? ROOM_ANCHOR_SPAWN : room === level.exitRoom ? ROOM_ANCHOR_EXIT : null;
    const template = materializeTemplate(selectedTemplates[room], level.roomTraversalClasses[room], level.roomWidePorts[room], protectedRole);
    const roomX = (room % GRID_WIDTH) * ROOM_WIDTH;
    const roomY = Math.floor(room / GRID_WIDTH) * ROOM_HEIGHT;
    for (let y = 0; y < ROOM_HEIGHT; y++) {
      for (let x = 0; x < ROOM_WIDTH; x++) cells[roomY + y][roomX + x] = template.rows[y][x];
    }
  }

  const exitX = (level.exitRoom % GRID_WIDTH) * ROOM_WIDTH + 1;
  const exitY = Math.floor(level.exitRoom / GRID_WIDTH) * ROOM_HEIGHT + 4;

  const tiles = semanticCellsToTileIds(cells);

  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 2; column++) tiles[exitY + row][exitX + column] = 25 + row * 2 + column;
  }

  return {
    tiles: tiles.flat(),
    spawnPosition: {
      x: (level.spawnRoom % GRID_WIDTH) * ROOM_WIDTH * 8 + 20,
      y: Math.floor(level.spawnRoom / GRID_WIDTH) * ROOM_HEIGHT * 8 + 56,
    },
    exitDoor: { x: exitX, y: exitY },
  };
}

export function validateLevel(level) {
  const errors = [];
  const route = level.criticalRoute;
  const routeSet = new Set(route);

  if (route.length < 4 || route.length > 16) errors.push(`route length ${route.length} is outside 4–16`);
  if (routeSet.size !== route.length) errors.push('critical route repeats a room');
  if (Math.floor(level.spawnRoom / GRID_WIDTH) !== 0) errors.push('spawn is not on the top row');
  if (Math.floor(level.exitRoom / GRID_WIDTH) !== GRID_HEIGHT - 1) errors.push('exit is not on the bottom row');

  let southEdges = 0;
  const expectedPorts = Array(GRID_WIDTH * GRID_HEIGHT).fill(0);
  const horizontalDirections = Array(GRID_HEIGHT).fill(0);
  for (let index = 1; index < route.length; index++) {
    const from = route[index - 1];
    const to = route[index];
    const delta = to - from;
    if (![1, -1, GRID_WIDTH].includes(delta)) {
      errors.push(`invalid route edge ${from}→${to}`);
      continue;
    }
    const fromPort = portFromRoomToRoom(from, to);
    const toPort = portFromRoomToRoom(to, from);
    expectedPorts[from] |= fromPort;
    expectedPorts[to] |= toPort;
    if (delta === GRID_WIDTH) southEdges++;
    if (Math.abs(delta) === 1) {
      const row = Math.floor(from / GRID_WIDTH);
      const direction = Math.sign(delta);
      if (horizontalDirections[row] && horizontalDirections[row] !== direction) errors.push(`route reverses on row ${row}`);
      horizontalDirections[row] = direction;
    }
  }
  if (southEdges !== GRID_HEIGHT - 1) errors.push(`route has ${southEdges} south edges instead of 3`);
  if (level.branchEdges.length !== GRID_WIDTH * GRID_HEIGHT - route.length) {
    errors.push(`level has ${level.branchEdges.length} branch edges instead of ${GRID_WIDTH * GRID_HEIGHT - route.length}`);
  }

  for (let room = 0; room < level.roomPorts.length; room++) {
    const ports = level.roomPorts[room];
    const widePorts = level.roomWidePorts[room];
    const row = Math.floor(room / GRID_WIDTH);
    const column = room % GRID_WIDTH;
    if ((ports & expectedPorts[room]) !== expectedPorts[room]) errors.push(`room ${room} is missing a critical-route port`);
    if (column === 0 && ports & PORT_WEST) errors.push(`room ${room} opens west out of bounds`);
    if (column === GRID_WIDTH - 1 && ports & PORT_EAST) errors.push(`room ${room} opens east out of bounds`);
    if (row === 0 && ports & PORT_NORTH) errors.push(`room ${room} opens north out of bounds`);
    if (row === GRID_HEIGHT - 1 && ports & PORT_SOUTH) errors.push(`room ${room} opens south out of bounds`);
    if (ports & PORT_EAST && !(level.roomPorts[room + 1] & PORT_WEST)) errors.push(`room ${room} east port is unpaired`);
    if (ports & PORT_WEST && !(level.roomPorts[room - 1] & PORT_EAST)) errors.push(`room ${room} west port is unpaired`);
    if (ports & PORT_SOUTH && !(level.roomPorts[room + GRID_WIDTH] & PORT_NORTH)) errors.push(`room ${room} south port is unpaired`);
    if (ports & PORT_NORTH && !(level.roomPorts[room - GRID_WIDTH] & PORT_SOUTH)) errors.push(`room ${room} north port is unpaired`);
    if (widePorts & ~ports) errors.push(`room ${room} has a wide seam without a port`);
    if (widePorts && widePorts & (widePorts - 1)) errors.push(`room ${room} belongs to multiple dominoes`);
    if (widePorts & PORT_EAST && !(level.roomWidePorts[room + 1] & PORT_WEST)) errors.push(`room ${room} east wide seam is mismatched`);
    if (widePorts & PORT_WEST && !(level.roomWidePorts[room - 1] & PORT_EAST)) errors.push(`room ${room} west wide seam is mismatched`);
    if (widePorts & PORT_SOUTH && !(level.roomWidePorts[room + GRID_WIDTH] & PORT_NORTH)) errors.push(`room ${room} south wide seam is mismatched`);
    if (widePorts & PORT_NORTH && !(level.roomWidePorts[room - GRID_WIDTH] & PORT_SOUTH)) errors.push(`room ${room} north wide seam is mismatched`);
    if (widePorts & PORT_SOUTH && !dominoEdgeEligible(level.roomPorts, level.spawnRoom, room, room + GRID_WIDTH)) errors.push(`room ${room} has an incompatible vertical wide seam`);
    if (JSON.stringify(level.roomSeamProfiles[room]) !== JSON.stringify(describeSeams(ports, widePorts))) errors.push(`room ${room} seam profile metadata is inconsistent`);
  }

  const reachable = new Set([level.spawnRoom]);
  const pending = [level.spawnRoom];
  while (pending.length) {
    const room = pending.pop();
    const ports = level.roomPorts[room];
    const neighbors = [];
    if (ports & PORT_WEST) neighbors.push(room - 1);
    if (ports & PORT_EAST) neighbors.push(room + 1);
    if (ports & PORT_NORTH) neighbors.push(room - GRID_WIDTH);
    if (ports & PORT_SOUTH) neighbors.push(room + GRID_WIDTH);
    for (const neighbor of neighbors) {
      if (!reachable.has(neighbor)) {
        reachable.add(neighbor);
        pending.push(neighbor);
      }
    }
  }
  if (reachable.size !== GRID_WIDTH * GRID_HEIGHT) errors.push(`${reachable.size} of 16 rooms are reachable from spawn`);

  const connectionCount = level.roomPorts.reduce((total, ports) => total +
    Boolean(ports & PORT_EAST) + Boolean(ports & PORT_SOUTH), 0);
  if (connectionCount !== GRID_WIDTH * GRID_HEIGHT - 1) errors.push(`room graph has ${connectionCount} connections instead of 15`);

  for (let room = 0; room < level.roomTemplates.length; room++) {
    const template = ROOM_TEMPLATE_SET.templates[level.roomTemplates[room] - 1];
    if (!template || template.portMask !== level.roomPorts[room]) errors.push(`room ${room} template does not match port mask ${level.roomPorts[room]}`);
    const traversalClass = level.roomTraversalClasses[room];
    if (![TRAVERSAL_ORDINARY, TRAVERSAL_LEDGE_CATCH].includes(traversalClass)) errors.push(`room ${room} has unknown traversal class ${traversalClass}`);
    if (traversalClass === TRAVERSAL_LEDGE_CATCH) {
      const routeIndex = route.indexOf(room);
      const exitPort = portFromRoomToRoom(room, route[routeIndex + 1]);
      const eligible = routeIndex >= 2 && routeIndex <= route.length - 3 && route[routeIndex - 1] === room - GRID_WIDTH &&
        Math.abs(route[routeIndex + 1] - room) === 1 && !(level.roomPorts[room] & PORT_SOUTH) &&
        level.roomWidePorts[room] & exitPort;
      if (!eligible) errors.push(`room ${room} cannot host a ledge-catch boundary`);
    }
    if (template) {
      const protectedRole = room === level.spawnRoom ? ROOM_ANCHOR_SPAWN : room === level.exitRoom ? ROOM_ANCHOR_EXIT : null;
      const materialized = materializeTemplate(template, traversalClass, level.roomWidePorts[room], protectedRole);
      for (const error of validateRoomTemplateReachability(materialized)) errors.push(`room ${room}: ${error}`);
    }
  }

  for (let index = 0; index < route.length; index++) {
    const room = route[index];
    const template = ROOM_TEMPLATE_SET.templates[level.roomTemplates[room] - 1];
    if (!template) continue;
    const protectedRole = index === 0 ? ROOM_ANCHOR_SPAWN : index === route.length - 1 ? ROOM_ANCHOR_EXIT : null;
    const materialized = materializeTemplate(template, level.roomTraversalClasses[room], level.roomWidePorts[room], protectedRole);
    const origin = index === 0 ? ROOM_ANCHOR_SPAWN : portFromRoomToRoom(room, route[index - 1]);
    const target = index === route.length - 1 ? ROOM_ANCHOR_EXIT : portFromRoomToRoom(room, route[index + 1]);
    for (const error of validateRoomTemplatePassage(materialized, origin, target, level.roomTraversalClasses[room])) {
      errors.push(`critical-route room ${room}: ${error}`);
    }
  }

  const wideConnectionCount = level.roomWidePorts.reduce((total, ports) => total + Boolean(ports & (PORT_EAST | PORT_SOUTH)), 0);
  const expectedWideConnectionCount = selectDominoMatching(level.roomPorts, level.spawnRoom)
    .reduce((total, ports) => total + Boolean(ports & (PORT_EAST | PORT_SOUTH)), 0);
  if (wideConnectionCount !== expectedWideConnectionCount) errors.push(`level has ${wideConnectionCount} dominoes instead of maximum ${expectedWideConnectionCount}`);
  const boundaryRouteIndices = route.flatMap((room, index) => level.roomTraversalClasses[room] === TRAVERSAL_ORDINARY ? [] : [index]);
  if (boundaryRouteIndices.length > 1) errors.push(`critical route has ${boundaryRouteIndices.length} boundary traversals instead of at most 1`);
  for (const index of boundaryRouteIndices) {
    if (index < 2 || index > route.length - 3) errors.push(`critical-route room ${route[index]} places a boundary traversal inside protected endpoint transitions`);
  }
  for (let index = 1; index < route.length; index++) {
    if (level.roomTraversalClasses[route[index - 1]] !== TRAVERSAL_ORDINARY && level.roomTraversalClasses[route[index]] !== TRAVERSAL_ORDINARY) {
      errors.push(`critical-route rooms ${route[index - 1]} and ${route[index]} contain consecutive boundary traversals`);
    }
  }

  if (level.tiles.length !== LEVEL_WIDTH * LEVEL_HEIGHT) errors.push(`tile map has ${level.tiles.length} cells instead of 1280`);
  if (level.tiles.some(tile => tile < 0 || tile > 127)) errors.push('tile map contains an invalid tile ID');

  const tileAt = (x, y) => level.tiles[y * LEVEL_WIDTH + x];
  const solidAt = (x, y) => tileAt(x, y) >= 1 && tileAt(x, y) <= 16;
  const expectedSpawnX = (level.spawnRoom % GRID_WIDTH) * ROOM_WIDTH * 8 + 20;
  const expectedSpawnY = Math.floor(level.spawnRoom / GRID_WIDTH) * ROOM_HEIGHT * 8 + 56;
  if (level.spawnPosition.x !== expectedSpawnX || level.spawnPosition.y !== expectedSpawnY) errors.push('spawn position does not match its protected envelope');
  const spawnFloorY = expectedSpawnY / 8;
  const spawnCenterX = Math.floor(expectedSpawnX / 8);
  for (let x = spawnCenterX - 1; x <= spawnCenterX + 1; x++) {
    if (!solidAt(x, spawnFloorY)) errors.push(`spawn support cell ${x},${spawnFloorY} is not full-solid`);
    for (let y = spawnFloorY - 6; y < spawnFloorY; y++) {
      if (tileAt(x, y) !== 17) errors.push(`spawn clearance cell ${x},${y} is obstructed`);
    }
  }

  const expectedExitX = (level.exitRoom % GRID_WIDTH) * ROOM_WIDTH + 1;
  const expectedExitY = Math.floor(level.exitRoom / GRID_WIDTH) * ROOM_HEIGHT + 4;
  if (level.exitDoor.x !== expectedExitX || level.exitDoor.y !== expectedExitY) errors.push('exit position does not match its protected envelope');
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 2; column++) {
      if (tileAt(expectedExitX + column, expectedExitY + row) !== 25 + row * 2 + column) errors.push(`exit footprint cell ${column},${row} is invalid`);
    }
    for (let column = 2; column < 4; column++) {
      if (tileAt(expectedExitX + column, expectedExitY + row) !== 17) errors.push(`exit approach cell ${column},${row} is obstructed`);
    }
  }
  for (let x = expectedExitX; x < expectedExitX + 4; x++) {
    if (!solidAt(x, expectedExitY + 3)) errors.push(`exit support cell ${x},${expectedExitY + 3} is not full-solid`);
    for (let y = expectedExitY - 3; y < expectedExitY; y++) {
      if (tileAt(x, y) !== 17) errors.push(`exit upper-clearance cell ${x},${y} is obstructed`);
    }
  }

  return { valid: errors.length === 0, errors };
}

function xmlEscape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
}

export function levelToTmx(level, tilesetSource) {
  const points = level.criticalRoute.map(room => {
    const x = (room % GRID_WIDTH) * ROOM_WIDTH * 8 + ROOM_WIDTH * 4;
    const y = Math.floor(room / GRID_WIDTH) * ROOM_HEIGHT * 8 + ROOM_HEIGHT * 4;
    return `${x},${y}`;
  }).join(' ');
  const roomObjects = level.roomTemplateNames.map((name, room) => {
    const x = (room % GRID_WIDTH) * ROOM_WIDTH * 8;
    const y = Math.floor(room / GRID_WIDTH) * ROOM_HEIGHT * 8;
    return `  <object id="${room + 4}" name="${xmlEscape(name)}" type="room_template" x="${x}" y="${y}" width="${ROOM_WIDTH * 8}" height="${ROOM_HEIGHT * 8}"><properties><property name="port_mask" type="int" value="${level.roomPorts[room]}"/><property name="wide_ports" type="int" value="${level.roomWidePorts[room]}"/><property name="traversal_class" value="${level.roomTraversalClasses[room]}"/><property name="seams" value='${JSON.stringify(level.roomSeamProfiles[room])}'/></properties></object>`;
  });
  const reservationObjects = (level.placementReservationRegions ?? []).map((region, index) =>
    `  <object id="${20 + index}" name="${region.kind}-${region.room}" type="placement_reservation" x="${region.x * 8}" y="${region.y * 8}" width="${region.width * 8}" height="${region.height * 8}"><properties><property name="kind" value="${region.kind}"/><property name="room" type="int" value="${region.room}"/><property name="flag" type="int" value="${region.flag}"/></properties></object>`);
  const backgroundObjects = (level.backgroundPlacements ?? []).map((placement, index) =>
    `  <object id="${20 + reservationObjects.length + index}" name="${placement.component}-${placement.chamber}-${placement.instance}" type="background_placement" x="${placement.x * 8}" y="${placement.y * 8}" width="${placement.width * 8}" height="${placement.height * 8}"><properties><property name="component" value="${placement.component}"/><property name="chamber" type="int" value="${placement.chamber}"/><property name="room" type="int" value="${placement.room}"/><property name="rooms" value="${placement.rooms.join(',')}"/><property name="instance" type="int" value="${placement.instance}"/><property name="instances" type="int" value="${placement.instances}"/></properties></object>`);
  const furnitureObjects = (level.furniturePlacements ?? []).map((placement, index) =>
    `  <object id="${20 + reservationObjects.length + backgroundObjects.length + index}" name="${placement.component}-${placement.room}" type="furniture_placement" x="${placement.x * 8}" y="${placement.y * 8}" width="${placement.width * 8}" height="${placement.height * 8}"><properties><property name="component" value="${placement.component}"/><property name="orientation" value="${placement.orientation}"/><property name="room" type="int" value="${placement.room}"/><property name="floor_y" type="int" value="${placement.floorY}"/></properties></object>`);
  const wallpaperObjects = (level.wallpaperPlacements ?? []).map((placement, index) =>
    `  <object id="${20 + reservationObjects.length + backgroundObjects.length + furnitureObjects.length + index}" name="wallpaper-${placement.chamber}-${index}" type="wallpaper_placement" x="${placement.x * 8}" y="${placement.y * 8}" width="8" height="8"><properties><property name="chamber" type="int" value="${placement.chamber}"/><property name="room" type="int" value="${placement.room}"/><property name="rooms" value="${placement.rooms.join(',')}"/><property name="tile" type="int" value="${placement.tile}"/></properties></object>`);
  const mobObjects = (level.mobPlacements ?? []).map((placement, index) =>
    `  <object id="${20 + reservationObjects.length + backgroundObjects.length + furnitureObjects.length + wallpaperObjects.length + index}" name="${placement.mob}-${placement.room}" type="mob_spawn" x="${placement.x * 8}" y="${placement.y * 8}" width="${placement.width * 8}" height="${placement.height * 8}"><properties><property name="mob" value="${placement.mob}"/><property name="room" type="int" value="${placement.room}"/><property name="direction" value="${placement.direction}"/><property name="frequency" type="int" value="${placement.frequency}"/></properties></object>`);
  const treasureObjects = (level.treasurePlacements ?? []).map((placement, index) =>
    `  <object id="${20 + reservationObjects.length + backgroundObjects.length + furnitureObjects.length + wallpaperObjects.length + mobObjects.length + index}" name="treasure-egg-${placement.room}-${index}" type="treasure_egg" x="${placement.x * 8}" y="${placement.y * 8}" width="${placement.width * 8}" height="${placement.height * 8}"><properties><property name="room" type="int" value="${placement.room}"/><property name="distance_from_critical_route" type="int" value="${placement.distanceFromCriticalRoute}"/><property name="contents" value="${placement.contents}"/></properties></object>`);
  const seed = level.seed ?? 'topology';
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<map version="1.10" tiledversion="1.12.2" orientation="orthogonal" renderorder="right-down" width="${LEVEL_WIDTH}" height="${LEVEL_HEIGHT}" tilewidth="8" tileheight="8" infinite="0" backgroundcolor="#ffffff">`,
    ` <properties><property name="seed" value="${xmlEscape(seed)}"/><property name="route_length" type="int" value="${level.criticalRouteLength}"/></properties>`,
    ` <tileset firstgid="1" source="${xmlEscape(tilesetSource)}"/>`,
    ` <layer id="1" name="Seeded Terrain" width="${LEVEL_WIDTH}" height="${LEVEL_HEIGHT}">`,
    '  <data encoding="csv">',
    Array.from({ length: LEVEL_HEIGHT }, (_, row) => level.tiles.slice(row * LEVEL_WIDTH, (row + 1) * LEVEL_WIDTH).map(tile => tile + 1).join(',')).join(',\n'),
    '  </data>',
    ' </layer>',
    ' <objectgroup id="2" name="Critical Route">',
    `  <object id="1" name="seed-${xmlEscape(seed)}" x="0" y="0"><polyline points="${points}"/></object>`,
    `  <object id="2" name="chef_spawn" type="spawn" x="${level.spawnPosition.x}" y="${level.spawnPosition.y}"><point/></object>`,
    `  <object id="3" name="descent_exit" type="exit" x="${level.exitDoor.x * 8}" y="${level.exitDoor.y * 8}" width="16" height="24"/>`,
    ...roomObjects,
    ' </objectgroup>',
    ...(reservationObjects.length ? [' <objectgroup id="3" name="Placement Reservations" visible="0">', ...reservationObjects, ' </objectgroup>'] : []),
    ...(backgroundObjects.length ? [' <objectgroup id="4" name="Background Placements">', ...backgroundObjects, ' </objectgroup>'] : []),
    ...(furnitureObjects.length ? [' <objectgroup id="5" name="Furniture Placements">', ...furnitureObjects, ' </objectgroup>'] : []),
    ...(wallpaperObjects.length ? [' <objectgroup id="6" name="Wallpaper Placements">', ...wallpaperObjects, ' </objectgroup>'] : []),
    ...(mobObjects.length ? [' <objectgroup id="7" name="Mob Spawns">', ...mobObjects, ' </objectgroup>'] : []),
    ...(treasureObjects.length ? [' <objectgroup id="8" name="Treasure Eggs">', ...treasureObjects, ' </objectgroup>'] : []),
    '</map>',
    '',
  ].join('\n');
}

export function levelToSvg(level) {
  let solidPath = '';
  let oneWayPath = '';
  for (let index = 0; index < level.tiles.length; index++) {
    if (level.tiles[index] >= 1 && level.tiles[index] <= 16) {
      const x = index % LEVEL_WIDTH;
      const y = Math.floor(index / LEVEL_WIDTH);
      solidPath += `M${x} ${y}h1v1h-1z`;
    }
    if (level.structuralTiles?.[index] === 50 || level.presentationProfile === 'patio' && [43, 44, 45].includes(level.structuralTiles?.[index])) {
      const x = index % LEVEL_WIDTH;
      const y = Math.floor(index / LEVEL_WIDTH);
      oneWayPath += `M${x} ${y + .3}h1v.18h-1z`;
    }
  }
  const reservationPaths = { critical: '', port: '', wide: '', spawn: '', exit: '', ledge: '' };
  for (let index = 0; index < (level.placementReservationMask?.length ?? 0); index++) {
    const value = level.placementReservationMask[index];
    const kind = value & 0x10 ? 'exit' : value & 0x08 ? 'spawn' : value & 0x20 ? 'ledge' : value & 0x04 ? 'wide' : value & 0x02 ? 'port' : value & 0x01 ? 'critical' : null;
    if (!kind) continue;
    const x = index % LEVEL_WIDTH;
    const y = Math.floor(index / LEVEL_WIDTH);
    reservationPaths[kind] += `M${x} ${y}h1v1h-1z`;
  }
  const reservationOverlay = [
    ['critical', '#4f78c4'],
    ['port', '#d49b33'],
    ['wide', '#8b5bc2'],
    ['spawn', '#31a354'],
    ['exit', '#202020'],
    ['ledge', '#d34e4e'],
  ].map(([kind, color]) => reservationPaths[kind] ? `<path d="${reservationPaths[kind]}" fill="${color}" fill-opacity=".34"/>` : '').join('');
  const furnitureColors = {
    dining_table: '#e39b31',
    dining_chair: '#e6c64b',
    dining_booth: '#3a9d74',
    dining_counter: '#3f8fbd',
    patio_cafe_table: '#e39b31',
    patio_chair: '#e6c64b',
    patio_bench: '#3a9d74',
    patio_planter: '#3f8fbd',
  };
  const backgroundColors = {
    menu_board: '#7d4e9e',
    wall_mirror: '#64a7c7',
    wall_clock: '#d65f8d',
    wall_sconce: '#f0b94c',
    serving_hatch: '#95643f',
    patio_exit_awning: '#c95f4c',
    patio_string_lights: '#f0b94c',
    patio_trellis_vine: '#4c8a5c',
  };
  const landscapeOverlay = (level.landscapePlacements ?? []).map(placement => placement.component === 'patio_cloud'
    ? `<g fill="#f7f4da" fill-opacity=".78"><ellipse cx="${placement.x + .8}" cy="${placement.y + .62}" rx=".72" ry=".28"/><ellipse cx="${placement.x + 1.5}" cy="${placement.y + .46}" rx=".8" ry=".38"/><ellipse cx="${placement.x + 2.2}" cy="${placement.y + .62}" rx=".72" ry=".28"/></g>`
    : `<rect x="${placement.x}" y="${placement.y}" width="${placement.width}" height="${placement.height}" fill="#527746" fill-opacity=".78"/>`).join('');
  const backgroundOverlay = (level.backgroundPlacements ?? []).map(placement => `<rect x="${placement.x + .14}" y="${placement.y + .14}" width="${placement.width - .28}" height="${placement.height - .28}" fill="${backgroundColors[placement.component] ?? '#fff'}" fill-opacity=".7" stroke="#172018" stroke-width=".12"/>`).join('');
  const furnitureOverlay = (level.furniturePlacements ?? []).map(placement => `<rect x="${placement.x + .08}" y="${placement.y + .08}" width="${placement.width - .16}" height="${placement.height - .16}" fill="${furnitureColors[placement.component] ?? '#fff'}" fill-opacity=".82" stroke="#172018" stroke-width=".16"/>`).join('');
  const wallpaperOverlay = (level.wallpaperPlacements ?? []).map(placement => `<circle cx="${placement.x + .5}" cy="${placement.y + .5}" r=".25" fill="#f4f0a6" stroke="#172018" stroke-width=".1"/>`).join('');
  const mobOverlay = (level.mobPlacements ?? []).map(placement => {
    if (placement.mob === 'burger') return `<g><rect x="${placement.x + .15}" y="${placement.y + .12}" width="${placement.width - .3}" height="${placement.height - .24}" rx=".18" fill="#e6b94e" stroke="#172018" stroke-width=".14"/><path d="M${placement.x + .25} ${placement.y + .48}H${placement.x + placement.width - .25}M${placement.x + .25} ${placement.y + .68}H${placement.x + placement.width - .25}" stroke="#8d4732" stroke-width=".16"/></g>`;
    if (placement.mob === 'pancake') return `<g><ellipse cx="${placement.x + placement.width / 2}" cy="${placement.y + .5}" rx="${placement.width / 2 - .15}" ry=".3" fill="#e9d68a" stroke="#172018" stroke-width=".14"/><path d="M${placement.x + .35} ${placement.y + .5}Q${placement.x + placement.width / 2} ${placement.y + .82} ${placement.x + placement.width - .35} ${placement.y + .5}" fill="none" stroke="#9b6d3d" stroke-width=".12"/></g>`;
    if (placement.mob === 'fried_egg') return `<g><path d="M${placement.x + .15} ${placement.y + 1.55}Q${placement.x + .2} ${placement.y + .35} ${placement.x + 1} ${placement.y + .2}Q${placement.x + 1.8} ${placement.y + .35} ${placement.x + 1.85} ${placement.y + 1.55}Z" fill="#fff0b0" stroke="#172018" stroke-width=".14"/><circle cx="${placement.x + 1}" cy="${placement.y + .85}" r=".38" fill="#e6b94e" stroke="#172018" stroke-width=".12"/></g>`;
    if (placement.mob === 'disco_fry') return `<g><path d="M${placement.x + .2} ${placement.y + .15}L${placement.x + .5} ${placement.y + .3}L${placement.x + .8} ${placement.y + .15}L${placement.x + 1.1} ${placement.y + .3}L${placement.x + 1.4} ${placement.y + .15}L${placement.x + 1.7} ${placement.y + .3}L${placement.x + 1.8} ${placement.y + .85}H${placement.x + .2}Z" fill="#f1d35c" stroke="#172018" stroke-width=".14"/></g>`;
    if (placement.mob === 'ice_cube') return `<g><rect x="${placement.x + .15}" y="${placement.y + .15}" width="${placement.width - .3}" height="${placement.height - .3}" rx=".15" fill="#bdebf0" stroke="#172018" stroke-width=".14"/><circle cx="${placement.x + .65}" cy="${placement.y + .8}" r=".12"/><circle cx="${placement.x + 1.35}" cy="${placement.y + .8}" r=".12"/></g>`;
    return `<g><rect x="${placement.x + .15}" y="${placement.y + .55}" width="${placement.width - .3}" height="${placement.height - 1.1}" rx=".45" fill="#ef7048" stroke="#172018" stroke-width=".14"/><circle cx="${placement.x + placement.width - .5}" cy="${placement.y + 1}" r=".11" fill="#172018"/></g>`;
  }).join('');
  const treasureOverlay = (level.treasurePlacements ?? []).map(placement => `<g><ellipse cx="${placement.x + placement.width / 2}" cy="${placement.y + placement.height / 2}" rx="${placement.width / 2 - .18}" ry="${placement.height / 2 - .08}" fill="#f5ead0" stroke="#172018" stroke-width=".14"/><circle cx="${placement.x + placement.width / 2}" cy="${placement.y + placement.height / 2}" r=".22" fill="${placement.contents === 'heart' ? '#d94d5c' : placement.contents === 'key' ? '#e2b93b' : '#f5ead0'}"/></g>`).join('');
  const routePoints = level.criticalRoute.map(room => `${(room % GRID_WIDTH) * ROOM_WIDTH + ROOM_WIDTH / 2},${Math.floor(room / GRID_WIDTH) * ROOM_HEIGHT + ROOM_HEIGHT / 2}`).join(' ');
  const spawn = level.spawnRoom;
  const exit = level.exitRoom;
  const background = level.presentationProfile === 'patio' ? '#b9d7dd' : '#cadb94';
  return `<svg viewBox="0 0 ${LEVEL_WIDTH} ${LEVEL_HEIGHT}" role="img" aria-label="Seed ${level.seed} connectivity map"><rect width="40" height="32" fill="${background}"/>${landscapeOverlay}<path d="${solidPath}" fill="#354f34"/><path d="${oneWayPath}" fill="#dce8b1"/>${reservationOverlay}${backgroundOverlay}${furnitureOverlay}${wallpaperOverlay}${mobOverlay}${treasureOverlay}<path d="M10 0V32M20 0V32M30 0V32M0 8H40M0 16H40M0 24H40" fill="none" stroke="#789064" stroke-width=".12"/><polyline points="${routePoints}" fill="none" stroke="#c13d3d" stroke-width=".6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${(spawn % GRID_WIDTH) * ROOM_WIDTH + ROOM_WIDTH / 2}" cy="${Math.floor(spawn / GRID_WIDTH) * ROOM_HEIGHT + ROOM_HEIGHT / 2}" r="1.2" fill="#fff" stroke="#17351d" stroke-width=".35"/><rect x="${(exit % GRID_WIDTH) * ROOM_WIDTH + ROOM_WIDTH / 2 - 1}" y="${Math.floor(exit / GRID_WIDTH) * ROOM_HEIGHT + ROOM_HEIGHT / 2 - 1}" width="2" height="2" fill="#111" stroke="#fff" stroke-width=".3"/></svg>`;
}

export function topologySignature(level) {
  return level.columns.join('');
}
