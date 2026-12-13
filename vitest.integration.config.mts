import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { defineConfig } from "vitest/config";

config({ path: ".env.local", quiet: true });

/**
 * Integration tests run against a real Supabase project seeded with
 * supabase/seed/dev_seed.sql. They sign in as the seeded accounts with the
 * publishable key only, exactly as the browser does, so RLS is what is tested.
 */
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    testTimeout: 30000,
    hookTimeout: 60000,
    fileParallelism: false,
  },
});
