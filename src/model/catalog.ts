import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type {
  HistoricalDevice,
  LocationCategory,
  ReferenceCatalog,
  ReferenceLocation,
} from './types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CATALOG_PATH = resolve(__dirname, '../../data/catalog.json');

let cachedCatalog: ReferenceCatalog | null = null;

export function loadReferenceCatalog(): ReferenceCatalog {
  if (!cachedCatalog) {
    cachedCatalog = JSON.parse(
      readFileSync(CATALOG_PATH, 'utf8')
    ) as ReferenceCatalog;
  }
  return cachedCatalog;
}

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/[\s_]+/g, '-');
}

export function findHistoricalDevice(
  catalog: ReferenceCatalog,
  query: string
): HistoricalDevice | null {
  const raw = query.trim().toLowerCase();
  const slugified = normalize(query);
  if (!raw) return null;

  const exact = catalog.devices.find(
    (d) =>
      d.slug === slugified ||
      d.name.toLowerCase() === raw ||
      d.nameZh.toLowerCase() === raw
  );
  if (exact) return exact;

  const matches = catalog.devices.filter(
    (d) =>
      d.slug.includes(slugified) ||
      d.name.toLowerCase().includes(raw) ||
      d.nameZh.toLowerCase().includes(raw) ||
      d.note.toLowerCase().includes(raw) ||
      d.noteZh.toLowerCase().includes(raw)
  );
  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];

  const candidates = matches.map((m) => `${m.slug} (${m.name})`).join(', ');
  throw new Error(
    `Ambiguous historical device "${query}". Matching devices: ${candidates}. Please specify an exact slug.`
  );
}

export function filterReferenceLocations(
  catalog: ReferenceCatalog,
  options: { query?: string; category?: 'all' | LocationCategory } = {}
): ReferenceLocation[] {
  const category = options.category ?? 'all';
  const raw = options.query?.trim().toLowerCase() ?? '';
  const slugified = raw ? normalize(raw) : '';

  return catalog.locations.filter((loc) => {
    if (category !== 'all' && loc.category !== category) {
      return false;
    }
    if (!raw) return true;
    return (
      loc.slug === slugified ||
      loc.slug.includes(slugified) ||
      loc.name.toLowerCase().includes(raw) ||
      loc.nameZh.toLowerCase().includes(raw) ||
      loc.note.toLowerCase().includes(raw) ||
      loc.noteZh.toLowerCase().includes(raw)
    );
  });
}
