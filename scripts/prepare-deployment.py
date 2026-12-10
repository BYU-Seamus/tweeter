#!/usr/bin/env python3
# AI-assisted: see AI-ATTRIBUTION.md
"""Prepare deterministic Lambda ZIP and SAM JSON for upload through AWS MCP."""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

parser = argparse.ArgumentParser()
parser.add_argument('--bucket', required=True)
parser.add_argument('--prefix', default='tweeter-users-dev/persistence')
parser.add_argument('--output-dir', type=Path, required=True)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
template = json.loads((root / 'tweeter-server/template.json').read_text())
files = sorted((root / 'tweeter-server/bundle').glob('*.js'))
expected = {resource['Properties']['Handler'].split('.')[0] for resource in template['Resources'].values()
            if resource['Type'] == 'AWS::Serverless::Function'}
if {path.stem for path in files} != expected:
    raise SystemExit('Build all template-declared Lambda bundles before packaging')
args.output_dir.mkdir(parents=True, exist_ok=True)
archive = args.output_dir / 'lambda.zip'
with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as target:
    for path in files:
        info = zipfile.ZipInfo(path.name, date_time=(1980, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        target.writestr(info, path.read_bytes())
with zipfile.ZipFile(archive) as target:
    if target.testzip() is not None:
        raise SystemExit('Lambda ZIP failed integrity validation')
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
zip_key = f'{args.prefix}/{digest}.zip'
template['Globals']['Function']['CodeUri'] = {'Bucket': args.bucket, 'Key': zip_key}
packaged = args.output_dir / 'packaged.json'
packaged.write_text(json.dumps(template, indent=2) + '\n')
template_digest = hashlib.sha256(packaged.read_bytes()).hexdigest()
manifest = {'bucket': args.bucket, 'zipPath': str(archive), 'zipKey': zip_key, 'zipSha256': digest,
            'templatePath': str(packaged), 'templateKey': f'{args.prefix}/{template_digest}.json',
            'templateSha256': template_digest, 'functions': [path.stem for path in files],
            'zipBytes': archive.stat().st_size, 'templateBytes': packaged.stat().st_size}
(args.output_dir / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
print(json.dumps(manifest, indent=2))
