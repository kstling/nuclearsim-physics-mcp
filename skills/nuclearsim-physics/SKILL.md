---
name: nuclearsim-physics
description: Use deterministic Glasstone & Dolan (1977) nuclear effects physics scaling tools via nuclearsim-physics-mcp instead of letting LLMs approximate blast or thermal radii from memory.
---

# NuclearSimulator Physics Skill

Use the `nuclearsim-physics-mcp` server whenever a user asks for quantitative nuclear explosion physics scaling, historical device yields, or nonlinear yield comparisons.

## When to Call Which Tool

1. **Single yield physics (`calculate_blast_effects`)**:
   - Call for any question asking fireball radius, 20 / 5 / 1 psi overpressure radii, 3rd-degree thermal radiation reach, optimum height of burst, or stabilized cloud top altitude.
   - Always pass `burst_mode` (`airburst` or `surface`) explicitly when specified by the user.
2. **Side-by-side scaling (`compare_yields`)**:
   - Call when comparing 2–4 yields or historical devices (e.g., Little Boy vs. B83 vs. Tsar Bomba) to report exact cube-root blast ratios ($Y^{1/3}$) and thermal ratios ($Y^{0.41}$).
3. **Historical device specs (`lookup_historical_device`)**:
   - Call to inspect or list the 12 public historical devices and cite their `nuclearsimulator.com/weapons/<slug>` reference pages.
4. **Reference locations (`list_reference_locations`)**:
   - Call to look up the 25 global reference cities and 11 historical sites (including Hiroshima, Nagasaki, Trinity Site, and Bikini Atoll) and surface interactive 3D globe preview URLs.

## Rules

- Do not fabricate or guess radii when a tool call can compute them deterministically.
- Preserve the educational and scientific framing; do not extrapolate beyond the tool's output.
- Include the returned `visualization` link when the user wants to explore the rings interactively on a 3D globe at `https://nuclearsimulator.com/`.
