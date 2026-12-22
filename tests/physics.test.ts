import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildFormattedMetric,
  computeYieldEquivalents,
  formatYield,
  loadPreparedPhysicsTable,
  lookupPhysics,
  matchDeviceByYield,
} from '../src/model/physics.js';
import { loadReferenceCatalog } from '../src/model/catalog.js';
import type { BurstMode } from '../src/model/types.js';

describe('standalone offline Glasstone & Dolan physics engine', () => {
  const prepared = loadPreparedPhysicsTable();
  const catalog = loadReferenceCatalog();

  it('returns exact table rows at sampled points across all 240 rows per mode', () => {
    for (const mode of ['airburst', 'surface'] as BurstMode[]) {
      const series = mode === 'surface' ? prepared.surface : prepared.airburst;
      assert.equal(series.length, 240);
      for (const sample of [series[0], series[60], series[120], series[239]]) {
        const res = lookupPhysics(prepared, mode, sample.yield);
        assert.equal(res.extrapolated, false);
        assert.ok(Math.abs(res.row.r5 - sample.r5) < 1e-6);
        assert.ok(Math.abs(res.row.r1 - sample.r1) < 1e-6);
        assert.ok(Math.abs(res.row.thermal - sample.thermal) < 1e-6);
        assert.equal(res.row.r20, sample.r20);
      }
    }
  });

  it('reproduces calibrated reference radii for flagship historical devices', () => {
    const lbAir = lookupPhysics(prepared, 'airburst', 15).row;
    assert.ok(lbAir.r5 > 1600 && lbAir.r5 < 1700, `Little Boy 5 psi=${lbAir.r5}`);
    assert.equal(lbAir.r20, null);

    const b83Air = lookupPhysics(prepared, 'airburst', 1200).row;
    assert.ok(b83Air.r5 > 7000 && b83Air.r5 < 7200, `B83 5 psi=${b83Air.r5}`);

    const tsarAir = lookupPhysics(prepared, 'airburst', 50_000).row;
    assert.ok(tsarAir.r5 > 20_000 && tsarAir.r5 < 26_000, `Tsar 5 psi=${tsarAir.r5}`);
    assert.ok(tsarAir.r20 !== null && tsarAir.r20 > 5000);
  });

  it('handles all 9 airburst r20 null/non-null transitions and isolated 1.4737 kt point consistently', () => {
    const air = prepared.airburst;
    let transitions = 0;
    for (let i = 1; i < air.length; i++) {
      if ((air[i].r20 === null) !== (air[i - 1].r20 === null)) {
        transitions++;
        const mid = Math.sqrt(air[i - 1].yield * air[i].yield);
        const res = lookupPhysics(prepared, 'airburst', mid);
        const nonNullEndpoint = air[i - 1].r20 ?? air[i].r20;
        assert.equal(
          res.row.r20,
          nonNullEndpoint,
          `Transition midpoint ${mid} kt should match single-endpoint fallback`
        );
      }
    }
    assert.equal(transitions, 9);

    const isolated = lookupPhysics(prepared, 'airburst', 1.4737).row;
    assert.ok(isolated.r20 !== null && isolated.r20 > 100);
  });

  it('preserves non-zero precision for minimum legal yield 0.001 kt and small areas', () => {
    assert.equal(formatYield(0.001), '0.001 kt');
    assert.equal(formatYield(0.1), '0.1 kt');

    const eq = computeYieldEquivalents(0.001);
    assert.equal(eq.yieldKt, 0.001);
    assert.ok(eq.hiroshimaRatio > 0, `Expected non-zero hiroshimaRatio, got ${eq.hiroshimaRatio}`);
    assert.ok(eq.energyTj > 0);

    const minRow = lookupPhysics(prepared, 'airburst', 0.001);
    assert.equal(minRow.extrapolated, true);
    const fireball = buildFormattedMetric(minRow.row.fireball, 'both', true);
    assert.ok(
      fireball.areaSqKm !== null && fireball.areaSqKm !== undefined && fireball.areaSqKm > 0,
      `Expected non-zero areaSqKm at 0.001 kt, got ${fireball.areaSqKm}`
    );
  });

  it('matches exact and nearest preset historical devices', () => {
    const exact = matchDeviceByYield(catalog.devices, 1200);
    assert.equal(exact.exact?.slug, 'b83');

    const custom = matchDeviceByYield(catalog.devices, 50);
    assert.equal(custom.exact, null);
    assert.ok(custom.nearest.slug === 'w76-1' || custom.nearest.slug === 'fat-man');
  });
});
