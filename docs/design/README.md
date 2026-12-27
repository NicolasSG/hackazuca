# Design reference

Made by Nicolas in Claude Design and exported on 2026-12-23 ("B refinada · 1280"): Hackazuca's home page, desktop at 1280 px. It is a reference for the values (colors, fonts, sizes, spacing, radii), not code to copy: the site rebuilds it with React components and BEM CSS in `frontend/`.

- `home-desktop.html`: the mockup. The values are in its `<style>` block and in a few inline `style` attributes. The export's scripts (React, its helpers) and font files were left out, so in a browser it shows without its own fonts unless online, and the filter buttons do nothing.
- `logo-hackazuca.png`: the logo, 480 × 146. The site uses a copy, `frontend/src/images/logo.png`, shown 50 px tall in the header.

What the design does not have (popups, the header after login, `/favoritos`, `/admin`, the phone layout) and what changed from it (no "Quem pode" filter, no summary on the card) is in `docs/decisions.md`, section "Front end".
