import { readFileSync, writeFileSync } from 'node:fs';
import { generateLevel, levelToTmx } from './lib/level-generation.mjs';
import { composeDiningRoom } from './lib/dining-room-composition.mjs';
import { composePatio } from './lib/patio-composition.mjs';

let seed = 0;
let levelKind = 'patio_1';
for (let index = 2; index < process.argv.length; index += 2) {
  const name = process.argv[index];
  const value = process.argv[index + 1];
  if (value === undefined) throw new Error(`Missing value for ${name}`);
  if (name === '--seed') seed = Number(value);
  else if (name === '--level-kind') levelKind = value;
  else throw new Error(`Unknown argument ${name}`);
}
if (!Number.isInteger(seed) || seed < 0 || seed > 0xffff) throw new Error('Seed must be an integer from 0 through 65535');
const biomeManifest = JSON.parse(readFileSync('data/biomes.json', 'utf8'));
const levelKindIndex = biomeManifest.runSequence.indexOf(levelKind);
if (levelKindIndex < 0) throw new Error(`Unknown level kind ${levelKind}`);
const biome = biomeManifest.biomes.find(candidate => candidate.levelKinds.some(kind => kind.id === levelKind));

const generatedLevel = generateLevel(seed);
const level = biome.id === 'patio' ? composePatio(generatedLevel, levelKind) : composeDiningRoom(generatedLevel, levelKind);
if (!level.validation.valid || !level.compositionValidation.valid) throw new Error([...level.validation.errors, ...level.compositionValidation.errors].join('\n'));
const templateSet = JSON.parse(readFileSync('data/room-templates/dining-room.json', 'utf8'));
if (templateSet.templates.some((template, index) => template.portMask !== index + 1)) throw new Error('Runtime room templates must remain ordered by port mask');
const semanticValues = { '.': 0, '#': 1, '=': 2 };
const runtimeTemplates = templateSet.templates.flatMap(template => template.rows.flatMap(row => [...row].map(cell => semanticValues[cell])));

writeFileSync('build/seeded_level.tilemap', Buffer.from(level.tiles));
writeFileSync('build/runtime_level_parity.tilemap', Buffer.from(level.tiles));
const weiners = level.mobPlacements.filter(placement => placement.mob === 'weiner');
const burgers = level.mobPlacements.filter(placement => placement.mob === 'burger');
const pancakes = level.mobPlacements.filter(placement => placement.mob === 'pancake');
const friedEggs = level.mobPlacements.filter(placement => placement.mob === 'fried_egg');
const discoFries = level.mobPlacements.filter(placement => placement.mob === 'disco_fry');
const iceCubes = level.mobPlacements.filter(placement => placement.mob === 'ice_cube');
const directions = { right: 0, down: 1, left: 2, up: 3 };
const mobParity = [weiners.length];
for (const placement of weiners) {
  const x = placement.x * 8;
  mobParity.push(placement.y * 8, x & 0xff, x >> 8, directions[placement.direction]);
}
mobParity.push(burgers.length);
for (const placement of burgers) {
  const x = placement.x * 8;
  mobParity.push((placement.y + 1) * 8, x & 0xff, x >> 8);
}
mobParity.push(pancakes.length);
for (const placement of pancakes) {
  const x = placement.x * 8;
  mobParity.push(placement.y * 8, x & 0xff, x >> 8);
}
mobParity.push(friedEggs.length);
for (const placement of friedEggs) {
  const x = placement.x * 8;
  mobParity.push((placement.y + 2) * 8, x & 0xff, x >> 8);
}
mobParity.push(discoFries.length);
for (const placement of discoFries) {
  const x = placement.x * 8;
  mobParity.push(placement.y * 8, x & 0xff, x >> 8);
}
mobParity.push(iceCubes.length);
for (const placement of iceCubes) {
  const x = placement.x * 8;
  mobParity.push(placement.y * 8, x & 0xff, x >> 8);
}
writeFileSync('build/runtime_mob_parity.bin', Buffer.from(mobParity));
const treasureParity = [level.treasurePlacements.length];
for (const placement of level.treasurePlacements) {
  const x = placement.x * 8;
  treasureParity.push((placement.y + placement.height) * 8, x & 0xff, x >> 8, { empty: 0, heart: 1, key: 2 }[placement.contents]);
}
writeFileSync('build/runtime_treasure_parity.bin', Buffer.from(treasureParity));
writeFileSync('build/room_templates.bin', Buffer.from(runtimeTemplates));
writeFileSync('build/seeded_level.json', `${JSON.stringify(level, null, 2)}\n`);
writeFileSync('build/seeded_level.inc', [
  `DEF GENERATED_LEVEL_SEED EQU ${seed}`,
  `DEF GENERATED_LEVEL_KIND EQU ${levelKindIndex}`,
  `DEF GENERATED_PLAYER_X EQU ${level.spawnPosition.x}`,
  `DEF GENERATED_PLAYER_Y EQU ${level.spawnPosition.y}`,
  '',
].join('\n'));
writeFileSync('gfx/seeded_level.tmx', levelToTmx(level, `${biome.profiles.tiles}.tsx`));

console.log(`Generated playable ${levelKind} seed ${seed}.`);
