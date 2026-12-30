import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    exclude: ["tests/e2e/**", "node_modules/**", "out/**", ".next/**"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: [
        "src/engine/**/*.ts",
        "src/systems/**/*.ts",
        "src/storage/**/*.ts",
        "src/network/**/*.ts",
        "src/lib/**/*.ts",
      ],
      exclude: ["**/*.d.ts", "src/types/**"],
    },
  },
});
