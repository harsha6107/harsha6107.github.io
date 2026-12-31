# harsha6107.github.io

[![Deploy](https://github.com/harsha6107/harsha6107.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/harsha6107/harsha6107.github.io/actions/workflows/deploy.yml)

Harsha Tummala's portfolio: <https://harsha6107.github.io>. Built with [Astro](https://astro.build), no UI framework.

## Where things are

| To change | Edit |
|---|---|
| Name, links, experience, skills, timeline, open source list | `src/content/site/main.json` |
| A case study | `src/content/projects/*.mdx` (the file name is the address) |
| A post | `src/content/writing/*.mdx` |
| Colours, type and spacing | `src/styles/global.css` |
| The 3D bearing | `src/scripts/bearing-scene.ts` |
| How bearing numbers are read | `src/utils/bearing-number.ts` |

Yellow is used for one thing only: something that matched or is switched on.

## Commands

```bash
pnpm install
pnpm dev                                # http://localhost:4321
pnpm check                              # lint and format
pnpm build
node tests/check-bundle-size.mjs        # home page JavaScript under 50 KB
pnpm test:e2e                           # behaviour, accessibility, 320 to 2560 px
pnpm lhci                               # Lighthouse
```

To run the browser scripts with an installed copy of Chrome, set `PLAYWRIGHT_CHANNEL=chrome`.

## Generated files

- `public/resume/Harsha_Tummala.pdf` is printed from `/resume`. After changing `main.json`, run `pnpm build && node tests/generate-resume-pdf.mjs`.
- `src/assets/bearing.png` is the still shown before the 3D scene starts. After changing the scene, run `node tests/render-poster.mjs`.

Pushing to `main` runs every check above and then deploys to GitHub Pages.
