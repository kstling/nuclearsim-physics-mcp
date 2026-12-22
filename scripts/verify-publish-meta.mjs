import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

function readJson(relPath) {
  return JSON.parse(readFileSync(resolve(ROOT, relPath), 'utf8'));
}

const pkg = readJson('package.json');
const serverJson = readJson('server.json');
const glamaJson = readJson('glama.json');
const catalog = readJson('data/catalog.json');

// 1. Official MCP Registry <-> npm mapping checks
assert.equal(
  pkg.mcpName,
  serverJson.name,
  `package.json#mcpName (${pkg.mcpName}) must equal server.json#name (${serverJson.name})`
);
assert.equal(
  pkg.name,
  serverJson.packages?.[0]?.identifier,
  `package.json#name (${pkg.name}) must equal server.json#packages[0].identifier`
);
assert.equal(
  pkg.version,
  serverJson.version,
  `package.json#version (${pkg.version}) must equal server.json#version (${serverJson.version})`
);
assert.equal(
  pkg.version,
  serverJson.packages?.[0]?.version,
  `package.json#version (${pkg.version}) must equal server.json#packages[0].version`
);
assert.ok(
  Array.isArray(glamaJson.maintainers) && glamaJson.maintainers.length > 0,
  'glama.json must declare at least one maintainer'
);

// 2. Non-casualty catalog check
assert.equal(catalog.devices.length, 12, 'Expected 12 historical devices');
assert.equal(catalog.locations.length, 36, 'Expected 36 reference locations');
assert.equal(
  'impacts' in catalog,
  false,
  'data/catalog.json must not include casualty impact arrays'
);

// 3. Brand & CBRN hygiene static scan across source, docs, and metadata
const TEXT_EXTS = new Set(['.ts', '.js', '.mjs', '.json', '.md']);
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git']);
const FORBIDDEN_BRAND = /\bnukesim\b/i;
const FORBIDDEN_LINKS = /(?:nuclearsimulator\.com\/simulator\b|utm_source=|utm_medium=|utm_campaign=|[?&]s=1\b)/i;
const FORBIDDEN_CBRN_TOOLS = /\b(nuke_city|target_city|kill_count|attack_city|strike_city)\b/i;

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full, files);
    } else {
      const dot = entry.lastIndexOf('.');
      if (dot >= 0 && TEXT_EXTS.has(entry.slice(dot))) {
        files.push(full);
      }
    }
  }
  return files;
}

const files = walk(ROOT);
for (const file of files) {
  if (file.endsWith('verify-publish-meta.mjs')) continue;
  const content = readFileSync(file, 'utf8');
  assert.equal(
    FORBIDDEN_BRAND.test(content),
    false,
    `Forbidden brand term "nukesim" found in ${file}`
  );
  assert.equal(
    FORBIDDEN_LINKS.test(content),
    false,
    `Forbidden link pattern (/simulator, utm_*, or s=1) found in ${file}`
  );
  assert.equal(
    FORBIDDEN_CBRN_TOOLS.test(content),
    false,
    `Forbidden offensive tool name found in ${file}`
  );
}

// 4. npm pack dry-run size gate (< 150 KB packed)
const packOut = execFileSync('npm', ['pack', '--dry-run', '--json'], {
  cwd: ROOT,
  encoding: 'utf8',
});
const packInfo = JSON.parse(packOut)[0];
assert.ok(packInfo, 'npm pack --dry-run returned empty info');
assert.ok(
  packInfo.size < 150 * 1024,
  `Packed tarball too large: ${packInfo.size} bytes (limit 150 KB)`
);

console.log(
  `Publish metadata & hygiene gates passed! (${pkg.name}@${pkg.version}, Registry=${serverJson.name}, packed=${(packInfo.size / 1024).toFixed(1)} KB, files=${packInfo.entryCount})`
);
