import { defineConfig } from "vitest/config";

export default defineConfig({
  root: "src/app",
  base: "./",
  build: {
    outDir: "../../dist",
    emptyOutDir: true,
  },
  test: {
    include: ["**/*.test.ts"],
    environment: "node",
  },
});
