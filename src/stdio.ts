#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio';

import { createPhysicsMcpServer } from './server.js';

// stdout is strictly reserved for JSON-RPC frames; never log to stdout.
serveStdio(() => createPhysicsMcpServer(), {
  onerror: (err) => {
    process.stderr.write(`[nuclearsim-physics-mcp] ${err.message}\n`);
  },
});
