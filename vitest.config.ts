import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // Most tests exercise the create-and-analyse path directly. The locked
    // guest policy has its own tests, which set this variable themselves.
    env: {
      CLAIMGRAPH_GUEST_ACCESS: "open"
    },
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    testTimeout: 15000,
    hookTimeout: 15000
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, ".")
    }
  }
});
