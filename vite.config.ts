import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const packageJson = JSON.parse(
  readFileSync(
    fileURLToPath(new URL("./package.json", import.meta.url)),
    "utf-8",
  ),
) as { version: string };

// Use external base path when provided (e.g. for GH Pages), otherwise use default.
// Ensure base path starts and ends with a slash, and contains no duplicate slashes
let base = process.env.VITE_PUBLIC_PATH || "/";
if (!base.startsWith("/")) {
  base = "/" + base;
}
if (!base.endsWith("/")) {
  base = base + "/";
}
base = base.replace(/\/+/g, "/");

export default defineConfig({
  root: "src/app",
  base,
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
  },
  build: {
    outDir: "../../dist",
    emptyOutDir: true,
    // Vite's default CSS minifier (Lightning CSS) downlevels `light-dark()`
    // into `var(--lightningcss-light, ...)`/`var(--lightningcss-dark, ...)`
    // for older-browser compatibility, but only defines those two custom
    // properties when it can anchor the polyfill to an author-level
    // `color-scheme` declaration — which this project deliberately does
    // NOT have (see `styles/tokens.css`'s comment: an author `color-scheme`
    // would outrank the runtime `<meta name="color-scheme">` override in
    // the cascade). Without that anchor, the build emits the downleveled
    // `var()` references with no matching definition, so every
    // `light-dark()` color silently resolves to nothing — reproduced via a
    // real `pnpm build && pnpm preview`, not just the dev server (which
    // never runs this minifier). `cssMinify: "esbuild"` is not an option
    // here — this Vite is rolldown-based and does not bundle `esbuild` at
    // all, so that minifier errors with "Cannot find package 'esbuild'".
    // Since this project already targets modern, evergreen browsers only
    // (native `light-dark()`, `:focus-visible`, etc.) and the whole CSS
    // bundle is a few KB, disabling minification entirely is the simplest
    // fix that can't regress with a future Lightning CSS/targets change:
    // `light-dark()` then reaches the browser exactly as authored, same as
    // the dev server.
    cssMinify: false,
  },
  test: {
    include: ["**/*.test.ts"],
    environment: "node",
  },
});
