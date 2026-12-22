import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { loadPreparedPhysicsTable, lookupPhysics } from '../src/model/physics.js';
import { loadReferenceCatalog } from '../src/model/catalog.js';
import type { BurstMode, PhysicsTable } from '../src/model/types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SITE_PHYSICS_MOD = resolve(
  __dirname,
  '../../tanstank/src/modules/nuke/model/physics.ts'
);
const RAW_TABLE_PATH = resolve(__dirname, '../data/physics.json');

describe('cross-repo physics parity with ../tanstank/src/modules/nuke/model/physics.ts', async () => {
  if (!existsSync(SITE_PHYSICS_MOD)) {
    it('skipped (sibling ../tanstank repository not present)', () => {
      assert.ok(true);
    });
    return;
  }

  const siteMod = await import(pathToFileURL(SITE_PHYSICS_MOD).href);
  const rawTable = JSON.parse(readFileSync(RAW_TABLE_PATH, 'utf8')) as PhysicsTable;
  const prepared = loadPreparedPhysicsTable();
  const catalog = loadReferenceCatalog();

  function assertRowEqual(
    actual: ReturnType<typeof lookupPhysics>['row'],
    expected: ReturnType<typeof lookupPhysics>['row'],
    label: string
  ) {
    assert.equal(actual.mode, expected.mode, `${label}: mode`);
    assert.equal(actual.yield, expected.yield, `${label}: yield`);
    for (const key of [
      'hob',
      'fireball',
      'r5',
      'r1',
      'thermal',
      'cloudTop',
    ] as const) {
      assert.ok(
        Math.abs(actual[key] - expected[key]) < 1e-9,
        `${label}: ${key} mismatch (${actual[key]} vs ${expected[key]})`
      );
    }
    if (expected.r20 === null) {
      assert.equal(actual.r20, null, `${label}: expected r20=null`);
    } else {
      assert.ok(actual.r20 !== null, `${label}: expected non-null r20`);
      assert.ok(
        Math.abs(actual.r20 - expected.r20) < 1e-9,
        `${label}: r20 mismatch (${actual.r20} vs ${expected.r20})`
      );
    }
  }

  it('matches main site physics across all 12 historical devices in both modes', () => {
    for (const device of catalog.devices) {
      for (const mode of ['airburst', 'surface'] as BurstMode[]) {
        const ours = lookupPhysics(prepared, mode, device.yieldKt);
        const site = siteMod.lookup(rawTable, mode, device.yieldKt);
        assertRowEqual(ours.row, site, `${device.slug} (${mode})`);
      }
    }
  });

  it('matches main site physics across all 9 airburst r20 transitions and extrapolation bounds', () => {
    const air = prepared.airburst;
    const probeYields: number[] = [0.0005, 0.001, 0.01, 1.395, 1.4737, 1.5569, 21942.902, 100_000, 600_000];
    for (let i = 1; i < air.length; i++) {
      if ((air[i].r20 === null) !== (air[i - 1].r20 === null)) {
        probeYields.push(Math.sqrt(air[i - 1].yield * air[i].yield));
      }
    }
    for (const y of probeYields) {
      for (const mode of ['airburst', 'surface'] as BurstMode[]) {
        const ours = lookupPhysics(prepared, mode, y);
        const site = siteMod.lookup(rawTable, mode, y);
        assertRowEqual(ours.row, site, `${y} kt (${mode})`);
      }
    }
  });
});
