// AI-assisted: see AI-ATTRIBUTION.md
module.exports = {
  testEnvironment: "node",
  testMatch: ["<rootDir>/test/fixture/**/*.test.ts"],
  transform: { "^.+\\.tsx?$": ["ts-jest", { tsconfig: "<rootDir>/tsconfig.integration.json" }] },
};
