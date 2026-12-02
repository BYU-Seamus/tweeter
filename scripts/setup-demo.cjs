// AI-assisted: see AI-ATTRIBUTION.md
const { buildSync } = require("esbuild");
const { mkdtempSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { spawnSync } = require("node:child_process");
const root = resolve(__dirname, "..");
const result = buildSync({ entryPoints: [join(root, "tweeter-web/scripts/setup-demo.ts")], bundle: true, platform: "node", target: "node22", format: "cjs", write: false });
const file = join(mkdtempSync(join(tmpdir(), "tweeter-demo-runner-")), "setup.cjs");
writeFileSync(file, result.outputFiles[0].contents, { mode: 0o600 });
const execution = spawnSync(process.execPath, [file], { stdio: "inherit", env: process.env });
process.exitCode = execution.status ?? 1;
