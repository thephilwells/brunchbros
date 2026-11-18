import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import {
  generateLevel,
  levelToSvg,
  levelToTmx,
  topologySignature,
} from './lib/level-generation.mjs';
import { composeDiningRoom } from './lib/dining-room-composition.mjs';
import { composePatio } from './lib/patio-composition.mjs';

const biomeManifest = JSON.parse(readFileSync('data/biomes.json', 'utf8'));
const levelKinds = new Set(biomeManifest.runSequence);

function readArguments(args) {
  const options = { biome: 'prototype', levelKind: 'progression', seed: 0, count: 256, out: 'build/level-gallery' };
  for (let index = 0; index < args.length; index += 2) {
    const name = args[index];
    const value = args[index + 1];
    if (value === undefined) throw new Error(`Missing value for ${name}`);
    if (name === '--biome') options.biome = value;
    else if (name === '--level-kind') options.levelKind = value;
    else if (name === '--seed') options.seed = Number(value);
    else if (name === '--count') options.count = Number(value);
    else if (name === '--out') options.out = value;
    else throw new Error(`Unknown argument ${name}`);
  }
  if (!['prototype', 'dining_room', 'patio'].includes(options.biome)) throw new Error('Unknown presentation profile');
  if (options.levelKind !== 'progression' && options.levelKind !== 'alternating' && !levelKinds.has(options.levelKind)) throw new Error(`Unknown level kind ${options.levelKind}`);
  if (!Number.isInteger(options.seed) || options.seed < 0 || options.seed > 0xffff) throw new Error('Seed must be an integer from 0 through 65535');
  if (!Number.isInteger(options.count) || options.count < 1 || options.count > 0x10000) throw new Error('Count must be an integer from 1 through 65536');
  return options;
}

function histogram(levels, value) {
  const result = {};
  for (const level of levels) {
    const key = String(value(level));
    result[key] = (result[key] ?? 0) + 1;
  }
  return result;
}

