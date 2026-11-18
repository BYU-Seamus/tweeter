#!/usr/bin/env python3
# AI-assisted: see AI-ATTRIBUTION.md
"""Package current versioned source; omit dependencies, local settings and outputs."""
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path
import json
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
output = root / "output/submission"
output.mkdir(parents=True, exist_ok=True)
archive = output / "tweeter-source.zip"
tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=root).decode().split("\0")
blocked = {".git", ".aws", "node_modules", "dist", "bundle", ".aws-sam", "coverage", "output", "__pycache__", ".venv"}
files = []
for name in sorted(set(tracked) - {""}):
    path = Path(name)
    if blocked.intersection(path.parts):
        continue
    if path.name.startswith(".env") and path.name != ".env.example":
        continue
    if not (root / path).is_file() or (root / path).is_symlink():
        raise ValueError(f"Expected a regular source file: {name}")
    files.append(name)
required = {"package.json", "package-lock.json", "AI-ATTRIBUTION.md", "tweeter-server/template.json", "tweeter-web/integration/DeployedApi.test.ts", "docs/api/tweeter-swagger.json", "docs/diagrams/post-status-sequence.puml"}
if not required.issubset(files):
    raise ValueError(f"Commit or stage required files before packaging: {sorted(required - set(files))}")
manifest = {
    "head_commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip(),
    "created_utc": datetime.now(timezone.utc).isoformat(),
    "content": "Current working-tree contents of versioned source files; generated outputs excluded.",
    "sha256": {},
}
with ZipFile(archive, "w", ZIP_DEFLATED) as zip_file:
    for name in files:
        data = (root / name).read_bytes()
        zip_file.writestr("tweeter/" + name, data)
        manifest["sha256"][name] = sha256(data).hexdigest()
    zip_file.writestr("tweeter/SOURCE-MANIFEST.json", json.dumps(manifest, indent=2) + "\n")
with ZipFile(archive) as zip_file:
    if zip_file.testzip() is not None:
        raise ValueError("Archive integrity check failed")
(output / "source-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
print(f"Created {archive.relative_to(root)}: {len(files)} source files, {archive.stat().st_size:,} bytes")
print("Archive SHA-256:", sha256(archive.read_bytes()).hexdigest())
