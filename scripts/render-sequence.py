#!/usr/bin/env python3
# AI-assisted: see AI-ATTRIBUTION.md
"""Render the editable PlantUML source as a single-page, wide vector PDF (A2 width)."""
from io import BytesIO
from pathlib import Path
import subprocess

from reportlab.graphics import renderPDF
from reportlab.lib.pagesizes import A2, landscape
from reportlab.pdfgen import canvas
from svglib.svglib import svg2rlg

root = Path(__file__).resolve().parents[1]
source = root / "docs/diagrams/post-status-sequence.puml"
output = root / "output/pdf/post-status-sequence.pdf"
svg = subprocess.run(["plantuml", "-tsvg", "-pipe"], input=source.read_bytes(), capture_output=True, check=True).stdout
drawing = svg2rlg(BytesIO(svg))
if drawing is None:
    raise RuntimeError("PlantUML did not produce a readable SVG")
width = landscape(A2)[0]
margin = 24
scale = (width - margin * 2) / drawing.width
height = drawing.height * scale + margin * 2
output.parent.mkdir(parents=True, exist_ok=True)
pdf = canvas.Canvas(str(output), pagesize=(width, height))
pdf.setTitle("Tweeter - successful status submission")
pdf.setAuthor("Tweeter project; AI-assisted, see AI-ATTRIBUTION.md")
pdf.saveState()
pdf.translate((width - drawing.width * scale) / 2, (height - drawing.height * scale) / 2)
pdf.scale(scale, scale)
renderPDF.draw(drawing, pdf, 0, 0)
pdf.restoreState()
pdf.showPage()
pdf.save()
print(f"Created {output.relative_to(root)}; source {drawing.width:.0f} x {drawing.height:.0f}, scale {scale:.3f}")
