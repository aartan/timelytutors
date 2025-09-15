import { defineConfig } from "vitest/config";
import path from "path";
import { readFileSync } from "fs";

// Load .env manually so integration tests can reach the database.
try {
  const envFile = readFileSync(path.resolve(__dirname, ".env"), "utf8");
  for (const line of envFile.split("\n")) {
    const match = line.match(/^\s*([A-Z0-9_]+)="?([^"\n]*)"?\s*$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2];
    }
  }
} catch {
  /* .env optional */
}

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
