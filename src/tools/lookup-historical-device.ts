import { z } from 'zod';

import {
  buildFormattedMetric,
  computeYieldEquivalents,
  formatRadius,
  formatYield,
  loadPreparedPhysicsTable,
  lookupPhysics,
} from '../model/physics.js';
import { findHistoricalDevice, loadReferenceCatalog } from '../model/catalog.js';
import {
  buildDeviceReferenceUrl,
  buildVisualizationForYield,
  METHODOLOGY_URL,
  PHYSICS_DISCLAIMER,
  STANDARD_ATTRIBUTION,
  WEAPONS_INDEX_URL,
} from '../model/links.js';
import type { BurstMode } from '../model/types.js';

export const lookupHistoricalDeviceInputSchema = z.object({
  query: z
    .string()
    .optional()
    .describe(
      'Optional device slug or search term (e.g., "little-boy", "b83", "tsar-bomba", "Hiroshima"). Omit to list all 12 historical devices.'
    ),
  burst_mode: z
    .enum(['airburst', 'surface'])
    .optional()
    .describe('Optional detonation mode override (defaults to each device’s historical defaultMode).'),
});

export type LookupHistoricalDeviceInput = z.infer<
  typeof lookupHistoricalDeviceInputSchema
>;

export function runLookupHistoricalDevice(input: LookupHistoricalDeviceInput) {
  const catalog = loadReferenceCatalog();
  const table = loadPreparedPhysicsTable();

  if (!input.query || !input.query.trim()) {
    const list = catalog.devices.map((d) => ({
      slug: d.slug,
      name: d.name,
      nameZh: d.nameZh,
      yieldKt: d.yieldKt,
      yieldFormatted: formatYield(d.yieldKt),
      defaultMode: d.defaultMode,
      note: d.note,
      noteZh: d.noteZh,
      referencePage: buildDeviceReferenceUrl(d.slug),
    }));

    const text = [
      `Historical Nuclear Devices Catalog (${list.length} reference devices):`,
      ...list.map(
        (d) =>
          `- ${d.name} [${d.slug}]: ${d.yieldFormatted} (${d.defaultMode}) — ${d.note} | ${d.referencePage}`
      ),
    ].join('\n');

    return {
      content: [{ type: 'text' as const, text }],
      structuredContent: {
        count: list.length,
        devices: list,
        visualization: {
          weaponsIndex: WEAPONS_INDEX_URL,
          methodology: METHODOLOGY_URL,
        },
        attribution: STANDARD_ATTRIBUTION,
        disclaimer: PHYSICS_DISCLAIMER,
      },
    };
  }

  const device = findHistoricalDevice(catalog, input.query);
  if (!device) {
    const available = catalog.devices.map((d) => d.slug).join(', ');
    throw new Error(
      `No historical device matched "${input.query}". Available slugs: ${available}`
    );
  }

  const mode: BurstMode = input.burst_mode ?? device.defaultMode;
  const lookup = lookupPhysics(table, mode, device.yieldKt);
  const { row } = lookup;
  const equivalents = computeYieldEquivalents(device.yieldKt);
  const visualization = buildVisualizationForYield({
    exactDevice: device,
    nearestDevice: device,
    mode,
  });

  const structured = {
    device: {
      slug: device.slug,
      name: device.name,
      nameZh: device.nameZh,
      yieldKt: device.yieldKt,
      yieldFormatted: formatYield(device.yieldKt),
      defaultMode: device.defaultMode,
      evaluatedMode: mode,
      note: device.note,
      noteZh: device.noteZh,
    },
    energyEquivalents: equivalents,
    effects: {
      optimumHeightOfBurst: buildFormattedMetric(
        row.hob > 0 ? row.hob : null,
        'both',
        false
      ),
      fireballRadius: buildFormattedMetric(row.fireball, 'both', true),
      heavyBlast20PsiRadius: buildFormattedMetric(row.r20, 'both', true),
      moderateBlast5PsiRadius: buildFormattedMetric(row.r5, 'both', true),
      lightBlast1PsiRadius: buildFormattedMetric(row.r1, 'both', true),
      thermalRadiation3rdDegreeRadius: buildFormattedMetric(
        row.thermal,
        'both',
        true
      ),
      stabilizedCloudTopAltitude: buildFormattedMetric(
        row.cloudTop,
        'both',
        false
      ),
    },
    visualization,
    attribution: STANDARD_ATTRIBUTION,
    disclaimer: PHYSICS_DISCLAIMER,
  };

  const vizUrl =
    visualization.matchType === 'exact_preset'
      ? visualization.interactive3dGlobe
      : visualization.nearestPreset3dGlobe;

  const text = [
    `${device.name} (${formatYield(device.yieldKt)}, ${mode}) — ${device.note}`,
    `- Fireball: ${formatRadius(row.fireball, 'metric')} | 5 psi: ${formatRadius(row.r5, 'metric')} | 1 psi: ${formatRadius(row.r1, 'metric')} | Thermal (3rd-deg): ${formatRadius(row.thermal, 'metric')}`,
    `- Reference page: ${buildDeviceReferenceUrl(device.slug)}`,
    `- 3D Globe preview: ${vizUrl}`,
  ].join('\n');

  return {
    content: [{ type: 'text' as const, text }],
    structuredContent: structured,
  };
}
