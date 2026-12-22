import type {
  AttributionBlock,
  BurstMode,
  HistoricalDevice,
  VisualizationBlock,
} from './types.js';

export const SITE_ORIGIN = 'https://nuclearsimulator.com';
export const METHODOLOGY_URL = `${SITE_ORIGIN}/about`;
export const WEAPONS_INDEX_URL = `${SITE_ORIGIN}/weapons`;
export const CITIES_INDEX_URL = `${SITE_ORIGIN}/cities`;
export const MCP_GUIDE_URL = `${SITE_ORIGIN}/mcp`;

export const PHYSICS_DISCLAIMER =
  'Educational, historical, and scientific physics reference only. Real-world physical effects vary significantly with terrain, weather, altitude, and structural shielding.';

export const STANDARD_ATTRIBUTION: AttributionBlock = {
  source: 'NuclearSimulator.com',
  url: SITE_ORIGIN,
  physicsModel:
    'Glasstone & Dolan (1977) — Brode overpressure + Soviet thermal (calibrated to NUKEMAP 2.76)',
};

export function buildDeviceReferenceUrl(slug: string): string {
  return `${SITE_ORIGIN}/weapons/${slug}`;
}

export function buildLocationReferenceUrl(slug: string): string {
  return `${SITE_ORIGIN}/cities/${slug}`;
}

/**
 * Builds clean root-path 3D globe preview URLs (never /simulator 301, never s=1, never utm_*).
 */
export function buildSimulatorPreviewUrl(params: {
  weaponSlug?: string;
  mode?: BurstMode;
  citySlug?: string;
}): string {
  const url = new URL(`${SITE_ORIGIN}/`);
  if (params.weaponSlug) url.searchParams.set('weapon', params.weaponSlug);
  if (params.mode) url.searchParams.set('mode', params.mode);
  if (params.citySlug) url.searchParams.set('city', params.citySlug);
  return url.toString();
}

export function buildVisualizationForYield(params: {
  exactDevice: HistoricalDevice | null;
  nearestDevice: HistoricalDevice;
  mode: BurstMode;
  citySlug?: string;
}): VisualizationBlock {
  if (params.exactDevice) {
    return {
      matchType: 'exact_preset',
      interactive3dGlobe: buildSimulatorPreviewUrl({
        weaponSlug: params.exactDevice.slug,
        mode: params.mode,
        citySlug: params.citySlug,
      }),
      referencePage: buildDeviceReferenceUrl(params.exactDevice.slug),
      methodology: METHODOLOGY_URL,
    };
  }

  return {
    matchType: 'nearest_preset_reference',
    nearestPresetSlug: params.nearestDevice.slug,
    nearestPresetName: params.nearestDevice.name,
    nearestPresetYieldKt: params.nearestDevice.yieldKt,
    nearestPreset3dGlobe: buildSimulatorPreviewUrl({
      weaponSlug: params.nearestDevice.slug,
      mode: params.mode,
      citySlug: params.citySlug,
    }),
    referencePage: buildDeviceReferenceUrl(params.nearestDevice.slug),
    methodology: METHODOLOGY_URL,
    note: 'Links to the nearest preset device for free 3D globe preview; arbitrary custom yield visualization on web requires Pro.',
  };
}
