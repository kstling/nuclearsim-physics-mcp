import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  filterReferenceLocations,
  findHistoricalDevice,
  loadReferenceCatalog,
} from '../src/model/catalog.js';

describe('reference catalog integrity & historical accuracy', () => {
  const catalog = loadReferenceCatalog();

  it('contains 12 historical devices and 36 reference locations (25 cities + 11 historical_sites)', () => {
    assert.equal(catalog.devices.length, 12);
    assert.equal(catalog.locations.length, 36);

    const cities = filterReferenceLocations(catalog, { category: 'cities' });
    const historical = filterReferenceLocations(catalog, {
      category: 'historical_sites',
    });
    assert.equal(cities.length, 25);
    assert.equal(historical.length, 11);
  });

  it('classifies Hiroshima and Nagasaki under historical_sites (never test_sites)', () => {
    const hiroshima = catalog.locations.find((l) => l.slug === 'hiroshima');
    const nagasaki = catalog.locations.find((l) => l.slug === 'nagasaki');
    assert.equal(hiroshima?.category, 'historical_sites');
    assert.equal(nagasaki?.category, 'historical_sites');
  });

  it('supports exact and fuzzy historical device lookup', () => {
    assert.equal(findHistoricalDevice(catalog, 'little-boy')?.yieldKt, 15);
    assert.equal(findHistoricalDevice(catalog, 'Tsar Bomba')?.slug, 'tsar-bomba');
    assert.equal(findHistoricalDevice(catalog, '沙皇')?.slug, 'tsar-bomba');
    assert.equal(findHistoricalDevice(catalog, 'nonexistent-device'), null);
  });
});
