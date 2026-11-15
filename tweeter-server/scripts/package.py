#!/usr/bin/env python3
"""AI-assisted: see AI-ATTRIBUTION.md. Bundle is self-contained; no workspace symlinks."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
root = Path(__file__).resolve().parents[1]
(root / 'artifacts').mkdir(exist_ok=True)
with ZipFile(root / 'artifacts/lambda.zip', 'w', ZIP_DEFLATED) as archive:
    archive.write(root / 'dist/lambda.js', 'lambda.js')
print(root / 'artifacts/lambda.zip')
