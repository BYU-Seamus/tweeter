// AI-assisted: see AI-ATTRIBUTION.md
const { buildSync } = require("esbuild");
const { mkdtempSync, writeFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { spawnSync } = require("node:child_process");
const root = resolve(__dirname, "..");
const result = buildSync({ entryPoints: [join(root, "tweeter-web/scripts/setup-load-fixture.ts")], bundle: true,
  platform: "node", target: "node22", format: "cjs", write: false });
const directory = mkdtempSync(join(tmpdir(), "tweeter-load-runner-"));
try {
  const file = join(directory, "setup.cjs");
  writeFileSync(file, result.outputFiles[0].contents, { mode: 0o600 });
  const execution = spawnSync(process.execPath, [file, ...process.argv.slice(2)], {
    stdio: "inherit", env: { ...process.env, TWEETER_SOURCE_ROOT: root },
  });
  process.exitCode = execution.status ?? 1;
} finally { rmSync(directory, { recursive: true, force: true }); }
