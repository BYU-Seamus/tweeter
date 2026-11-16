const { buildSync } = require("esbuild");
const { readdirSync } = require("node:fs");
const directory = "src/handler";
let entries = [];
try { entries = readdirSync(directory).filter(name => name.endsWith("Lambda.ts")).map(name => `${directory}/${name}`); }
catch (error) { if (error.code !== "ENOENT") throw error; }
if (entries.length) buildSync({ entryPoints: entries, bundle: true, platform: "node", target: "node22", outdir: "bundle", format: "cjs" });
