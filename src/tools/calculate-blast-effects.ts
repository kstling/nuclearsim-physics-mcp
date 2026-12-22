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
} from '../model/physics.js';
import { loadReferenceCatalog } from '../model/catalog.js';
import {
  buildVisualizationForYield,
  PHYSICS_DISCLAIMER,
  STANDARD_ATTRIBUTION,
} from '../model/links.js';
import type { BurstMode, UnitPreference } from '../model/types.js';

export const calculateBlastEffectsInputSchema = z.object({
  yield_kt: z
    .number()
    .finite()
    .min(MIN_SUPPORTED_YIELD_KT)
    .max(MAX_SUPPORTED_YIELD_KT)
    .describe(
      'Explosion yield in kilotons of TNT equivalent (calibrated table: 0.1 to 50,000 kt; scaling-law extrapolation supported from 0.001 to 500,000 kt).'
    ),
  burst_mode: z
    .enum(['airburst', 'surface'])
    .default('airburst')
    .describe(
      'Detonation mode: "airburst" (optimum height of burst for 5 psi range) or "surface" (ground level).'
    ),
  unit: z
    .enum(['metric', 'imperial', 'both'])
    .default('both')
    .describe('Preferred display unit system for formatted radii and areas.'),
});

export type CalculateBlastEffectsInput = z.infer<
  typeof calculateBlastEffectsInputSchema
>;

export function runCalculateBlastEffects(input: CalculateBlastEffectsInput) {
  const table = loadPreparedPhysicsTable();
  const catalog = loadReferenceCatalog();
  const mode: BurstMode = input.burst_mode ?? 'airburst';
  const unit: UnitPreference = input.unit ?? 'both';

  const lookup = lookupPhysics(table, mode, input.yield_kt);
  const { row, extrapolated, clamped, tableRangeKt } = lookup;
  const { exact, nearest } = matchDeviceByYield(catalog.devices, row.yield);
  const equivalents = computeYieldEquivalents(row.yield);

  const notes: string[] = [];
  if (row.r20 === null) {
    notes.push(
      'At optimum airburst altitude for this yield, ground-level peak overpressure does not reach the 20 psi threshold.'
    );
  }
  if (extrapolated) {
    notes.push(
      `Yield ${formatYield(row.yield)} lies outside the calibrated ${tableRangeKt[0]}–${tableRangeKt[1]} kt table; Glasstone & Dolan power-law scaling was applied.`
    );
  }

  const effects = {
    optimumHeightOfBurst: buildFormattedMetric(
      row.hob > 0 ? row.hob : null,
      unit,
      false
    ),
    fireballRadius: buildFormattedMetric(row.fireball, unit, true),
    heavyBlast20PsiRadius: buildFormattedMetric(row.r20, unit, true),
    moderateBlast5PsiRadius: buildFormattedMetric(row.r5, unit, true),
    lightBlast1PsiRadius: buildFormattedMetric(row.r1, unit, true),
    thermalRadiation3rdDegreeRadius: buildFormattedMetric(
      row.thermal,
      unit,
      true
    ),
    stabilizedCloudTopAltitude: buildFormattedMetric(row.cloudTop, unit, false),
  };

  const visualization = buildVisualizationForYield({
    exactDevice: exact,
    nearestDevice: nearest,
    mode,
  });

  const structured = {
    input: {
      yieldKt: row.yield,
      yieldFormatted: formatYield(row.yield),
      burstMode: mode,
      unit,
    },
    modelMetadata: {
      extrapolated,
      clamped,
      calibratedRangeKt: tableRangeKt,
      thermalThresholdCalPerCm2:
        mode === 'surface'
          ? table.meta.thermalThreshold.ground
          : table.meta.thermalThreshold.air,
      interpolationAccuracyNote:
        'Within [0.1, 50,000] kt, 240-point log-space interpolation error is < 1.1% vs. Glasstone & Dolan reference curve.',
    },
    energyEquivalents: equivalents,
    effects,
    nearestHistoricalDevice: {
      slug: nearest.slug,
      name: nearest.name,
      yieldKt: nearest.yieldKt,
      exactMatch: Boolean(exact),
    },
    notes,
    visualization,
    attribution: STANDARD_ATTRIBUTION,
    disclaimer: PHYSICS_DISCLAIMER,
  };

  const primaryUnit = unit === 'imperial' ? 'imperial' : 'metric';
  const r20Text =
    row.r20 !== null
      ? formatRadius(row.r20, primaryUnit)
      : 'N/A (below 20 psi at ground level)';
  const vizUrl =
    visualization.matchType === 'exact_preset'
      ? visualization.interactive3dGlobe
      : visualization.nearestPreset3dGlobe;

  const summary = [
    `Glasstone & Dolan Physics Result — ${formatYield(row.yield)} (${mode})`,
    `- Fireball radius: ${formatRadius(row.fireball, primaryUnit)}`,
    `- 20 psi heavy overpressure radius: ${r20Text}`,
    `- 5 psi moderate overpressure radius: ${formatRadius(row.r5, primaryUnit)}`,
    `- 1 psi light overpressure radius: ${formatRadius(row.r1, primaryUnit)}`,
    `- 3rd-degree thermal radiation radius: ${formatRadius(row.thermal, primaryUnit)}`,
    `- Stabilized cloud top altitude: ${formatRadius(row.cloudTop, primaryUnit)}`,
    `- Energy: ${equivalents.energyTj} TJ (${equivalents.hiroshimaRatio}x Little Boy 15 kt)`,
    `- 3D Globe (${visualization.matchType === 'exact_preset' ? 'exact preset' : `nearest preset: ${nearest.name}`}): ${vizUrl}`,
  ].join('\n');

  return {
    content: [{ type: 'text' as const, text: summary }],
    structuredContent: structured,
  };
}
