import { z } from 'zod';

import {
  buildFormattedMetric,
  computeYieldEquivalents,
  formatRadius,
  formatYield,
  loadPreparedPhysicsTable,
  lookupPhysics,
  matchDeviceByYield,
  MAX_SUPPORTED_YIELD_KT,
  MIN_SUPPORTED_YIELD_KT,
  roundSmart,
} from '../model/physics.js';
import { findHistoricalDevice, loadReferenceCatalog } from '../model/catalog.js';
import {
  buildDeviceReferenceUrl,
  METHODOLOGY_URL,
  PHYSICS_DISCLAIMER,
  STANDARD_ATTRIBUTION,
  WEAPONS_INDEX_URL,
} from '../model/links.js';
import type { BurstMode } from '../model/types.js';

const yieldCompareItemSchema = z
  .object({
    yield_kt: z
      .number()
      .finite()
      .min(MIN_SUPPORTED_YIELD_KT)
      .max(MAX_SUPPORTED_YIELD_KT)
      .describe('Custom yield in kilotons.'),
    label: z
      .string()
      .min(1)
      .max(80)
      .optional()
      .describe('Optional display label.'),
  })
  .strict();

const deviceCompareItemSchema = z
  .object({
    device_slug: z
      .string()
      .min(1)
      .describe(
        'Historical device slug or name (e.g., "little-boy", "b83", "tsar-bomba").'
      ),
    label: z
      .string()
      .min(1)
      .max(80)
      .optional()
      .describe('Optional display label.'),
  })
  .strict();

const compareItemSchema = z.union([
  yieldCompareItemSchema,
  deviceCompareItemSchema,
]);

export const compareYieldsInputSchema = z.object({
  items: z
    .array(compareItemSchema)
    .min(2)
    .max(4)
    .describe('2 to 4 yields or historical devices to compare side by side.'),
  burst_mode: z
    .enum(['airburst', 'surface'])
    .default('airburst')
    .describe('Detonation mode applied to all compared items.'),
  unit: z
    .enum(['metric', 'imperial'])
    .default('metric')
    .describe('Display unit system for formatted radii and areas.'),
});

export type CompareYieldsInput = z.infer<typeof compareYieldsInputSchema>;

export function runCompareYields(input: CompareYieldsInput) {
  const table = loadPreparedPhysicsTable();
  const catalog = loadReferenceCatalog();
  const mode: BurstMode = input.burst_mode ?? 'airburst';
  const unit = input.unit ?? 'metric';

  const resolved = input.items.map((item) => {
    if ('device_slug' in item) {
      const device = findHistoricalDevice(catalog, item.device_slug);
      if (!device) {
        const available = catalog.devices.map((d) => d.slug).join(', ');
        throw new Error(
          `Unknown historical device "${item.device_slug}". Available slugs: ${available}`
        );
      }
      const lookup = lookupPhysics(table, mode, device.yieldKt);
      return {
        label: item.label ?? device.name,
        deviceSlug: device.slug,
        referencePage: buildDeviceReferenceUrl(device.slug),
        lookup,
      };
    }

    const yieldKt = item.yield_kt;
    const lookup = lookupPhysics(table, mode, yieldKt);
    const { exact } = matchDeviceByYield(catalog.devices, lookup.row.yield);
    return {
      label: item.label ?? (exact ? exact.name : formatYield(lookup.row.yield)),
      deviceSlug: exact?.slug ?? null,
      referencePage: exact ? buildDeviceReferenceUrl(exact.slug) : WEAPONS_INDEX_URL,
      lookup,
    };
  });

  const baseline = resolved[0].lookup.row;
  const baselineArea5 = Math.PI * (baseline.r5 / 1000) ** 2;

  const comparisons = resolved.map((entry, index) => {
    const row = entry.lookup.row;
    const area5 = Math.PI * (row.r5 / 1000) ** 2;
    return {
      index,
      label: entry.label,
      deviceSlug: entry.deviceSlug,
      yieldKt: row.yield,
      yieldFormatted: formatYield(row.yield),
      extrapolated: entry.lookup.extrapolated,
      energyEquivalents: computeYieldEquivalents(row.yield),
      effects: {
        fireballRadius: buildFormattedMetric(row.fireball, unit, true),
        heavyBlast20PsiRadius: buildFormattedMetric(row.r20, unit, true),
        moderateBlast5PsiRadius: buildFormattedMetric(row.r5, unit, true),
        lightBlast1PsiRadius: buildFormattedMetric(row.r1, unit, true),
        thermalRadiation3rdDegreeRadius: buildFormattedMetric(row.thermal, unit, true),
        stabilizedCloudTopAltitude: buildFormattedMetric(row.cloudTop, unit, false),
      },
      ratiosVsBaseline: {
        yieldRatio: roundSmart(row.yield / baseline.yield, 3, 4),
        r5BlastRadiusRatio: roundSmart(row.r5 / baseline.r5, 3, 4),
        r5AreaRatio: roundSmart(area5 / baselineArea5, 3, 4),
        thermalRadiusRatio: roundSmart(row.thermal / baseline.thermal, 3, 4),
        fireballRadiusRatio: roundSmart(row.fireball / baseline.fireball, 3, 4),
      },
      referencePage: entry.referencePage,
    };
  });

  const structured = {
    burstMode: mode,
    unit,
    baselineLabel: comparisons[0].label,
    scalingLawNote:
      'Overpressure radii scale roughly with the cube root of yield (Y^(1/3)), circular footprint area scales with Y^(2/3), fireball radius scales near Y^(0.39), and thermal radiation radius scales near Y^(0.41).',
    items: comparisons,
    visualization: {
      weaponsComparisonIndex: WEAPONS_INDEX_URL,
      methodology: METHODOLOGY_URL,
    },
    attribution: STANDARD_ATTRIBUTION,
    disclaimer: PHYSICS_DISCLAIMER,
  };

  const lines = [
    `Yield Scaling Comparison (${mode}, baseline: ${comparisons[0].label} = ${comparisons[0].yieldFormatted})`,
    ...comparisons.map((c) => {
      const r5 = formatRadius(c.effects.moderateBlast5PsiRadius.meters, unit);
      const th = formatRadius(c.effects.thermalRadiation3rdDegreeRadius.meters, unit);
      return `- ${c.label} (${c.yieldFormatted}): 5 psi = ${r5} (${c.ratiosVsBaseline.r5BlastRadiusRatio}x), thermal = ${th} (${c.ratiosVsBaseline.thermalRadiusRatio}x), yield = ${c.ratiosVsBaseline.yieldRatio}x`;
    }),
    `Compare all 12 historical yields: ${WEAPONS_INDEX_URL}`,
  ];

  return {
    content: [{ type: 'text' as const, text: lines.join('\n') }],
    structuredContent: structured,
  };
}
