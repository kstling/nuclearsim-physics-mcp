import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type {
  BurstMode,
  FormattedDistanceMetric,
  HistoricalDevice,
  PhysicsRow,
  PhysicsTable,
  PreparedPhysicsTable,
  UnitPreference,
  YieldEquivalents,
} from './types.js';

export const MIN_SUPPORTED_YIELD_KT = 0.001;
export const MAX_SUPPORTED_YIELD_KT = 500_000;

const SQ_METERS_PER_SQ_MILE = 2_589_988.110336;
const METERS_PER_MILE = 1609.344;
const METERS_PER_FOOT = 0.3048;

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_PATH = resolve(__dirname, '../../data/physics.json');

let cachedTable: PreparedPhysicsTable | null = null;

export function preparePhysicsTable(table: PhysicsTable): PreparedPhysicsTable {
  const sortMode = (mode: BurstMode) =>
    table.rows
      .filter((r) => r.mode === mode)
      .slice()
      .sort((a, b) => a.yield - b.yield);

  return {
    meta: table.meta,
    airburst: sortMode('airburst'),
    surface: sortMode('surface'),
  };
}

export function loadPreparedPhysicsTable(): PreparedPhysicsTable {
  if (!cachedTable) {
    const raw = JSON.parse(readFileSync(DATA_PATH, 'utf8')) as PhysicsTable;
    cachedTable = preparePhysicsTable(raw);
  }
  return cachedTable;
}

const numOr = (v: number | null | undefined, fallback: number): number =>
  v === null || v === undefined ? fallback : v;

export interface LookupResult {
  row: PhysicsRow;
  extrapolated: boolean;
  clamped: boolean;
  tableRangeKt: [number, number];
}

/**
 * Matches tanstank/src/modules/nuke/model/physics.ts lookup() behavior exactly:
 * - Clamps input yield into [0.001, 500000] kt
 * - Uses log-space linear interpolation inside the 240-point Glasstone-Dolan table
 * - Preserves single-endpoint fallback for nullable airburst r20 for strict parity
 * - Applies Glasstone & Dolan power-law scaling outside [0.1, 50000] kt
 */
export function lookupPhysics(
  prepared: PreparedPhysicsTable,
  mode: BurstMode,
  yieldKt: number
): LookupResult {
  const series = mode === 'surface' ? prepared.surface : prepared.airburst;
  const minYield = series[0].yield;
  const maxYield = series[series.length - 1].yield;
  const rawYield = Number.isFinite(yieldKt) ? yieldKt : minYield;
  const clampedYield = Math.min(
    Math.max(rawYield, MIN_SUPPORTED_YIELD_KT),
    MAX_SUPPORTED_YIELD_KT
  );
  const clamped = clampedYield !== rawYield;
  const tableRangeKt: [number, number] = [minYield, maxYield];

  if (clampedYield < minYield || clampedYield > maxYield) {
    const isLow = clampedYield < minYield;
    const ref = isLow ? series[0] : series[series.length - 1];
    const ratio = clampedYield / ref.yield;
    const cubeScale = Math.pow(ratio, 1 / 3);
    return {
      row: {
        yield: clampedYield,
        mode,
        hob: mode === 'surface' ? 0 : ref.hob * cubeScale,
        fireball: ref.fireball * Math.pow(ratio, 0.39),
        r20: ref.r20 !== null ? ref.r20 * cubeScale : null,
        r5: ref.r5 * cubeScale,
        r1: ref.r1 * cubeScale,
        thermal: ref.thermal * Math.pow(ratio, 0.41),
        cloudTop: ref.cloudTop * Math.pow(ratio, isLow ? 0.25 : 0.18),
      },
      extrapolated: true,
      clamped,
      tableRangeKt,
    };
  }

  let i = series.findIndex((r) => r.yield >= clampedYield);
  if (i <= 0) i = 1;

  const a = series[i - 1];
  const b = series[i];
  const denom = Math.log(b.yield) - Math.log(a.yield);
  const t =
    denom === 0 ? 0 : (Math.log(clampedYield) - Math.log(a.yield)) / denom;

  const mix = (
    key: 'hob' | 'fireball' | 'r20' | 'r5' | 'r1' | 'thermal' | 'cloudTop'
  ): number => {
    const av = a[key];
    const bv = b[key];
    if (av === null && bv === null) return 0;
    if (av === null) return numOr(bv, 0);
    if (bv === null) return numOr(av, 0);
    return av + t * (bv - av);
  };

  const r20Raw = mix('r20');
  return {
    row: {
      yield: clampedYield,
      mode,
      hob: mix('hob'),
      fireball: mix('fireball'),
      r20: r20Raw > 0 ? r20Raw : null,
      r5: mix('r5'),
      r1: mix('r1'),
      thermal: mix('thermal'),
      cloudTop: mix('cloudTop'),
    },
    extrapolated: false,
    clamped,
    tableRangeKt,
  };
}

