# exfilqrate

Offline-first optical air-gap file transfer over animated QR codes. A sender
encodes a payload into a stream of QR codes; a receiver's camera scans and
reassembles it. No network connection is used or required.

- Product requirements: [`src/docs/specs/prd.adoc`](src/docs/specs/prd.adoc)
- Architecture: [`src/docs/arc42/`](src/docs/arc42/)
- Full documentation index (links every spec and the arc42 document):
  [`src/docs/index.adoc`](src/docs/index.adoc)

## Prerequisites

- **Node.js** `^20.19.0` or `>=22.12.0` (the exact range Vite 8 requires — see
  `engines` in `package.json`).
- **pnpm** (see [pnpm.io/installation](https://pnpm.io/installation)).

The documentation toolchain (docToolchain, invoked via `src/docs/dtcw`, and its
Java 17 dependency) is **optional**. It is needed only to regenerate the arc42
HTML — never to build, run, or test the app itself.

## Setup

```sh
pnpm install
```

To run the end-to-end test suite, also install a browser for Playwright once:

```sh
pnpm exec playwright install chromium --with-deps
```

## Common commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Start the Vite dev server. |
| `pnpm build` | Build production assets into `dist/`. |
| `pnpm preview` | Preview the production build locally. |
| `pnpm test` | Run unit tests (Vitest). |
| `pnpm test:e2e` | Run end-to-end tests (Playwright). |
| `pnpm lint` | Type-check the project (`tsc --noEmit`). |
| `pnpm format` | Format source files with Prettier. |

## Regenerating the architecture documentation (optional)

Only needed if you edit `src/docs/arc42/chapters/*.adoc` and want to preview
the rendered HTML. Requires Java 17 (docToolchain will guide you through
installing it via [SDKMAN!](https://sdkman.io/) if missing):

```sh
cd src/docs
./dtcw generateHtml
```

The generated output (`src/docs/build/html5/arc42/arc42.html`) is committed to
the repository, so most contributors never need to run this.
