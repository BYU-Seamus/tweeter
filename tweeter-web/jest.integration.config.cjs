// AI-assisted: see AI-ATTRIBUTION.md
module.exports = {
  testEnvironment: "node",
  testMatch: ["<rootDir>/integration/**/*.test.ts"],
  transform: { "^.+\\.tsx?$": ["ts-jest", { tsconfig: "<rootDir>/tsconfig.integration.json" }] },
  testTimeout: 120000,
  verbose: true,
};
