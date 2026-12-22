import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

import { loadReferenceCatalog } from './model/catalog.js';
import { loadPreparedPhysicsTable } from './model/physics.js';
import {
  METHODOLOGY_URL,
  PHYSICS_DISCLAIMER,
  SITE_ORIGIN,
  STANDARD_ATTRIBUTION,
} from './model/links.js';
import {
  calculateBlastEffectsInputSchema,
  runCalculateBlastEffects,
} from './tools/calculate-blast-effects.js';
import {
  compareYieldsInputSchema,
  runCompareYields,
} from './tools/compare-yields.js';
import {
  lookupHistoricalDeviceInputSchema,
  runLookupHistoricalDevice,
} from './tools/lookup-historical-device.js';
import {
  listReferenceLocationsInputSchema,
  runListReferenceLocations,
} from './tools/list-reference-locations.js';

export const SERVER_NAME = 'nuclearsim-physics-mcp';
export const SERVER_VERSION = '1.0.0';

export function createPhysicsMcpServer(): McpServer {
  const server = new McpServer(
    {
      name: SERVER_NAME,
      version: SERVER_VERSION,
      websiteUrl: `${SITE_ORIGIN}/mcp`,
    },
    {
      instructions:
        'Offline Glasstone & Dolan (1977) nuclear effects physics scaling tools for educational, historical, and scientific reference. Does not provide weapon design, manufacturing, or operational deployment information.',
    }
  );

  server.registerTool(
    'calculate_blast_effects',
    {
      title: 'Calculate Nuclear Effects Scaling Radii',
      description:
        'Compute deterministic Glasstone & Dolan (1977) physical effect radii (fireball, 20/5/1 psi overpressure, 3rd-degree thermal radiation, optimum height of burst, and stabilized cloud top altitude) for a given yield and burst mode.',
      inputSchema: calculateBlastEffectsInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => runCalculateBlastEffects(args)
  );

  server.registerTool(
    'compare_yields',
    {
      title: 'Compare Yield Scaling Laws',
      description:
        'Compare 2 to 4 explosion yields or historical nuclear devices side by side, returning exact physical radii and nonlinear scaling ratios (cube-root blast scaling vs. thermal and fireball scaling).',
      inputSchema: compareYieldsInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => runCompareYields(args)
  );

  server.registerTool(
    'lookup_historical_device',
    {
      title: 'Lookup Historical Nuclear Devices',
      description:
        'List all 12 public historical nuclear devices (from W76-2 and Little Boy to B83 and Tsar Bomba) or inspect one device’s historical metadata, physical scaling radii, and reference page.',
      inputSchema: lookupHistoricalDeviceInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => runLookupHistoricalDevice(args)
  );

  server.registerTool(
    'list_reference_locations',
    {
      title: 'List Reference Cities & Historical Sites',
      description:
        'Browse or filter the 25 global reference cities and 11 historical nuclear sites (including Hiroshima, Nagasaki, Trinity Site, and Bikini Atoll) with coordinates and links to interactive 3D globe pages.',
      inputSchema: listReferenceLocationsInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => runListReferenceLocations(args)
  );

  server.registerResource(
    'historical-devices-catalog',
    'nuclearsim://catalog/devices',
    {
      title: 'Historical Nuclear Devices Catalog',
      description:
        'JSON catalog of 12 public historical nuclear devices with yields, default burst modes, and historical context.',
      mimeType: 'application/json',
    },
    async (uri) => {
      const catalog = loadReferenceCatalog();
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(
              {
                source: catalog.source,
                count: catalog.devices.length,
                devices: catalog.devices,
                attribution: STANDARD_ATTRIBUTION,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.registerResource(
    'glasstone-dolan-methodology',
    'nuclearsim://methodology/glasstone-dolan',
    {
      title: 'Glasstone & Dolan (1977) Physics Methodology',
      description:
        'Documentation of the 240-point offline lookup table, thermal thresholds, interpolation accuracy (<1.1%), and power-law extrapolation formulas.',
      mimeType: 'application/json',
    },
    async (uri) => {
      const table = loadPreparedPhysicsTable();
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(
              {
                model: table.meta,
                supportedYieldRangeKt: [0.001, 500_000],
                calibratedTableRangeKt: table.meta.yieldRange,
                interpolationMethod:
                  'Log-space linear interpolation across 240 yield samples per burst mode (<1.1% error vs. reference curve).',
                extrapolationExponents: {
                  overpressureRadiiAndHob: '1/3 (cube-root scaling)',
                  fireballRadius: 0.39,
                  thermalRadius: 0.41,
                  cloudTopLowYield: 0.25,
                  cloudTopHighYield: 0.18,
                },
                methodologyPage: METHODOLOGY_URL,
                attribution: STANDARD_ATTRIBUTION,
                disclaimer: PHYSICS_DISCLAIMER,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.registerPrompt(
    'compare-historical-devices',
    {
      title: 'Compare Two Historical Nuclear Devices',
      description:
        'Generate a structured physics comparison explaining why blast and thermal radii scale nonlinearly between two historical yields.',
      argsSchema: z.object({
        first_device: z
          .string()
          .default('little-boy')
          .describe('First historical device slug (e.g., little-boy).'),
        second_device: z
          .string()
          .default('tsar-bomba')
          .describe('Second historical device slug (e.g., tsar-bomba).'),
      }),
    },
    ({ first_device, second_device }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Use the compare_yields tool to compare "${first_device}" and "${second_device}" in airburst mode, then explain clearly in plain language why the 5 psi blast radius grows much more slowly than the yield ratio (cube-root scaling Y^(1/3)) and include the NuclearSimulator.com reference links.`,
          },
        },
      ],
    })
  );

  return server;
}