function renderGallery(levels, summary) {
  const cards = levels.map(level => {
    const name = String(level.seed).padStart(5, '0');
    const status = level.validation.valid && level.compositionValidation.valid ? 'valid' : 'invalid';
    const boundaryRooms = level.roomTraversalClasses.filter(value => value !== 'ordinary').length;
    const horizontalDominoes = level.roomWidePorts.filter(ports => ports & 2).length;
    const verticalDominoes = level.roomWidePorts.filter(ports => ports & 8).length;
    const reservedCells = level.placementReservationMask.filter(Boolean).length;
    const heartEggs = level.treasurePlacements.filter(placement => placement.contents === 'heart').length;
    const keyEggs = level.treasurePlacements.filter(placement => placement.contents === 'key').length;
    return `<article class="card ${status}"><header><strong>Seed ${level.seed}</strong><span>${level.levelKind} · ${status} · ${level.criticalRouteLength} critical</span></header>${levelToSvg(level)}<p>columns ${level.columns.join(' → ')} · ${horizontalDominoes}H/${verticalDominoes}V dominoes · ${boundaryRooms} boundary · ${reservedCells} reserved · ${level.backgroundPlacements.length} background · ${level.furniturePlacements.length} furniture · ${level.wallpaperPlacements.length} motifs · ${level.mobPlacements.length}/${level.mobPopulationTarget} mobs · ${heartEggs} heart/${keyEggs} key eggs</p><footer><a href="levels/${name}.tmx">TMX</a><a href="levels/${name}.json">JSON</a></footer></article>`;
  }).join('\n');
  const legend = summary.biome === 'patio'
    ? 'Red line: guaranteed route. Reservation overlay: blue critical room, amber port, purple wide seam, red ledge room, green spawn, black exit. Background: green trellis, gold string lights, red exit awning. Furniture: orange café table, yellow chair, green bench, blue planter. Orange capsules are WEINERs; striped squares are BURGERs. Egg outlines are treasure containers; red centers contain hearts and gold centers contain keys. ○ is spawn; ■ is exit.'
    : 'Red line: guaranteed route. Reservation overlay: blue critical room, amber port, purple wide seam, red ledge room, green spawn, black exit. Background: purple menu, cyan mirror, pink clock, gold sconce, brown hatch. Furniture: orange table, yellow chair, green booth, blue counter. Pale dots are wallpaper motifs; orange capsules are WEINERs; striped squares are BURGERs; yolk circles are FRIED_EGGs; blue squares are ICE_CUBEs. Egg outlines are treasure containers; red centers contain hearts and gold centers contain keys. ○ is spawn; ■ is exit.';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Brunch Bros level gallery</title><style>
:root{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#172018;background:#e8edd8}body{margin:20px}h1{margin-bottom:4px}.summary{margin:0}.legend{margin:4px 0 20px;color:#536052}.gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}.card{background:#fff;border:2px solid #536b49;border-radius:8px;padding:10px;box-shadow:0 2px 5px #0002}.card.invalid{border-color:#b52626}.card header,.card footer{display:flex;justify-content:space-between;gap:10px}.card header span,.card p{color:#536052;font-size:12px}.card svg{display:block;width:100%;margin:8px 0;image-rendering:pixelated}.card footer{justify-content:flex-start}.card a{color:#234c86}</style></head><body>
<h1>Brunch Bros ${summary.biome} level gallery</h1><p class="summary">${summary.count} seeds from ${summary.firstSeed}; ${summary.validCount} valid; ${summary.uniqueTopologyCount} unique macro topologies; ${summary.backgroundPlacementCount} background fixtures; ${summary.furniturePlacementCount} furniture placements; ${summary.wallpaperPlacementCount} wallpaper motifs; ${summary.mobPlacementCount} mob spawns; ${summary.treasurePlacementCount} treasure eggs.</p><p class="legend">${legend}</p><main class="gallery">${cards}</main></body></html>
`;
}

const options = readArguments(process.argv.slice(2));
const outputDirectory = resolve(options.out);
const levelsDirectory = resolve(outputDirectory, 'levels');
mkdirSync(levelsDirectory, { recursive: true });
const tilesetSource = relative(levelsDirectory, resolve(`gfx/${options.biome === 'patio' ? 'patio' : 'dining_room'}.tsx`)).replaceAll('\\', '/');

const levels = [];
for (let offset = 0; offset < options.count; offset++) {
  const seed = (options.seed + offset) & 0xffff;
  const profilePrefix = options.biome === 'patio' ? 'patio' : 'dining_room';
  const levelKind = options.levelKind === 'progression'
    ? options.biome === 'patio' ? `patio_${offset % 2 + 1}` : biomeManifest.runSequence[offset % biomeManifest.runSequence.length]
    : options.levelKind === 'alternating' ? `${profilePrefix}_${offset % 2 + 1}` : options.levelKind;
  const level = options.biome === 'patio' ? composePatio(generateLevel(seed), levelKind) : composeDiningRoom(generateLevel(seed), levelKind);
  levels.push(level);
  const name = String(seed).padStart(5, '0');
  writeFileSync(resolve(levelsDirectory, `${name}.tmx`), levelToTmx(level, tilesetSource));
  writeFileSync(resolve(levelsDirectory, `${name}.json`), `${JSON.stringify(level, null, 2)}\n`);
}

const failures = levels.filter(level => !level.validation.valid || !level.compositionValidation.valid).map(level => ({ seed: level.seed, errors: [...level.validation.errors, ...level.compositionValidation.errors] }));
const portEntries = levels.flatMap(level => level.roomPorts);
const summary = {
  version: 10,
  biome: options.biome,
  levelKind: options.levelKind,
  firstSeed: options.seed,
  count: options.count,
  validCount: levels.length - failures.length,
  failures,
  uniqueTopologyCount: new Set(levels.map(topologySignature)).size,
  routeLengths: histogram(levels, level => level.criticalRouteLength),
  spawnColumns: histogram(levels, level => level.columns[0]),
  exitColumns: histogram(levels, level => level.columns[4]),
  roomPortMasks: histogram(portEntries, value => value),
  horizontalDominoes: levels.reduce((total, level) => total + level.roomWidePorts.filter(ports => ports & 2).length, 0),
  verticalDominoes: levels.reduce((total, level) => total + level.roomWidePorts.filter(ports => ports & 8).length, 0),
  traversalClasses: histogram(levels.flatMap(level => level.roomTraversalClasses), value => value),
  reservedCells: levels.reduce((total, level) => total + level.placementReservationMask.filter(Boolean).length, 0),
  backgroundPlacementCount: levels.reduce((total, level) => total + level.backgroundPlacements.length, 0),
  backgroundPlacementsPerLevel: histogram(levels, level => level.backgroundPlacements.length),
  backgroundComponents: histogram(levels.flatMap(level => level.backgroundPlacements), placement => placement.component),
  furniturePlacementCount: levels.reduce((total, level) => total + level.furniturePlacements.length, 0),
  furniturePlacementsPerLevel: histogram(levels, level => level.furniturePlacements.length),
  furnitureComponents: histogram(levels.flatMap(level => level.furniturePlacements), placement => placement.component),
  wallpaperPlacementCount: levels.reduce((total, level) => total + level.wallpaperPlacements.length, 0),
  wallpaperPlacementsPerLevel: histogram(levels, level => level.wallpaperPlacements.length),
  landscapePlacementCount: levels.reduce((total, level) => total + (level.landscapePlacements?.length ?? 0), 0),
  mobPlacementCount: levels.reduce((total, level) => total + level.mobPlacements.length, 0),
  mobPlacementsPerLevel: histogram(levels, level => level.mobPlacements.length),
  mobPopulationTargets: histogram(levels, level => level.mobPopulationTarget),
  mobComponents: histogram(levels.flatMap(level => level.mobPlacements), placement => placement.mob),
  treasurePlacementCount: levels.reduce((total, level) => total + level.treasurePlacements.length, 0),
  treasurePlacementsPerLevel: histogram(levels, level => level.treasurePlacements.length),
  treasureContents: histogram(levels.flatMap(level => level.treasurePlacements), placement => placement.contents),
  treasureRouteDistances: histogram(levels.flatMap(level => level.treasurePlacements), placement => placement.distanceFromCriticalRoute),
};

writeFileSync(resolve(outputDirectory, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
writeFileSync(resolve(outputDirectory, 'index.html'), renderGallery(levels, summary));

console.log(`Generated ${options.count} levels in ${options.out}; ${summary.uniqueTopologyCount} unique topologies; ${failures.length} failures.`);
if (failures.length) process.exitCode = 1;
