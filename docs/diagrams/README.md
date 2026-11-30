# Status submission sequence

Editable UML: `post-status-sequence.puml` (PlantUML).
Rendered PDF: `../../output/pdf/post-status-sequence.pdf`.

The success path starts with `submitPost(event)` on PostStatus and ends with
`displayInfoMessage("Status posted!", 2000)` on its listener. It includes async
client calls, JSON DTO conversion, API Gateway, the Lambda/handler boundary,
server acknowledgement and the response path. It follows the current source:
the component does not await its presenter call; the presenter awaits the service
chain. The server authorizes the session, freezes a complete follower audience
under a transactional version/count check, persists story/journal state, then
delivers and checkpoints idempotent batches. Pending intent IDs survive tab reloads
through sessionStorage. Only complete delivery returns success. The diagram shows
a new intent; retries use saved state rather than recapturing followers. Cleanup after the
success notification is explained in the legend rather than added after the
required final message.

The single-page PDF uses A2 width and a height fitted to the diagram, with vector
text/lines. View at a readable zoom; do not shrink the entire diagram to letter.
It was rendered to PNG and visually checked for clipping, overlap and warnings.

Regenerate with Java/PlantUML plus Python packages `reportlab` and `svglib`:

```sh
python3 scripts/render-sequence.py
pdftoppm -scale-to 2400 -singlefile -png output/pdf/post-status-sequence.pdf /tmp/post-status-sequence
```

November 30 rendering used PlantUML 1.2026.8 and temporary uvx packages:
`UV_CACHE_DIR=/tmp/tweeter-pdf-cache uvx --with reportlab --with svglib python scripts/render-sequence.py`.
The diagram source and rendering script are included in the source archive;
the PDF is supplied separately.
