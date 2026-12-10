# Status submission sequence

Editable UML: `post-status-sequence.puml` (PlantUML).
Rendered PDF: `../../output/pdf/post-status-sequence.pdf`.

The success path starts with `submitPost(event)` on PostStatus and ends with
`displayInfoMessage("Successfully Posted!", 2000)` on its listener. It includes async
client calls, JSON DTO conversion, API Gateway, the Lambda/handler boundary,
server acknowledgement and the response path. It follows the current source:
the component does not await its presenter call; the presenter awaits the service
chain. The server authorizes the session and atomically accepts a constant-size
history-version/count journal, story and outbox under a readiness/version/count
check. It does not enumerate followers during HTTP acceptance. A parallel branch
summarizes independent stream/sweep dispatch, both SQS queues, history planning,
immutable chunks and idempotent feed checkpoints. Pending intent IDs survive tab
reloads through sessionStorage. Success acknowledges durable acceptance; background
delivery may finish after the toast. The diagram shows a new history-mode intent;
retries use its saved audience/identity. Retained inline-intent recovery is omitted.
Cleanup after the
success notification is explained in the legend rather than added after the
required final message.

The single-page PDF uses A2 width and a height fitted to the diagram, with vector
text/lines. View at a readable zoom; do not shrink the entire diagram to letter.
December 10 rendering was checked as a PNG for clipping, overlap, warnings and
legibility. Message labels wrap to keep the fifteen lifelines readable when zoomed.

Regenerate with Java/PlantUML plus Python packages `reportlab` and `svglib`:

```sh
python3 scripts/render-sequence.py
pdftoppm -scale-to 2400 -singlefile -png output/pdf/post-status-sequence.pdf /tmp/post-status-sequence
```

December 10 rendering used installed PlantUML and temporary uvx packages:
`uvx --with reportlab==4.4.10 --with svglib==1.5.1 python scripts/render-sequence.py`.
The compatible svglib pin avoids an unnecessary native Cairo build dependency.
The diagram source and rendering script are included in the source archive;
the PDF is supplied separately.
