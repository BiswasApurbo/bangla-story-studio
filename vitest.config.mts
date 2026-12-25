import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    environment: "node",
    // Queue and cap maths use the creator's local day; pin a zone so tests are deterministic.
    env: { TZ: "Asia/Dhaka" },
  },
});
