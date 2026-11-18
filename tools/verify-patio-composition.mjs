import assert from 'node:assert/strict';
import { composePatio, validatePatioComposition } from './lib/patio-composition.mjs';
import { generateLevel, levelToSvg, levelToTmx } from './lib/level-generation.mjs';

const levelKinds = ['patio_1', 'patio_2'];
const expectedMobs = {
  patio_1: { weiner: 2 },
  patio_2: { burger: 2, weiner: 2 },
};
const backgroundComponents = new Set();
const furnitureComponents = new Set();
const chairOrientations = new Set();
let minimumFurniture = Infinity;
let maximumFurniture = 0;
let minimumBackground = Infinity;
let maximumBackground = 0;
let minimumTreasure = Infinity;
let maximumTreasure = 0;
let example;

for (let seed = 0; seed <= 0xffff; seed++) {
  const generated = generateLevel(seed);
  for (const levelKind of levelKinds) {
    const level = composePatio(generated, levelKind);
    assert.equal(level.validation.valid, true, `Seed ${seed} ${levelKind}: ${level.validation.errors.join(', ')}`);
    assert.equal(level.compositionValidation.valid, true, `Seed ${seed} ${levelKind}: ${level.compositionValidation.errors.join(', ')}`);
    assert.equal(level.presentationProfile, 'patio');
    assert.equal(level.wallpaperPlacements.length, 0);
    assert.equal(level.backgroundPlacements.filter(placement => placement.component === 'patio_exit_awning').length, 1);
    assert.equal(level.treasurePlacements.filter(placement => placement.contents === 'key').length, 1);
    assert(level.treasurePlacements.some(placement => placement.contents === 'heart'));
    assert(!level.structuralTiles.includes(50));

    const mobCounts = Object.fromEntries([...new Set(level.mobPlacements.map(placement => placement.mob))].sort().map(mob => [mob, level.mobPlacements.filter(placement => placement.mob === mob).length]));
    assert.deepEqual(mobCounts, expectedMobs[levelKind]);
    for (const placement of level.backgroundPlacements) backgroundComponents.add(placement.component);
    for (const placement of level.furniturePlacements) {
      furnitureComponents.add(placement.component);
      if (placement.component === 'patio_chair') chairOrientations.add(placement.orientation);
    }
    minimumFurniture = Math.min(minimumFurniture, level.furniturePlacements.length);
    maximumFurniture = Math.max(maximumFurniture, level.furniturePlacements.length);
    minimumBackground = Math.min(minimumBackground, level.backgroundPlacements.length);
    maximumBackground = Math.max(maximumBackground, level.backgroundPlacements.length);
    minimumTreasure = Math.min(minimumTreasure, level.treasurePlacements.length);
    maximumTreasure = Math.max(maximumTreasure, level.treasurePlacements.length);
    example ??= level;

    if (seed < 256) {
      const duplicate = composePatio(generateLevel(seed), levelKind);
      assert.deepEqual(level.tiles, duplicate.tiles);
      assert.deepEqual(level.backgroundPlacements, duplicate.backgroundPlacements);
      assert.deepEqual(level.furniturePlacements, duplicate.furniturePlacements);
      assert.deepEqual(level.mobPlacements, duplicate.mobPlacements);
      assert.deepEqual(level.treasurePlacements, duplicate.treasurePlacements);
    }
  }
}

assert.deepEqual([...backgroundComponents].sort(), ['patio_exit_awning', 'patio_string_lights', 'patio_trellis_vine']);
assert.deepEqual([...furnitureComponents].sort(), ['patio_bench', 'patio_cafe_table', 'patio_chair', 'patio_planter']);
assert.deepEqual([...chairOrientations].sort(), ['back_left', 'back_right']);
assert.equal(minimumTreasure, 2);
assert.equal(maximumTreasure, 4);

const missingAwning = structuredClone(example);
missingAwning.backgroundPlacements.shift();
assert.equal(validatePatioComposition(missingAwning).valid, false);

const wrongFurniture = structuredClone(example);
const furniture = wrongFurniture.furniturePlacements[0];
wrongFurniture.tiles[furniture.y * 40 + furniture.x] = 255;
assert.equal(validatePatioComposition(wrongFurniture).valid, false);

const missingKey = structuredClone(example);
missingKey.treasurePlacements.find(placement => placement.contents === 'key').contents = 'empty';
assert.equal(validatePatioComposition(missingKey).valid, false);

assert(levelToSvg(example).includes('#b9d7dd'));
assert(levelToTmx(example, 'patio.tsx').includes('source="patio.tsx"'));

console.log(`Verified both Patio profiles across 65,536 seeds; furniture ${minimumFurniture}-${maximumFurniture}; background ${minimumBackground}-${maximumBackground}; treasure ${minimumTreasure}-${maximumTreasure}.`);
