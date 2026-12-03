import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

function readPng(path) {
  const png = readFileSync(path);
  const chunks = [];
  let width;
  let height;
  for (let offset = 8; offset < png.length;) {
    const length = png.readUInt32BE(offset);
    const type = png.toString('ascii', offset + 4, offset + 8);
    if (type === 'IHDR') {
      width = png.readUInt32BE(offset + 8);
      height = png.readUInt32BE(offset + 12);
    }
    if (type === 'IDAT') chunks.push(png.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const rows = inflateSync(Buffer.concat(chunks));
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const rowOffset = y * (1 + width * 4);
    assert.equal(rows[rowOffset], 0);
    rows.copy(pixels, y * width * 4, rowOffset + 1, rowOffset + 1 + width * 4);
  }
  return { width, height, pixels };
}

function tilePixels(image, id) {
  const tile = Buffer.alloc(8 * 8 * 4);
  const sourceX = (id % 16) * 8;
  const sourceY = Math.floor(id / 16) * 8;
  for (let y = 0; y < 8; y++) {
    const sourceOffset = ((sourceY + y) * image.width + sourceX) * 4;
    image.pixels.copy(tile, y * 32, sourceOffset, sourceOffset + 32);
  }
  return tile;
}

const kitchen = readPng('gfx/kitchen.png');
const dining = readPng('gfx/dining_room.png');
assert.equal(kitchen.width, 128);
assert.equal(kitchen.height, 64);

const tsx = readFileSync('gfx/kitchen.tsx', 'utf8');
const diningTsx = readFileSync('gfx/dining_room.tsx', 'utf8');
const tilePattern = /<tile id="(\d+)"><properties>(.*?)<\/properties><\/tile>/g;
const tiles = new Map([...tsx.matchAll(tilePattern)].map(([, id, properties]) => [Number(id), properties]));
const diningTiles = new Map([...diningTsx.matchAll(tilePattern)].map(([, id, properties]) => [Number(id), properties]));
assert.equal(tiles.size, 128);

const collision = readFileSync('build/kitchen_collision.bin');
assert.equal(collision.length, 128);
assert.equal(collision[0], 0);
for (let id = 1; id <= 16; id++) {
  assert.equal(collision[id], 1);
  assert.match(tiles.get(id), new RegExp(`name="neighbor_mask" type="int" value="${id - 1}"`));
}
for (let id = 17; id < 128; id++) assert.equal(collision[id], 0);

const patioCollision = readFileSync('build/patio_collision.bin');
const patioFixture = readFileSync('build/patio_fixture.tilemap');
const kitchenFixture = readFileSync('build/kitchen_structural_fixture.tilemap');
assert.equal(kitchenFixture.length, 40 * 32);
assert.equal(kitchenFixture.length, patioFixture.length);
for (let index = 0; index < kitchenFixture.length; index++) {
  assert.equal(collision[kitchenFixture[index]], patioCollision[patioFixture[index]], `collision mismatch at fixture cell ${index}`);
  if (patioCollision[patioFixture[index]] === 1) assert.equal(kitchenFixture[index], patioFixture[index]);
}

const fixtureTmx = readFileSync('gfx/kitchen_structural_fixture.tmx', 'utf8');
assert.match(fixtureTmx, /width="40" height="32"/);
assert.match(fixtureTmx, /source="kitchen\.tsx"/);
const fixtureReview = readPng('gfx/kitchen_structural_fixture_review.png');
assert.deepEqual([fixtureReview.width, fixtureReview.height], [320, 256]);

const sharedIds = [
  ...Array.from({ length: 6 }, (_, index) => 25 + index),
  ...Array.from({ length: 6 }, (_, index) => 81 + index),
  ...Array.from({ length: 12 }, (_, index) => 116 + index),
];
for (const id of sharedIds) {
  assert.equal(tiles.get(id), diningTiles.get(id));
  assert.deepEqual(tilePixels(kitchen, id), tilePixels(dining, id));
}

for (const [start, end, owner] of [
  [32, 38, 'prep_table'],
  [39, 51, 'range'],
  [52, 66, 'sink_counter'],
  [67, 74, 'vent_hood'],
  [75, 80, 'order_ticket_rail'],
  [87, 94, 'utensil_rail'],
]) {
  for (let id = start; id <= end; id++) {
    assert.match(tiles.get(id), new RegExp(`name="name" value="${owner}_pending_${id - start}"`));
    assert.match(tiles.get(id), /name="collision" value="empty"/);
    assert.match(tiles.get(id), /name="role" value="reserved"/);
  }
}

console.log('Kitchen atlas, structural fixture parity, collision table, and shared tile contracts verified.');
