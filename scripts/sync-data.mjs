/**
 * Syncs Glasstone & Dolan physics lookup tables and non-casualty reference metadata
 * (12 historical devices + 25 reference cities + 11 historical sites) from ../tanstank
 * into data/ for standalone offline MCP execution.
 *
 * Intentionally excludes city-impacts.ts (casualty arrays) per CBRN safety scope.
 */

import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MCP_ROOT = resolve(__dirname, '..');
const SITE_ROOT = resolve(MCP_ROOT, '../tanstank');
const DATA_DIR = resolve(MCP_ROOT, 'data');

async function main() {
  await mkdir(DATA_DIR, { recursive: true });

  const physicsSrc = resolve(SITE_ROOT, 'public/data/physics.json');
  const physicsDst = resolve(DATA_DIR, 'physics.json');
  await copyFile(physicsSrc, physicsDst);

  const catalogMod = await import(
    pathToFileURL(resolve(SITE_ROOT, 'src/modules/nuke/data/catalog.ts')).href
  );

  const devices = catalogMod.WEAPON_CATALOG.map((w) => ({
    slug: w.slug,
    name: w.name,
    nameZh: w.nameZh,
    yieldKt: w.yieldKt,
    note: w.note,
    noteZh: w.noteZh,
    defaultMode: w.defaultMode,
  }));

  const locations = catalogMod.PLACE_CATALOG.map((p) => ({
    slug: p.slug,
    name: p.name,
    nameZh: p.nameZh,
    lat: p.lat,
    lng: p.lng,
    category: p.kind === 'site' ? 'historical_sites' : 'cities',
    note: p.note,
    noteZh: p.noteZh,
  }));

  const catalogOut = {
    source: 'https://nuclearsimulator.com',
    devices,
    locations,
  };

  await writeFile(
    resolve(DATA_DIR, 'catalog.json'),
    `${JSON.stringify(catalogOut, null, 2)}\n`,
    'utf8'
  );

  const cityCount = locations.filter((l) => l.category === 'cities').length;
  const histCount = locations.filter((l) => l.category === 'historical_sites').length;
  console.log(
    `Synced data/physics.json and data/catalog.json (${devices.length} devices, ${cityCount} cities, ${histCount} historical_sites).`
  );
}

main().catch((err) => {
  console.error('Failed to sync MCP data:', err);
  process.exit(1);
});
