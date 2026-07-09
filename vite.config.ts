import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const packageJson = JSON.parse(
  readFileSync(
    fileURLToPath(new URL("./package.json", import.meta.url)),
    "utf-8",
  ),
) as { version: string };

export default defineConfig({
  root: "src/app",
  base: "./",
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
  },
  build: {
    outDir: "../../dist",
    emptyOutDir: true,
  },
  test: {
    include: ["**/*.test.ts"],
    environment: "node",
  },
});
