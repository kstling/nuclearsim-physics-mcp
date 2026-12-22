# NuclearSimulator Physics MCP (`nuclearsim-physics-mcp`)

[![npm version](https://img.shields.io/npm/v/nuclearsim-physics-mcp?style=flat-square)](https://www.npmjs.com/package/nuclearsim-physics-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)
[![Live 3D Globe](https://img.shields.io/badge/3D%20Globe-nuclearsimulator.com-f59e0b?style=flat-square)](https://nuclearsimulator.com/)
[![Glama MCP Server](https://glama.ai/mcp/servers/kstling/nuclearsim-physics-mcp/badge)](https://glama.ai/mcp/servers/kstling/nuclearsim-physics-mcp)

A local, deterministic **Model Context Protocol (MCP)** server for **Glasstone & Dolan (1977)** nuclear explosion physics scaling laws, historical yield lookup, and nonlinear yield comparisons — built for Claude Desktop, Claude Code, Cursor, Cline, and any MCP-compatible client.

> **Why use an MCP instead of asking an LLM directly?**  
> Language models routinely hallucinate overpressure radii, confuse cube-root blast scaling ($Y^{1/3}$) with linear scaling, or mix up airburst and surface-burst thermal thresholds. `nuclearsim-physics-mcp` executes deterministic log-space interpolation over a 240-point Glasstone & Dolan lookup table (`< 1.1%` table interpolation error) locally with **zero API keys**.

---

## Features

- **4 Deterministic Read-Only Tools**:
  - `calculate_blast_effects` — Fireball radius, 20 / 5 / 1 psi overpressure radii, 3rd-degree thermal radiation reach, optimum height of burst (HOB), stabilized cloud top altitude, circular areas, and TNT/TJ/Hiroshima equivalents (`0.1 kt – 50 Mt` calibrated table; scaling-law extrapolation `0.001 kt – 500 Mt`).
  - `compare_yields` — Side-by-side comparison of 2–4 yields or historical devices with exact nonlinear scaling ratios ($Y^{1/3}$ blast, $Y^{2/3}$ area, $Y^{0.39}$ fireball, $Y^{0.41}$ thermal).
  - `lookup_historical_device` — Catalog & physics specs for 12 public historical devices (W76-2, Little Boy, Fat Man, W76-1, W87, W88, B83, B53, Ivy Mike, Castle Bravo, B41, Tsar Bomba).
  - `list_reference_locations` — Directory of 25 global reference cities and 11 historical sites (including Hiroshima, Nagasaki, Trinity Site, and Bikini Atoll) with coordinates and interactive 3D globe links.
- **2 Read-Only MCP Resources & 1 Prompt**:
  - `nuclearsim://catalog/devices` — Full JSON catalog of 12 historical devices.
  - `nuclearsim://methodology/glasstone-dolan` — Thermal thresholds, interpolation error bounds, and power-law exponents.
  - `compare-historical-devices` — Ready-made comparison prompt.
- **No API Key Required & Offline Computation**: Initial `npx` installation fetches the package from npm; once installed/cached, every physics calculation runs 100% locally over `stdio` with zero external network calls.

---

## Quick Start

### Claude Code

```bash
claude mcp add --transport stdio nuclearsim-physics -- npx -y nuclearsim-physics-mcp
```

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "nuclearsim-physics": {
      "command": "npx",
      "args": ["-y", "nuclearsim-physics-mcp"]
    }
  }
}
```

### Cursor (`.cursor/mcp.json`) & Cline

```json
{
  "mcpServers": {
    "nuclearsim-physics": {
      "command": "npx",
      "args": ["-y", "nuclearsim-physics-mcp"]
    }
  }
}
```

---

## Example Prompts to Try

- *"Use nuclearsim-physics to calculate airburst vs. surface-burst radii for a 300 kt yield in both km and miles."*
- *"Compare Little Boy (15 kt), B83 (1.2 Mt), and Tsar Bomba (50 Mt) side by side and explain why 50 Mt does not have 3,333x the blast radius."*
- *"List the 11 historical nuclear sites and give me the interactive 3D globe preview link for Bikini Atoll with Castle Bravo."*

---

## Open-Source Scope vs. NuclearSimulator.com

| Open Source in This Repository (MIT) | Interactive Web Platform ([NuclearSimulator.com](https://nuclearsimulator.com/)) |
| --- | --- |
| Offline 240-point Glasstone & Dolan lookup engine | Interactive WebGL 3D globe & volumetric mushroom cloud visuals |
| 4 local read-only MCP physics & reference tools | Google Photorealistic 3D Tiles city visualization (Pro) |
| 12 historical device specs & 36 location index | Real-time wind-driven WSEG-10 fallout plumes & WorldPop 2020 overlays |
| Agent Skill (`skills/nuclearsim-physics`) & tests | Shareable 3D snapshots, custom altitude/yield visualization |

---

## Interactive 3D Simulator & Reference Pages

- [NuclearSimulator — Interactive 3D Nuclear Blast Simulator](https://nuclearsimulator.com/)
- [3D NUKEMAP Alternative (WebGL Globe)](https://nuclearsimulator.com/nukemap-alternative)
- [Historic Nuclear Weapons Database (12 Devices)](https://nuclearsimulator.com/weapons)
  - [Little Boy (15 kt)](https://nuclearsimulator.com/weapons/little-boy)
  - [B83 (1.2 Mt)](https://nuclearsimulator.com/weapons/b83)
  - [Tsar Bomba (50 Mt)](https://nuclearsimulator.com/weapons/tsar-bomba)
- [Reference Cities & Historical Sites (36 Locations)](https://nuclearsimulator.com/cities)
- [Glasstone & Dolan Physics Methodology](https://nuclearsimulator.com/about)
- [Developer MCP Guide](https://nuclearsimulator.com/mcp)
- [Full LLM Reference (`llms-full.txt`)](https://nuclearsimulator.com/llms-full.txt)

---

## Where It Is Listed

| Channel | Identifier |
| --- | --- |
| [npm](https://www.npmjs.com/package/nuclearsim-physics-mcp) | `nuclearsim-physics-mcp` |
| [Official MCP Registry](https://registry.modelcontextprotocol.io/v0/servers?search=io.github.kstling/nuclearsim-physics-mcp) | `io.github.kstling/nuclearsim-physics-mcp` |
| [Glama](https://glama.ai/mcp/servers/kstling/nuclearsim-physics-mcp) | `kstling/nuclearsim-physics-mcp` |
| [Agent Skill](skills/nuclearsim-physics/SKILL.md) | `nuclearsim-physics` |

---

## Development & Verification

Requirements: **Node.js 20+**

```bash
npm install
npm run verify
```

`npm run verify` compiles TypeScript, runs unit tests (including strict parity against the 240-point Glasstone-Dolan table and all 9 airburst `r20` threshold transitions), runs an end-to-end `stdio` smoke test via `@modelcontextprotocol/client`, and verifies npm/Registry metadata consistency.

---

## Educational & Scientific Scope Disclaimer

This MCP server implements classical **Glasstone & Dolan (1977)** macroscopic scaling laws strictly for **educational, historical, and scientific physics reference**. It does not provide weapon design, manufacturing, material acquisition, or operational deployment information, and it does not output city casualty calculations.

---

## 简体中文简介

`nuclearsim-physics-mcp` 是 [NuclearSimulator.com](https://nuclearsimulator.com/) 开源的本地 **Glasstone & Dolan (1977) 核爆物理标度 MCP 服务器**。免 API Key，首次 `npx` 安装后全部物理计算 100% 本地离线运行，为 Claude Desktop、Claude Code、Cursor 等 AI 客户端提供精准的火球半径、20/5/1 psi 冲击波半径、三度烧伤热辐射半径、最佳爆高、蘑菇云顶高与历史当量倍比对比。完整 3D 地球可视化与方法论详见 [NuclearSimulator 3D 核爆模拟器](https://nuclearsimulator.com/) 与 [开发者 MCP 文档](https://nuclearsimulator.com/mcp)。

## License

MIT — see [LICENSE](LICENSE).
