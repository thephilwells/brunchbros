import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateLevel } from './lib/level-generation.mjs';
import { composeDiningRoom } from './lib/dining-room-composition.mjs';
import { composePatio } from './lib/patio-composition.mjs';

const generated = JSON.parse(readFileSync('build/seeded_level.json', 'utf8'));
const biomeManifest = JSON.parse(readFileSync('data/biomes.json', 'utf8'));
const biome = biomeManifest.biomes.find(candidate => candidate.levelKinds.some(kind => kind.id === generated.levelKind));
const expected = biome.id === 'patio' ? composePatio(generateLevel(generated.seed), generated.levelKind) : composeDiningRoom(generateLevel(generated.seed), generated.levelKind);
const tilemap = readFileSync('build/seeded_level.tilemap');
const runtimeParityTilemap = readFileSync('build/runtime_level_parity.tilemap');
const runtimeTreasureParity = readFileSync('build/runtime_treasure_parity.bin');
const runtimeTemplates = readFileSync('build/room_templates.bin');
const templateSet = JSON.parse(readFileSync('data/room-templates/dining-room.json', 'utf8'));
const include = readFileSync('build/seeded_level.inc', 'utf8');
const tmx = readFileSync('gfx/seeded_level.tmx', 'utf8');

assert.deepEqual(generated, expected);
assert.deepEqual([...tilemap], expected.tiles);
assert.deepEqual([...runtimeParityTilemap], expected.tiles);
assert.equal(tilemap.length, 40 * 32);
assert.equal(runtimeParityTilemap.length, 40 * 32);
assert.equal(runtimeTreasureParity.length, 1 + expected.treasurePlacements.length * 4);
assert.equal(runtimeTreasureParity[0], expected.treasurePlacements.length);
for (let index = 0; index < expected.treasurePlacements.length; index++) {
  const placement = expected.treasurePlacements[index];
  const offset = 1 + index * 4;
  assert.equal(runtimeTreasureParity[offset], (placement.y + placement.height) * 8);
  assert.equal(runtimeTreasureParity[offset + 1] | runtimeTreasureParity[offset + 2] << 8, placement.x * 8);
  assert.equal(runtimeTreasureParity[offset + 3], { empty: 0, heart: 1, key: 2 }[placement.contents]);
}
assert.equal(runtimeTemplates.length, 15 * 10 * 8);
const semanticValues = { '.': 0, '#': 1, '=': 2 };
const expectedRuntimeTemplates = templateSet.templates.flatMap(template => template.rows.flatMap(row => [...row].map(cell => semanticValues[cell])));
assert.deepEqual([...runtimeTemplates], expectedRuntimeTemplates);
assert.match(include, new RegExp(`GENERATED_LEVEL_SEED EQU ${expected.seed}`));
assert.match(include, new RegExp(`GENERATED_LEVEL_KIND EQU ${biomeManifest.runSequence.indexOf(expected.levelKind)}`));
assert.match(include, new RegExp(`GENERATED_PLAYER_X EQU ${expected.spawnPosition.x}`));
assert.match(include, new RegExp(`GENERATED_PLAYER_Y EQU ${expected.spawnPosition.y}`));
assert.match(tmx, /name="Seeded Terrain"/);
assert.match(tmx, /name="chef_spawn" type="spawn"/);
assert.match(tmx, /name="descent_exit" type="exit"/);
for (const name of expected.roomTemplateNames) assert.match(tmx, new RegExp(`name="${name}" type="room_template"`));

const dominoes = expected.roomWidePorts.flatMap((ports, room) => ports & (2 | 8) ? [room] : []);
assert(dominoes.length >= 4 && dominoes.length <= 8);
for (let room = 0; room < expected.roomWidePorts.length; room++) {
  const ports = expected.roomWidePorts[room];
  assert(!ports || !(ports & (ports - 1)));
  if (ports & 2) assert(expected.roomWidePorts[room + 1] & 1);
  if (ports & 8) assert(expected.roomWidePorts[room + 4] & 4);
}
for (let index = 1; index < expected.criticalRoute.length; index++) {
  const previous = expected.roomTraversalClasses[expected.criticalRoute[index - 1]];
  const current = expected.roomTraversalClasses[expected.criticalRoute[index]];
  assert(previous === 'ordinary' || current === 'ordinary');
}
const ledgeCatchCount = expected.roomTraversalClasses.filter(value => value === 'ledge_catch').length;
assert(ledgeCatchCount <= 1);
assert.match(tmx, /name="wide_ports" type="int" value="[1-8]"/);
if (ledgeCatchCount) assert.match(tmx, /name="traversal_class" value="ledge_catch"/);
assert.match(tmx, /name="Background Placements"/);
if (expected.furniturePlacements.length) assert.match(tmx, /name="Furniture Placements"/);
else assert.doesNotMatch(tmx, /name="Furniture Placements"/);
assert.match(tmx, /name="Treasure Eggs"/);
assert.match(tmx, /type="treasure_egg"/);
assert.match(tmx, /name="contents" value="heart"/);

const at = (x, y) => expected.tiles[y * 40 + x];
const structuralAt = (x, y) => expected.structuralTiles[y * 40 + x];
const isPassable = tile => !(tile >= 1 && tile <= 16) && !(expected.oneWayTileIds ?? []).includes(tile);
const spawnFloorY = expected.spawnPosition.y / 8;
const spawnCenterX = Math.floor(expected.spawnPosition.x / 8);
for (let x = spawnCenterX - 1; x <= spawnCenterX + 1; x++) {
  assert(structuralAt(x, spawnFloorY) >= 1 && structuralAt(x, spawnFloorY) <= 16);
  for (let y = spawnFloorY - 6; y < spawnFloorY; y++) assert.equal(structuralAt(x, y), 17);
}

for (let row = 0; row < 3; row++) {
  for (let column = 0; column < 2; column++) assert.equal(at(expected.exitDoor.x + column, expected.exitDoor.y + row), 25 + row * 2 + column);
  for (let column = 2; column < 4; column++) assert(isPassable(at(expected.exitDoor.x + column, expected.exitDoor.y + row)));
}
for (let x = expected.exitDoor.x; x < expected.exitDoor.x + 4; x++) {
  assert(structuralAt(x, expected.exitDoor.y + 3) >= 1 && structuralAt(x, expected.exitDoor.y + 3) <= 16);
  for (let y = expected.exitDoor.y - 3; y < expected.exitDoor.y; y++) assert.equal(structuralAt(x, y), 17);
}

console.log(`Playable seed ${expected.seed} tilemap, metadata, and TMX verified.`);