export function matchDeviceByYield(
  devices: readonly HistoricalDevice[],
  yieldKt: number
): { exact: HistoricalDevice | null; nearest: HistoricalDevice } {
  const exact =
    devices.find(
      (d) => Math.abs(d.yieldKt - yieldKt) <= Math.max(1e-3, d.yieldKt * 1e-4)
    ) ?? null;

  let nearest = devices[0];
  let bestDist = Infinity;
  const targetLog = Math.log(Math.max(0.001, yieldKt));
  for (const d of devices) {
    const dist = Math.abs(Math.log(d.yieldKt) - targetLog);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = d;
    }
  }
  return { exact, nearest };
}

export function computeYieldEquivalents(yieldKt: number): YieldEquivalents {
  const safeKt = Number.isFinite(yieldKt) && yieldKt > 0 ? yieldKt : 0;
  return {
    yieldKt: roundSmart(safeKt, 4, 6),
    yieldMt: roundSmart(safeKt / 1000, 6, 6),
    tonsTnt: roundSmart(safeKt * 1000, 3, 6),
    hiroshimaRatio: roundSmart(safeKt / 15, 3, 4),
    energyTj: roundSmart(safeKt * 4.184, 3, 4),
  };
}

export function formatRadius(
  meters: number | null | undefined,
  unit: 'metric' | 'imperial'
): string | null {
  if (
    meters === null ||
    meters === undefined ||
    !Number.isFinite(meters) ||
    meters <= 0
  ) {
    return null;
  }
  if (unit === 'imperial') {
    const miles = meters / METERS_PER_MILE;
    if (miles >= 0.25) {
      return `${miles >= 100 ? Math.round(miles) : miles.toFixed(miles >= 10 ? 1 : 2)} mi`;
    }
    const feet = meters / METERS_PER_FOOT;
    return `${Math.round(feet).toLocaleString('en-US')} ft`;
  }
  if (meters >= 1000) {
    const km = meters / 1000;
    return `${km >= 100 ? Math.round(km) : km.toFixed(km >= 10 ? 1 : 2)} km`;
  }
  return `${Math.round(meters).toLocaleString('en-US')} m`;
}

export function formatArea(
  meters: number | null | undefined,
  unit: 'metric' | 'imperial'
): string | null {
  if (
    meters === null ||
    meters === undefined ||
    !Number.isFinite(meters) ||
    meters <= 0
  ) {
    return null;
  }
  if (unit === 'imperial') {
    const sqMi = (Math.PI * meters * meters) / SQ_METERS_PER_SQ_MILE;
    if (sqMi < 0.01) return '<0.01 mi²';
    return `${sqMi >= 100 ? Math.round(sqMi).toLocaleString('en-US') : sqMi.toFixed(sqMi >= 10 ? 1 : 2)} mi²`;
  }
  const sqKm = Math.PI * (meters / 1000) ** 2;
  if (sqKm < 0.01) return '<0.01 km²';
  return `${sqKm >= 100 ? Math.round(sqKm).toLocaleString('en-US') : sqKm.toFixed(sqKm >= 10 ? 1 : 2)} km²`;
}

export function formatYield(yieldKt: number): string {
  if (!Number.isFinite(yieldKt) || yieldKt <= 0) return '—';
  if (yieldKt >= 1000) {
    const mt = yieldKt / 1000;
    if (Number.isInteger(mt)) return `${mt} Mt`;
    return `${mt < 10 ? mt.toFixed(2) : mt.toFixed(1)} Mt`;
  }
  if (yieldKt < 0.01) return `${Number(yieldKt.toPrecision(3))} kt`;
  if (yieldKt < 1) return `${Number(yieldKt.toFixed(3))} kt`;
  return `${Number.isInteger(yieldKt) ? yieldKt : yieldKt.toFixed(1)} kt`;
}

export function buildFormattedMetric(
  meters: number | null,
  unit: UnitPreference,
  includeArea: boolean
): FormattedDistanceMetric {
  if (meters === null || !Number.isFinite(meters) || meters <= 0) {
    return includeArea
      ? {
          meters: null,
          ...(unit !== 'imperial' ? { metric: null, areaMetric: null } : {}),
          ...(unit !== 'metric' ? { imperial: null, areaImperial: null } : {}),
          areaSqKm: null,
        }
      : {
          meters: null,
          ...(unit !== 'imperial' ? { metric: null } : {}),
          ...(unit !== 'metric' ? { imperial: null } : {}),
        };
  }

  const roundedMeters = roundTo(meters, 1);
  const out: FormattedDistanceMetric = { meters: roundedMeters };
  if (unit === 'metric' || unit === 'both') {
    out.metric = formatRadius(roundedMeters, 'metric');
  }
  if (unit === 'imperial' || unit === 'both') {
    out.imperial = formatRadius(roundedMeters, 'imperial');
  }
  if (includeArea) {
    out.areaSqKm = roundSmart(Math.PI * (roundedMeters / 1000) ** 2, 2, 4);
    if (unit === 'metric' || unit === 'both') {
      out.areaMetric = formatArea(roundedMeters, 'metric');
    }
    if (unit === 'imperial' || unit === 'both') {
      out.areaImperial = formatArea(roundedMeters, 'imperial');
    }
  }
  return out;
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function roundSmart(
  value: number,
  normalDecimals = 3,
  sigFigs = 4
): number {
  if (!Number.isFinite(value) || value === 0) return 0;
  if (Math.abs(value) >= 1) return roundTo(value, normalDecimals);
  return Number(value.toPrecision(sigFigs));
}
