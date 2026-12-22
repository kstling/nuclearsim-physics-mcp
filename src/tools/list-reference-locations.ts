import { z } from 'zod';

import {
  filterReferenceLocations,
  findHistoricalDevice,
  loadReferenceCatalog,
} from '../model/catalog.js';
import {
  buildLocationReferenceUrl,
  buildSimulatorPreviewUrl,
  CITIES_INDEX_URL,
  METHODOLOGY_URL,
  PHYSICS_DISCLAIMER,
  STANDARD_ATTRIBUTION,
} from '../model/links.js';

export const listReferenceLocationsInputSchema = z.object({
  query: z
    .string()
    .optional()
    .describe(
      'Optional filter by location slug, English/Chinese name, or country/note (e.g., "tokyo", "hiroshima", "bikini", "Japan").'
    ),
  category: z
    .enum(['all', 'cities', 'historical_sites'])
    .default('all')
    .describe(
      'Filter between 25 global reference cities ("cities"), 11 historical nuclear sites including Hiroshima, Nagasaki, and test sites ("historical_sites"), or "all".'
    ),
  device_slug: z
    .string()
    .optional()
    .describe(
      'Optional historical device slug to include pre-configured 3D globe preview URLs for each location.'
    ),
});

export type ListReferenceLocationsInput = z.infer<
  typeof listReferenceLocationsInputSchema
>;

export function runListReferenceLocations(input: ListReferenceLocationsInput) {
  const catalog = loadReferenceCatalog();
  const category = input.category ?? 'all';

  let deviceSlug: string | undefined;
  let deviceMode: 'airburst' | 'surface' | undefined;
  if (input.device_slug) {
    const device = findHistoricalDevice(catalog, input.device_slug);
    if (!device) {
      const available = catalog.devices.map((d) => d.slug).join(', ');
      throw new Error(
        `Unknown historical device "${input.device_slug}". Available slugs: ${available}`
      );
    }
    deviceSlug = device.slug;
    deviceMode = device.defaultMode;
  }

  const matched = filterReferenceLocations(catalog, {
    query: input.query,
    category,
  });

  const items = matched.map((loc) => ({
    slug: loc.slug,
    name: loc.name,
    nameZh: loc.nameZh,
    category: loc.category,
    coordinates: { lat: loc.lat, lng: loc.lng },
    note: loc.note,
    noteZh: loc.noteZh,
    referencePage: buildLocationReferenceUrl(loc.slug),
    interactive3dGlobe: buildSimulatorPreviewUrl({
      citySlug: loc.slug,
      weaponSlug: deviceSlug,
      mode: deviceMode,
    }),
  }));

  const citiesCount = items.filter((i) => i.category === 'cities').length;
  const historicalCount = items.filter(
    (i) => i.category === 'historical_sites'
  ).length;

  const textLines = [
    `Reference Locations (${items.length} matched: ${citiesCount} cities, ${historicalCount} historical_sites)`,
    ...items
      .slice(0, 20)
      .map(
        (loc) =>
          `- ${loc.name} [${loc.slug}] (${loc.category}, ${loc.note}) — ${loc.referencePage}`
      ),
    ...(items.length > 20
      ? [`...and ${items.length - 20} more. Full index: ${CITIES_INDEX_URL}`]
      : [`Full location directory: ${CITIES_INDEX_URL}`]),
  ];

  return {
    content: [{ type: 'text' as const, text: textLines.join('\n') }],
    structuredContent: {
      count: items.length,
      summary: {
        cities: citiesCount,
        historical_sites: historicalCount,
      },
      locations: items,
      visualization: {
        locationsIndex: CITIES_INDEX_URL,
        methodology: METHODOLOGY_URL,
      },
      attribution: STANDARD_ATTRIBUTION,
      disclaimer: PHYSICS_DISCLAIMER,
    },
  };
}
