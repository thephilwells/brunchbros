import { mkdirSync, writeFileSync } from 'node:fs';
import { composePatio } from './lib/patio-composition.mjs';
import { generateLevel, levelToTmx } from './lib/level-generation.mjs';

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
if (!['patio_1', 'patio_2'].includes(levelKind)) throw new Error(`Unknown Patio level kind ${levelKind}`);

const level = composePatio(generateLevel(seed), levelKind);
if (!level.validation.valid || !level.compositionValidation.valid) throw new Error([...level.validation.errors, ...level.compositionValidation.errors].join('\n'));

mkdirSync('build/patio-seeded-level', { recursive: true });
writeFileSync('build/patio-seeded-level/level.tilemap', Buffer.from(level.tiles));
writeFileSync('build/patio-seeded-level/level.json', `${JSON.stringify(level, null, 2)}\n`);
writeFileSync('build/patio-seeded-level/level.tmx', levelToTmx(level, '../../gfx/patio.tsx'));

console.log(`Generated host-side ${levelKind} seed ${seed}.`);
