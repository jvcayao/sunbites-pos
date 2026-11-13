import type { Config } from "jest";
import nextJest from "next/jest.js";

const createJestConfig = nextJest({ dir: "./" });

const config: Config = {
  coverageProvider: "v8",
  testEnvironment: "jsdom",
  testEnvironmentOptions: {
    // Use Node.js export conditions so msw/@mswjs/interceptors load CJS builds
    // instead of jsdom's default 'browser' condition which routes to ESM builds
    customExportConditions: ["node", "node-addons", "require", "default"],
  },
  setupFiles: ["<rootDir>/jest.polyfills.ts"],
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  globalSetup: "<rootDir>/__tests__/contract/global-setup.ts",
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
  },
  testMatch: ["**/*.test.{ts,tsx}"],
  collectCoverageFrom: [
    "app/**/*.{ts,tsx}",
    "components/**/*.{ts,tsx}",
    "hooks/**/*.{ts,tsx}",
    "lib/**/*.{ts,tsx}",
    "!**/*.test.{ts,tsx}",
    "!**/*.d.ts",
    "!components/ui/**",
  ],
  coverageThreshold: {
    global: { branches: 72, functions: 43, lines: 56, statements: 56 },
  },
  // Render fixtures and the faked-clock sweep pin Date before any module loads (design §6.2, D-10).
  ...(process.env.RENDER_FIXTURES || process.env.TEST_CLOCK
    ? {
        fakeTimers: {
          enableGlobally: true,
          now: Date.parse(process.env.TEST_CLOCK ?? "2026-08-15T04:00:00Z"),
          doNotFake: [
            "hrtime",
            "nextTick",
            "performance",
            "queueMicrotask",
            "requestAnimationFrame",
            "cancelAnimationFrame",
            "requestIdleCallback",
            "cancelIdleCallback",
            "setImmediate",
            "clearImmediate",
            "setInterval",
            "clearInterval",
            "setTimeout",
            "clearTimeout",
          ],
        },
      }
    : {}),
};

export default createJestConfig(config);
