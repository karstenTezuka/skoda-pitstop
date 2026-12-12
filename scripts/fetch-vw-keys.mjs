#!/usr/bin/env node
/**
 * Fetches the two DES keys the VW India backend expects from the OpenVW project
 * (MIT, github.com/biswatma/openvw) and writes them to .env.local, which git ignores.
 * Never prints the key values. See docs/adr/0002.
 *
 * Usage: node scripts/fetch-vw-keys.mjs
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SOURCE = 'https://raw.githubusercontent.com/biswatma/openvw/main/client/crypto.js';
const ENV_PATH = fileURLToPath(new URL('../.env.local', import.meta.url));
const WANTED = {
  ENCRYPTION_DATA: 'EXPO_PUBLIC_VW_KEY_DATA',
  ENCRYPTION_REQUEST: 'EXPO_PUBLIC_VW_KEY_REQUEST',
};

const res = await fetch(SOURCE);
if (!res.ok) {
  console.error(`Download failed: HTTP ${res.status} from ${SOURCE}`);
  process.exit(1);
}
const source = await res.text();

const found = {};
for (const [name, envName] of Object.entries(WANTED)) {
  const match = new RegExp(`${name}\\s*:\\s*["'\`]([^"'\`]+)["'\`]`).exec(source);
  if (!match || match[1].length !== 8) {
    console.error(`Could not find an 8-character ${name} in ${SOURCE}. The upstream file may have changed.`);
    process.exit(1);
  }
  found[envName] = match[1];
}

// Keep any other lines already in .env.local.
const kept = existsSync(ENV_PATH)
  ? readFileSync(ENV_PATH, 'utf8')
      .split('\n')
      .filter((line) => line.trim() && !Object.values(WANTED).some((k) => line.startsWith(`${k}=`)))
  : [];
const lines = [
  ...kept,
  '# VW India backend DES keys, from OpenVW (MIT). Do not commit.',
  ...Object.entries(found).map(([k, v]) => `${k}=${v}`),
];
writeFileSync(ENV_PATH, lines.join('\n') + '\n', { mode: 0o600 });
console.log(`Wrote ${Object.keys(found).length} keys to .env.local (values not shown). Restart \`npx expo start\` to load them.`);
