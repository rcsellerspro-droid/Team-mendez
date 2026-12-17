import { defineConfig } from "vitest/config";
import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) loadEnvFile(".env.local");

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "pruebas/**/*.test.ts"],
    testTimeout: 20000,
    hookTimeout: 90000,
    fileParallelism: false,
  },
});
