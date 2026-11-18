import { readFileSync, writeFileSync } from 'node:fs';

const width = 40;
const height = 32;
const sky = 17;
const solid = Array.from({ length: height }, () => Array(width).fill(false));

for (let x = 0; x < width; x++) {
  solid[0][x] = true;
  for (let y = 29; y < height; y++) solid[y][x] = true;
}
for (let y = 1; y < 29; y++) {
  solid[y][0] = true;
  solid[y][39] = true;
}
for (let x = 0; x <= 14; x++) {
  solid[15][x] = true;
  solid[16][x] = true;
}
for (let x = 21; x < width; x++) {
  solid[15][x] = true;
  solid[16][x] = true;
}
for (let y = 1; y <= 8; y++) {
  solid[y][19] = true;
  solid[y][20] = true;
}
for (let y = 15; y <= 22; y++) {
  solid[y][19] = true;
  solid[y][20] = true;
}
for (let x = 0; x <= 5; x++) solid[8][x] = true;
for (let x = 34; x < width; x++) solid[8][x] = true;

const tiles = solid.map((row, y) => row.map((occupied, x) => {
  if (!occupied) return sky;
  return 1 +
    (y > 0 && solid[y - 1][x] ? 1 : 0) +
    (x < width - 1 && solid[y][x + 1] ? 2 : 0) +
    (y < height - 1 && solid[y + 1][x] ? 4 : 0) +
    (x > 0 && solid[y][x - 1] ? 8 : 0);
}));

function stamp(matrix, x, y) {
  for (let row = 0; row < matrix.length; row++) {
    for (let column = 0; column < matrix[row].length; column++) {
      tiles[y + row][x + column] = matrix[row][column];
    }
  }
}

stamp([[18, 19, 20]], 5, 5);
stamp([[18, 19, 20]], 29, 10);
stamp([[21, 22, 22, 23]], 23, 24);
stamp([[32, 33, 32, 33], [34, 35, 34, 35]], 10, 27);
stamp([[32, 33, 32], [34, 35, 34]], 27, 27);

const furniture = JSON.parse(readFileSync('data/patio-furniture.json', 'utf8'));
const background = JSON.parse(readFileSync('data/patio-background.json', 'utf8'));
const byId = new Map([...furniture.components, ...background.components].map(component => [component.id, component]));

stamp(byId.get('patio_string_lights').tiles, 3, 1);
stamp(byId.get('patio_string_lights').tiles, 30, 1);
stamp(byId.get('patio_trellis_vine').tiles, 35, 9);
stamp(byId.get('patio_cafe_table').tiles, 3, 27);
stamp(byId.get('patio_chair').orientations[0].tiles, 8, 27);
stamp(byId.get('patio_chair').orientations[1].tiles, 11, 27);
stamp(byId.get('patio_planter').tiles, 23, 27);
stamp(byId.get('patio_bench').tiles, 27, 13);
stamp(byId.get('patio_cafe_table').tiles, 4, 13);
stamp(byId.get('patio_planter').tiles, 22, 13);
for (const [x, y] of [[15, 25], [14, 22], [15, 19], [15, 16], [15, 13]]) {
  stamp([[43, 44, 44, 45]], x, y);
}

const exitX = 34;
const exitY = 26;
stamp(byId.get('patio_exit_awning').tiles, exitX - 1, exitY - 2);
stamp([[25, 26], [27, 28], [29, 30]], exitX, exitY);

const collision = readFileSync('build/patio_collision.bin');
for (const component of furniture.components) {
  const matrices = component.orientations?.map(orientation => orientation.tiles) ?? [component.tiles];
  for (const matrix of matrices) {
    for (let row = 0; row < matrix.length; row++) {
      for (const tile of matrix[row]) {
        if (tile === sky) continue;
        const expected = component.oneWayRows.includes(row) ? 2 : 0;
        if (collision[tile] !== expected) throw new Error(`${component.id} tile ${tile} has collision ${collision[tile]}`);
      }
    }
  }
}
for (const component of background.components) {
  for (const tile of component.tiles.flat()) {
    if (collision[tile] !== 0) throw new Error(`${component.id} tile ${tile} is not passable`);
  }
}

writeFileSync('build/patio_playtest.tilemap', Buffer.from(tiles.flat()));
writeFileSync('build/patio_playtest.inc', [
  'DEF PATIO_PLAYTEST_PLAYER_X EQU 64',
  'DEF PATIO_PLAYTEST_PLAYER_Y EQU 232',
  'DEF PATIO_PLAYTEST_KEY_EGG_X EQU 136',
  'DEF PATIO_PLAYTEST_HEART_EGG_X EQU 232',
  'DEF PATIO_PLAYTEST_EGG_Y EQU 232',
  `DEF PATIO_PLAYTEST_EXIT_X EQU ${exitX}`,
  `DEF PATIO_PLAYTEST_EXIT_Y EQU ${exitY}`,
  '',
].join('\n'));
