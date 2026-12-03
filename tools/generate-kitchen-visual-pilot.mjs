import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const width = 160;
const height = 144;
const shades = [255, 170, 85, 0];
const pixels = Buffer.alloc(width * height * 4, 255);

function paint(x, y, shade) {
  if (x < 0 || x >= width || y < 0 || y >= height) return;
  const offset = (y * width + x) * 4;
  pixels.fill(shades[shade], offset, offset + 3);
  pixels[offset + 3] = 255;
}

function fillRect(x, y, rectWidth, rectHeight, shade) {
  for (let row = y; row < y + rectHeight; row++) {
    for (let column = x; column < x + rectWidth; column++) paint(column, row, shade);
  }
}

function line(x0, y0, x1, y1, shade) {
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0);
  const sy = y0 < y1 ? 1 : -1;
  let error = dx + dy;
  while (true) {
    paint(x, y, shade);
    if (x === x1 && y === y1) break;
    const doubled = error * 2;
    if (doubled >= dy) {
      error += dy;
      x += sx;
    }
    if (doubled <= dx) {
      error += dx;
      y += sy;
    }
  }
}

function drawRearTiles(x, y, tileWidth, tileHeight) {
  fillRect(x, y, tileWidth, tileHeight, 0);
  for (let row = y + 7; row < y + tileHeight; row += 8) fillRect(x, row, tileWidth, 1, 1);
  for (let row = y; row < y + tileHeight; row += 8) {
    const offset = ((row - y) / 8) % 2 === 0 ? 8 : 16;
    for (let column = x + offset; column < x + tileWidth; column += 16) {
      fillRect(column, row, 1, Math.min(7, y + tileHeight - row), 1);
    }
  }
}

function drawStructure(x, y, structureWidth, structureHeight) {
  fillRect(x, y, structureWidth, structureHeight, 2);
  fillRect(x, y, structureWidth, 2, 3);
  fillRect(x, y + 2, structureWidth, 2, 0);
  for (let row = y + 8; row < y + structureHeight; row += 8) fillRect(x, row, structureWidth, 1, 1);
  for (let row = y + 4; row < y + structureHeight; row += 8) {
    for (let column = x + 8; column < x + structureWidth; column += 16) {
      fillRect(column, row, 1, Math.min(4, y + structureHeight - row), 1);
    }
  }
}

function drawOneWayTop(x, y, topWidth) {
  fillRect(x, y, topWidth, 1, 3);
  fillRect(x, y + 1, topWidth, 2, 0);
  fillRect(x + 2, y + 3, topWidth - 4, 2, 1);
  for (let column = x + 8; column < x + topWidth - 2; column += 12) fillRect(column, y + 3, 2, 2, 2);
}

function drawVentHood(x, y) {
  fillRect(x + 12, y, 8, 8, 2);
  fillRect(x + 8, y + 8, 16, 3, 2);
  fillRect(x + 6, y + 11, 20, 3, 1);
  fillRect(x + 4, y + 14, 24, 3, 1);
  fillRect(x + 2, y + 17, 28, 3, 2);
  fillRect(x, y + 20, 32, 2, 3);
  fillRect(x + 3, y + 22, 26, 2, 1);
}

function drawTicketRail(x, y) {
  fillRect(x, y, 40, 2, 3);
  fillRect(x + 1, y + 2, 38, 1, 1);
  for (const [offset, ticketHeight] of [[3, 7], [12, 5], [22, 8], [32, 6]]) {
    fillRect(x + offset, y + 3, 6, ticketHeight, 0);
    fillRect(x + offset, y + 3, 1, ticketHeight, 1);
    fillRect(x + offset + 5, y + 3, 1, ticketHeight, 1);
    paint(x + offset + 2, y + 5, 2);
    paint(x + offset + 3, y + 5, 2);
  }
}

function drawUtensilRail(x, y) {
  fillRect(x, y, 40, 2, 3);
  fillRect(x + 1, y + 2, 38, 1, 1);
  for (const offset of [5, 15, 25, 35]) fillRect(x + offset, y + 3, 1, 5, 2);
  fillRect(x + 3, y + 8, 5, 5, 2);
  fillRect(x + 4, y + 9, 3, 3, 0);
  fillRect(x + 13, y + 8, 5, 2, 2);
  fillRect(x + 14, y + 10, 3, 5, 2);
  line(x + 24, y + 8, x + 21, y + 15, 2);
  line(x + 26, y + 8, x + 29, y + 15, 2);
  fillRect(x + 33, y + 8, 5, 5, 2);
  fillRect(x + 34, y + 9, 3, 3, 0);
}

function drawPrepTable(x, floorY) {
  const topY = floorY - 25;
  drawOneWayTop(x, topY, 40);
  for (const legX of [x + 4, x + 34]) {
    fillRect(legX, topY + 5, 3, 20, 2);
    fillRect(legX + 1, topY + 5, 1, 20, 1);
  }
  fillRect(x + 6, topY + 15, 30, 2, 2);
  fillRect(x + 7, topY + 17, 28, 2, 1);
  fillRect(x + 2, floorY - 2, 8, 2, 3);
  fillRect(x + 31, floorY - 2, 8, 2, 3);
}

function drawRange(x, floorY) {
  const topY = floorY - 32;
  drawOneWayTop(x, topY, 32);
  fillRect(x + 2, topY + 5, 28, 27, 1);
  fillRect(x + 2, topY + 5, 28, 6, 2);
  for (const knobX of [x + 6, x + 13, x + 20, x + 27]) fillRect(knobX, topY + 7, 2, 2, 3);
  fillRect(x + 6, topY + 14, 20, 12, 3);
  fillRect(x + 8, topY + 16, 16, 7, 2);
  fillRect(x + 9, topY + 17, 14, 5, 1);
  fillRect(x + 5, floorY - 2, 6, 2, 3);
  fillRect(x + 21, floorY - 2, 6, 2, 3);
}

function drawSinkCounter(x, floorY) {
  const topY = floorY - 32;
  drawOneWayTop(x, topY, 48);
  fillRect(x + 4, topY + 5, 40, 27, 1);
  fillRect(x + 6, topY + 7, 16, 6, 2);
  fillRect(x + 8, topY + 8, 12, 4, 3);
  fillRect(x + 10, topY + 9, 8, 3, 1);
  fillRect(x + 28, topY + 8, 2, 22, 2);
  fillRect(x + 30, topY + 8, 10, 2, 2);
  fillRect(x + 6, floorY - 2, 7, 2, 3);
  fillRect(x + 35, floorY - 2, 7, 2, 3);
  fillRect(x + 13, topY - 5, 2, 5, 2);
  fillRect(x + 15, topY - 6, 7, 2, 2);
  fillRect(x + 20, topY - 4, 2, 4, 2);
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

function encodePng() {
  const rows = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) pixels.copy(rows, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

drawRearTiles(0, 0, width, height);
drawStructure(0, 0, 8, height);
drawStructure(152, 0, 8, height);
drawVentHood(12, 8);
drawTicketRail(58, 10);
drawUtensilRail(106, 10);
drawStructure(0, 48, width, 8);
drawPrepTable(8, 104);
drawRange(58, 104);
drawSinkCounter(104, 104);
drawStructure(0, 104, width, 8);
drawStructure(0, 136, width, 8);

writeFileSync('gfx/kitchen_visual_pilot.png', encodePng());
