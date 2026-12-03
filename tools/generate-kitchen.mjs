import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';

const width = 128;
const height = 64;
const shades = [255, 170, 85, 0];
const pixels = Buffer.alloc(width * height * 4, 255);

function paint(id, x, y, shade) {
  const pixelX = (id % 16) * 8 + x;
  const pixelY = Math.floor(id / 16) * 8 + y;
  const offset = (pixelY * width + pixelX) * 4;
  pixels.fill(shades[shade], offset, offset + 3);
  pixels[offset + 3] = 255;
}

function fill(id, shade) {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) paint(id, x, y, shade);
}

function readPng(path) {
  const png = readFileSync(path);
  const chunks = [];
  let imageWidth;
  let imageHeight;
  for (let offset = 8; offset < png.length;) {
    const length = png.readUInt32BE(offset);
    const type = png.toString('ascii', offset + 4, offset + 8);
    if (type === 'IHDR') {
      imageWidth = png.readUInt32BE(offset + 8);
      imageHeight = png.readUInt32BE(offset + 12);
    }
    if (type === 'IDAT') chunks.push(png.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const rows = inflateSync(Buffer.concat(chunks));
  const rgba = Buffer.alloc(imageWidth * imageHeight * 4);
  for (let y = 0; y < imageHeight; y++) {
    const rowOffset = y * (1 + imageWidth * 4);
    if (rows[rowOffset] !== 0) throw new Error(`${path} uses an unsupported PNG filter`);
    rows.copy(rgba, y * imageWidth * 4, rowOffset + 1, rowOffset + 1 + imageWidth * 4);
  }
  return { width: imageWidth, height: imageHeight, pixels: rgba };
}

function copyTile(source, id) {
  const sourceX = (id % 16) * 8;
  const sourceY = Math.floor(id / 16) * 8;
  for (let y = 0; y < 8; y++) {
    const sourceOffset = ((sourceY + y) * source.width + sourceX) * 4;
    const targetOffset = ((sourceY + y) * width + sourceX) * 4;
    source.pixels.copy(pixels, targetOffset, sourceOffset, sourceOffset + 32);
  }
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function encodeRgba(imageWidth, imageHeight, rgba) {
  const rows = Buffer.alloc(imageHeight * (1 + imageWidth * 4));
  for (let y = 0; y < imageHeight; y++) rgba.copy(rows, y * (1 + imageWidth * 4) + 1, y * imageWidth * 4, (y + 1) * imageWidth * 4);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(imageWidth, 0);
  header.writeUInt32BE(imageHeight, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderTilemap(tilemap, mapWidth, mapHeight) {
  const result = Buffer.alloc(mapWidth * 8 * mapHeight * 8 * 4);
  for (let tileY = 0; tileY < mapHeight; tileY++) for (let tileX = 0; tileX < mapWidth; tileX++) {
    const id = tilemap[tileY * mapWidth + tileX];
    const atlasX = (id % 16) * 8;
    const atlasY = Math.floor(id / 16) * 8;
    for (let y = 0; y < 8; y++) {
      const sourceOffset = ((atlasY + y) * width + atlasX) * 4;
      const targetOffset = (((tileY * 8 + y) * mapWidth * 8) + tileX * 8) * 4;
      pixels.copy(result, targetOffset, sourceOffset, sourceOffset + 32);
    }
  }
  return result;
}

for (let id = 0; id < 128; id++) fill(id, 0);

fill(0, 0);
for (let x = 0; x < 8; x++) paint(0, x, 7, 1);
for (let y = 0; y < 7; y++) paint(0, 0, y, 1);

for (let mask = 0; mask < 16; mask++) {
  const id = mask + 1;
  fill(id, 2);
  for (let x = 0; x < 8; x++) paint(id, x, 5, 1);
  for (let y = 0; y < 5; y++) paint(id, 4, y, 1);
  for (let y = 6; y < 8; y++) paint(id, 2, y, 1);
  if (!(mask & 1)) for (let x = 0; x < 8; x++) {
    paint(id, x, 0, 3);
    paint(id, x, 1, 0);
    paint(id, x, 2, 1);
  }
  if (!(mask & 2)) for (let y = 0; y < 8; y++) paint(id, 7, y, 3);
  if (!(mask & 4)) for (let x = 0; x < 8; x++) paint(id, x, 7, 3);
  if (!(mask & 8)) for (let y = 0; y < 8; y++) paint(id, 0, y, 3);
}

for (const id of [17, 18, 19, 20]) {
  fill(id, 0);
  for (let x = 0; x < 8; x++) paint(id, x, 7, 1);
}
for (let y = 0; y < 7; y++) {
  paint(17, 0, y, 1);
  paint(18, 7, y, 1);
}
for (let x = 0; x < 8; x++) {
  paint(19, x, 0, 1);
  paint(20, x, 0, 1);
}
for (let y = 1; y < 7; y++) {
  paint(19, 3, y, 1);
  paint(20, 4, y, 1);
}

for (let id = 21; id <= 24; id++) {
  fill(id, 0);
  for (let x = 0; x < 8; x++) {
    paint(id, x, 2, 3);
    paint(id, x, 3, 0);
    paint(id, x, 4, 1);
  }
}
for (let y = 1; y < 7; y++) {
  paint(21, 0, y, 2);
  paint(23, 7, y, 2);
  paint(24, 0, y, 2);
  paint(24, 7, y, 2);
}

const dining = readPng('gfx/dining_room.png');
const sharedIds = [
  ...Array.from({ length: 6 }, (_, index) => 25 + index),
  ...Array.from({ length: 6 }, (_, index) => 81 + index),
  ...Array.from({ length: 12 }, (_, index) => 116 + index),
];
for (const id of sharedIds) copyTile(dining, id);

const diningTsx = readFileSync('gfx/dining_room.tsx', 'utf8');
const sharedProperties = new Map([...diningTsx.matchAll(/<tile id="(\d+)"><properties>(.*?)<\/properties><\/tile>/g)].map(([, id, properties]) => [Number(id), properties]));
const collisionKinds = { empty: 0, solid: 1, one_way: 2 };
const collisions = Buffer.alloc(128);

function pending(id, start, owner) {
  return [`${owner}_pending_${id - start}`, 'empty', 'reserved'];
}

const metadata = new Map([
  [0, ['subway_rear_base', 'empty', 'empty']],
  [17, ['subway_rear_left', 'empty', 'rear']],
  [18, ['subway_rear_right', 'empty', 'rear']],
  [19, ['subway_rear_upper_left', 'empty', 'rear']],
  [20, ['subway_rear_upper_right', 'empty', 'rear']],
  [21, ['stainless_trim_left', 'empty', 'trim']],
  [22, ['stainless_trim_middle', 'empty', 'trim']],
  [23, ['stainless_trim_right', 'empty', 'trim']],
  [24, ['stainless_trim_single', 'empty', 'trim']],
  [31, ['reserved_31', 'empty', 'reserved']],
]);
for (let id = 1; id <= 16; id++) metadata.set(id, [`kitchen_structure_${id - 1}`, 'solid', 'structure']);
for (let id = 32; id <= 38; id++) metadata.set(id, pending(id, 32, 'prep_table'));
for (let id = 39; id <= 51; id++) metadata.set(id, pending(id, 39, 'range'));
for (let id = 52; id <= 66; id++) metadata.set(id, pending(id, 52, 'sink_counter'));
for (let id = 67; id <= 74; id++) metadata.set(id, pending(id, 67, 'vent_hood'));
for (let id = 75; id <= 80; id++) metadata.set(id, pending(id, 75, 'order_ticket_rail'));
for (let id = 87; id <= 94; id++) metadata.set(id, pending(id, 87, 'utensil_rail'));
for (let id = 95; id <= 115; id++) metadata.set(id, [`reserved_${id}`, 'empty', 'reserved']);

const tileXml = Array.from({ length: 128 }, (_, id) => {
  if (sharedProperties.has(id) && sharedIds.includes(id)) {
    collisions[id] = 0;
    return ` <tile id="${id}"><properties>${sharedProperties.get(id)}</properties></tile>`;
  }
  const [name, collision, role] = metadata.get(id);
  const properties = [
    `<property name="name" value="${name}"/>`,
    `<property name="collision" value="${collision}"/>`,
    `<property name="role" value="${role}"/>`,
  ];
  if (id >= 1 && id <= 16) properties.push(`<property name="neighbor_mask" type="int" value="${id - 1}"/>`);
  collisions[id] = collisionKinds[collision];
  return ` <tile id="${id}"><properties>${properties.join('')}</properties></tile>`;
});

writeFileSync('gfx/kitchen.png', encodeRgba(width, height, pixels));
writeFileSync('gfx/kitchen.tsx', [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<tileset version="1.10" tiledversion="1.12.2" name="kitchen" tilewidth="8" tileheight="8" tilecount="128" columns="16">',
  ' <image source="kitchen.png" width="128" height="64"/>',
  ...tileXml,
  '</tileset>',
  '',
].join('\n'));
writeFileSync('build/kitchen_collision.bin', collisions);

const fixtureWidth = 40;
const fixtureHeight = 32;
const patioFixture = readFileSync('build/patio_fixture.tilemap');
const patioCollision = readFileSync('build/patio_collision.bin');
const fixture = Buffer.from(patioFixture.map((id, index) => {
  if (patioCollision[id] === 1 || (id >= 25 && id <= 30)) return id;
  const x = index % fixtureWidth;
  const y = Math.floor(index / fixtureWidth);
  return 17 + (y % 2) * 2 + (x % 2);
}));
const fixturePixels = renderTilemap(fixture, fixtureWidth, fixtureHeight);

writeFileSync('gfx/kitchen_structural_fixture.tmx', [
  '<?xml version="1.0" encoding="UTF-8"?>',
  `<map version="1.10" tiledversion="1.12.2" orientation="orthogonal" renderorder="right-down" width="${fixtureWidth}" height="${fixtureHeight}" tilewidth="8" tileheight="8" infinite="0" backgroundcolor="#ffffff">`,
  ' <tileset firstgid="1" source="kitchen.tsx"/>',
  ` <layer id="1" name="Terrain" width="${fixtureWidth}" height="${fixtureHeight}">`,
  '  <data encoding="csv">',
  Array.from({ length: fixtureHeight }, (_, y) => Array.from(fixture.subarray(y * fixtureWidth, (y + 1) * fixtureWidth), id => id + 1).join(',')).join(',\n'),
  '  </data>',
  ' </layer>',
  '</map>',
  '',
].join('\n'));
writeFileSync('gfx/kitchen_structural_fixture_review.png', encodeRgba(fixtureWidth * 8, fixtureHeight * 8, fixturePixels));
writeFileSync('build/kitchen_structural_fixture.tilemap', fixture);
