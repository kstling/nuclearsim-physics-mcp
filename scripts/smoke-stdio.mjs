import assert from 'node:assert/strict';
import { dirname, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ENTRY = resolve(__dirname, '../dist/stdio.js');

async function main() {
  const stderrChunks = [];
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [ENTRY],
    stderr: 'pipe',
  });

  transport.stderr?.on('data', (chunk) => {
    stderrChunks.push(chunk.toString('utf8'));
  });

  const client = new Client({
    name: 'nuclearsim-smoke-test',
    version: '1.0.0',
  });

  const t0 = performance.now();
  await client.connect(transport);
  const handshakeMs = performance.now() - t0;

  assert.ok(
    handshakeMs < 500,
    `Installed local process handshake took ${handshakeMs.toFixed(1)} ms (limit 500 ms)`
  );

  // 1. Verify tools list and exported compare_yields mutually exclusive item schema
  const { tools } = await client.listTools();
  const toolNames = tools.map((t) => t.name).sort();
  assert.deepEqual(toolNames, [
    'calculate_blast_effects',
    'compare_yields',
    'list_reference_locations',
    'lookup_historical_device',
  ]);
  const compareTool = tools.find((t) => t.name === 'compare_yields');
  const itemBranches =
    compareTool?.inputSchema?.properties?.items?.items?.anyOf ??
    compareTool?.inputSchema?.properties?.items?.items?.oneOf;
  assert.ok(
    Array.isArray(itemBranches) && itemBranches.length === 2,
    `compare_yields exported JSON Schema must expose 2 mutually exclusive item branches, got: ${JSON.stringify(compareTool?.inputSchema?.properties?.items)}`
  );
  const branchReqs = itemBranches.map((b) => (b.required ?? []).join(',')).sort();
  assert.deepEqual(branchReqs, ['device_slug', 'yield_kt']);

  // 2. Call all 4 tools
  const r1 = await client.callTool({
    name: 'calculate_blast_effects',
    arguments: { yield_kt: 15, burst_mode: 'airburst', unit: 'both' },
  });
  assert.ok(!r1.isError, 'calculate_blast_effects returned error');
  assert.equal(r1.structuredContent.visualization.matchType, 'exact_preset');

  const r1Custom = await client.callTool({
    name: 'calculate_blast_effects',
    arguments: { yield_kt: 50, burst_mode: 'airburst', unit: 'metric' },
  });
  assert.ok(!r1Custom.isError, 'calculate_blast_effects (custom) returned error');
  assert.equal(
    r1Custom.structuredContent.visualization.matchType,
    'nearest_preset_reference'
  );

  const r2 = await client.callTool({
    name: 'compare_yields',
    arguments: {
      items: [{ device_slug: 'little-boy' }, { device_slug: 'tsar-bomba' }],
      burst_mode: 'airburst',
    },
  });
  assert.ok(!r2.isError, 'compare_yields returned error');
  assert.equal(r2.structuredContent.items.length, 2);

  const r3 = await client.callTool({
    name: 'lookup_historical_device',
    arguments: { query: 'b83' },
  });
  assert.ok(!r3.isError, 'lookup_historical_device returned error');
  assert.equal(r3.structuredContent.device.slug, 'b83');

  const r4 = await client.callTool({
    name: 'list_reference_locations',
    arguments: { category: 'historical_sites' },
  });
  assert.ok(!r4.isError, 'list_reference_locations returned error');
  assert.equal(r4.structuredContent.count, 11);

  // 3. Verify resources & prompts
  const { resources } = await client.listResources();
  assert.equal(resources.length, 2);
  const resRead = await client.readResource({
    uri: 'nuclearsim://methodology/glasstone-dolan',
  });
  assert.ok(resRead.contents.length === 1);

  const { prompts } = await client.listPrompts();
  assert.equal(prompts.length, 1);

  await client.close();
  assert.equal(
    stderrChunks.join('').trim(),
    '',
    `Unexpected stderr output: ${stderrChunks.join('')}`
  );

  console.log(
    `Stdio smoke test passed! (installed handshake=${handshakeMs.toFixed(1)} ms, tools=${toolNames.length}, resources=${resources.length}, prompts=${prompts.length})`
  );
}

main().catch((err) => {
  console.error('Smoke test failed:', err);
  process.exit(1);
});
