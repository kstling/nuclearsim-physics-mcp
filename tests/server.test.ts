import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { runCalculateBlastEffects } from '../src/tools/calculate-blast-effects.js';
import { runCompareYields } from '../src/tools/compare-yields.js';
import { runLookupHistoricalDevice } from '../src/tools/lookup-historical-device.js';
import { runListReferenceLocations } from '../src/tools/list-reference-locations.js';

describe('MCP tool outputs, deep-link hygiene, and nonlinear scaling', () => {
  it('distinguishes exact preset links vs nearest preset links for custom yields', () => {
    const exact = runCalculateBlastEffects({
      yield_kt: 1200,
      burst_mode: 'airburst',
      unit: 'both',
    });
    assert.equal(exact.structuredContent.visualization.matchType, 'exact_preset');
    assert.equal(
      exact.structuredContent.visualization.interactive3dGlobe,
      'https://nuclearsimulator.com/?weapon=b83&mode=airburst'
    );

    const custom = runCalculateBlastEffects({
      yield_kt: 50,
      burst_mode: 'airburst',
      unit: 'metric',
    });
    assert.equal(
      custom.structuredContent.visualization.matchType,
      'nearest_preset_reference'
    );
    assert.ok('nearestPreset3dGlobe' in custom.structuredContent.visualization);
    assert.ok(
      custom.structuredContent.visualization.note.includes('Pro'),
      'Custom yield visualization should note Pro requirement for web custom yields'
    );
  });

  it('demonstrates cube-root blast scaling in compare_yields in both forward and reverse order', () => {
    const res = runCompareYields({
      items: [{ device_slug: 'little-boy' }, { device_slug: 'tsar-bomba' }],
      burst_mode: 'airburst',
      unit: 'metric',
    });
    const tsar = res.structuredContent.items[1];
    assert.ok(tsar.ratiosVsBaseline.yieldRatio > 3300);
    assert.ok(
      tsar.ratiosVsBaseline.r5BlastRadiusRatio > 10 &&
        tsar.ratiosVsBaseline.r5BlastRadiusRatio < 20,
      `Expected ~15x cube-root scaling, got ${tsar.ratiosVsBaseline.r5BlastRadiusRatio}`
    );

    const rev = runCompareYields({
      items: [{ device_slug: 'tsar-bomba' }, { device_slug: 'little-boy' }],
      burst_mode: 'airburst',
      unit: 'metric',
    });
    const lb = rev.structuredContent.items[1];
    assert.equal(lb.ratiosVsBaseline.yieldRatio, 0.0003);
    assert.ok(lb.ratiosVsBaseline.r5BlastRadiusRatio > 0);
    assert.ok(!rev.content[0].text.includes('yield = 0x'));
  });

  it('preserves non-zero formatting and areaSqKm at minimum yield 0.001 kt', () => {
    const min = runCalculateBlastEffects({
      yield_kt: 0.001,
      burst_mode: 'airburst',
      unit: 'both',
    });
    assert.equal(min.structuredContent.input.yieldFormatted, '0.001 kt');
    assert.ok(min.structuredContent.energyEquivalents.hiroshimaRatio > 0);
    assert.ok((min.structuredContent.effects.fireballRadius.areaSqKm ?? 0) > 0);
    assert.ok(!min.content[0].text.includes('0.00 kt'));
    assert.ok(!min.content[0].text.includes('0x Little Boy'));
  });

  it('lists all 12 devices when query is omitted and resolves single device', () => {
    const all = runLookupHistoricalDevice({});
    assert.equal(all.structuredContent.count, 12);

    const single = runLookupHistoricalDevice({ query: 'little-boy' });
    assert.equal(single.structuredContent.device.slug, 'little-boy');
    assert.equal(
      single.structuredContent.visualization.referencePage,
      'https://nuclearsimulator.com/weapons/little-boy'
    );
  });

  it('lists reference locations without casualty data and generates clean URLs', () => {
    const res = runListReferenceLocations({
      query: 'tokyo',
      category: 'all',
      device_slug: 'b83',
    });
    assert.equal(res.structuredContent.count, 1);
    const tokyo = res.structuredContent.locations[0];
    assert.equal(tokyo.referencePage, 'https://nuclearsimulator.com/cities/tokyo');
    assert.equal(
      tokyo.interactive3dGlobe,
      'https://nuclearsimulator.com/?weapon=b83&mode=airburst&city=tokyo'
    );
    assert.equal('deaths' in tokyo, false);
    assert.equal('estimatedFatalities' in tokyo, false);
  });
});
