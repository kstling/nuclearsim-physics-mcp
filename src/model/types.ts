export type BurstMode = 'airburst' | 'surface';
export type UnitPreference = 'metric' | 'imperial' | 'both';
export type LocationCategory = 'cities' | 'historical_sites';

export interface PhysicsRow {
  yield: number;
  mode: BurstMode;
  hob: number;
  fireball: number;
  r20: number | null;
  r5: number;
  r1: number;
  thermal: number;
  cloudTop: number;
}

export interface PhysicsTable {
  meta: {
    source: string;
    calibration: string;
    generated?: string;
    yieldRange: [number, number];
    samples: number;
    units: { distance: string; yield: string };
    thermalThreshold: { air: number; ground: number; unit: string };
  };
  rows: PhysicsRow[];
}

export interface PreparedPhysicsTable {
  meta: PhysicsTable['meta'];
  airburst: PhysicsRow[];
  surface: PhysicsRow[];
}

export interface HistoricalDevice {
  slug: string;
  name: string;
  nameZh: string;
  yieldKt: number;
  note: string;
  noteZh: string;
  defaultMode: BurstMode;
}

export interface ReferenceLocation {
  slug: string;
  name: string;
  nameZh: string;
  lat: number;
  lng: number;
  category: LocationCategory;
  note: string;
  noteZh: string;
}

export interface ReferenceCatalog {
  source: string;
  devices: HistoricalDevice[];
  locations: ReferenceLocation[];
}

export interface FormattedDistanceMetric {
  meters: number | null;
  metric?: string | null;
  imperial?: string | null;
  areaSqKm?: number | null;
  areaMetric?: string | null;
  areaImperial?: string | null;
}

export interface YieldEquivalents {
  yieldKt: number;
  yieldMt: number;
  tonsTnt: number;
  hiroshimaRatio: number;
  energyTj: number;
}

export interface AttributionBlock {
  source: string;
  url: string;
  physicsModel: string;
}

export interface ExactPresetVisualization {
  matchType: 'exact_preset';
  interactive3dGlobe: string;
  referencePage: string;
  methodology: string;
}

export interface NearestPresetVisualization {
  matchType: 'nearest_preset_reference';
  nearestPresetSlug: string;
  nearestPresetName: string;
  nearestPresetYieldKt: number;
  nearestPreset3dGlobe: string;
  referencePage: string;
  methodology: string;
  note: string;
}

export type VisualizationBlock =
  | ExactPresetVisualization
  | NearestPresetVisualization;
